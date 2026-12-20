import { isDeepStrictEqual } from 'node:util';

export const TRACE_VERSION = '1.0.0';
const kinds = new Set(['prompt', 'agent', 'skill', 'tool', 'model_request', 'direct', 'shared']);
const statuses = new Set(['open', 'completed', 'failed', 'cancelled', 'interrupted', 'unknown']);
const coverages = new Set(['complete', 'empty', 'partial', 'unavailable']);
const methods = new Set(['native_measured', 'scoped_allocation', 'shared_unattributed']);
// Cache writes are a separate input dimension: uncached input excludes both cache reads and cache writes.
const counterNames = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'uncached_input_tokens', 'output_tokens',
  'reasoning_output_tokens', 'total_tokens'];
const id = (value) => typeof value === 'string' && /^[\w.:-]{1,180}$/.test(value);
const count = (value) => Number.isSafeInteger(value) && value >= 0;
const time = (value) => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;

function requireValid(condition, message) {
  if (!condition) throw Error(message);
}

const counters = (value) => Object.fromEntries(counterNames.map((name) => [name, value]));

function plus(left, right, observedOnly) {
  return Object.fromEntries(counterNames.map((name) => {
    const a = left[name];
    const b = right[name];
    if (a === null && b === null || !observedOnly && (a === null || b === null)) return [name, null];
    const value = (a ?? 0) + (b ?? 0);
    requireValid(count(value), 'Trace counter overflow.');
    return [name, value];
  }));
}

function normalise(usage) {
  requireValid(usage && typeof usage === 'object', 'Missing request counters.');
  const { input_tokens: input, cached_input_tokens: cached, output_tokens: output,
    reasoning_output_tokens: reasoning, total_tokens: total } = usage;
  // An absent counter means no cache writes. An explicit null is unknown and keeps uncached unknown.
  const written = Object.hasOwn(usage, 'cache_write_input_tokens') ? usage.cache_write_input_tokens : 0;
  requireValid([input, cached, output, reasoning, total, written].every((value) => value === null || count(value)),
    'Invalid request counter. Use null for unknown.');
  const uncached = input === null || cached === null || written === null ? null : input - cached - written;
  requireValid(uncached === null || count(uncached), 'Cached input exceeds total input.');
  requireValid(reasoning === null || output === null || reasoning <= output, 'Reasoning exceeds output.');
  const inputMinimum = input ?? cached ?? 0;
  const outputMinimum = output ?? reasoning ?? 0;
  requireValid(total === null || (inputMinimum <= total - outputMinimum
    && (input === null || output === null || input === total - output)),
  'Request total differs from its known input and output.');
  return { input_tokens: input, cached_input_tokens: cached, cache_write_input_tokens: written, uncached_input_tokens: uncached,
    output_tokens: output, reasoning_output_tokens: reasoning, total_tokens: total };
}

function indexSpans(trace) {
  const nodes = new Map();
  for (const span of trace.spans) {
    requireValid(id(span.id) && !nodes.has(span.id) && span.trace_id === trace.id
      && kinds.has(span.kind) && statuses.has(span.status), 'Invalid or duplicate trace span.');
    requireValid((span.started_at === null || time(span.started_at)) && (span.finished_at === null || time(span.finished_at))
      && (!span.started_at || !span.finished_at || span.started_at <= span.finished_at), 'Invalid span time bounds.');
    requireValid(count(span.attempt) && span.attempt > 0 && (span.retry_of === null || id(span.retry_of)), 'Invalid attempt.');
    requireValid(coverages.has(span.coverage?.status)
      && (['complete', 'empty'].includes(span.coverage.status) ? id(span.coverage.evidence_ref) && time(span.finished_at)
        : id(span.coverage.reason)), 'Missing span measurement coverage evidence.');
    requireValid(span.capability === null || (id(span.capability?.id)
      && (span.capability.version === null || id(span.capability.version))), 'Invalid capability identity.');
    const runtime = span.runtime;
    requireValid(runtime === null || (id(runtime?.provider)
      && [runtime.configured_model, runtime.served_model, runtime.effort].every((value) => value === null || id(value))),
    'Invalid span runtime metadata.');
    requireValid(span.evidence_ref === null || id(span.evidence_ref), 'Invalid span evidence reference.');
    requireValid(span.descendants_reason === undefined || id(span.descendants_reason), 'Invalid descendant coverage gap.');
    nodes.set(span.id, { span, children: [], observed: new Map(), requestCount: 0, missing: false });
  }
  const root = nodes.get(trace.root_span_id);
  requireValid(root?.span.kind === 'prompt' && root.span.parent_id === null, 'Invalid prompt root.');
  for (const node of nodes.values()) {
    const span = node.span;
    if (node === root) {
      requireValid(span.retry_of === null, 'A prompt retry is a separate trace.');
      continue;
    }
    const parent = nodes.get(span.parent_id);
    requireValid(parent && parent.span.kind !== 'model_request' && span.kind !== 'prompt', 'Invalid span parent.');
    parent.children.push(node);
    if (span.retry_of !== null) {
      const prior = nodes.get(span.retry_of)?.span;
      requireValid(prior && prior.parent_id === span.parent_id && prior.kind === span.kind && prior.attempt < span.attempt
        && isDeepStrictEqual(prior.capability, span.capability), 'Invalid retry relationship.');
    }
  }
  const order = [root];
  root.stream = root.span.id;
  for (const node of order) {
    for (const child of node.children) {
      child.stream = child.span.kind === 'agent' ? child.span.id : node.stream;
      order.push(child);
    }
  }
  requireValid(order.length === nodes.size, 'Disconnected or cyclic span hierarchy.');
  return { nodes, order, root };
}

function validateEvent(event, nodes, scopes) {
  const request = nodes.get(event.request_span_id)?.span;
  const owner = nodes.get(event.owner_span_id);
  requireValid(id(event.provider) && id(event.counter_semantics) && id(event.evidence_ref)
    && id(event.identity?.value) && ['provider_request', 'stable_event'].includes(event.identity.kind)
    && scopes.has(event.scope_id) && request?.kind === 'model_request' && owner?.span.id === request.parent_id
    && methods.has(event.method) && (event.observed_at === null || time(event.observed_at)), 'Invalid request identity, ownership or scope.');
  const { started_at: ownerStart, finished_at: ownerEnd } = owner.span;
  const requestStart = request.started_at;
  requireValid(!requestStart || (!ownerStart || requestStart >= ownerStart) && (!ownerEnd || requestStart <= ownerEnd),
    'Request start is outside its owner lifecycle.');
  const window = scopes.get(event.scope_id).window;
  requireValid(owner.stream === window.stream_span_id, 'Request is assigned to another native stream.');
  const { started_at: start, cutoff } = window;
  requireValid(!event.observed_at || (!start || event.observed_at >= start) && (!cutoff || event.observed_at <= cutoff),
    'Request is outside its native counter window.');
  requireValid((event.method === 'shared_unattributed') === (owner.span.kind === 'shared'),
    'Shared requests require a shared owner.');
  requireValid(Array.isArray(event.associated_span_ids) && new Set(event.associated_span_ids).size === event.associated_span_ids.length
    && event.associated_span_ids.every((ref) => nodes.has(ref) && ref !== event.owner_span_id && ref !== event.request_span_id),
  'Unknown or duplicate capability association.');
  requireValid(event.raw_counters && Object.keys(event.raw_counters).length > 0 && !Array.isArray(event.raw_counters)
    && Object.entries(event.raw_counters).every(([name, value]) => id(name) && (value === null || count(value))),
  'Invalid native raw counters.');
  // A provider may declare a canonical counter it does not report (Anthropic thinking). It must be null.
  requireValid(event.unreported_counters === undefined || (Array.isArray(event.unreported_counters)
    && event.unreported_counters.every((name) => name === 'reasoning_output_tokens' && event.usage?.[name] === null)),
  'Invalid unreported counter declaration.');
  return owner;
}

function scopeObservations(trace, nodes, scopes) {
  const seen = new Map();
  const requests = new Set();
  for (const event of trace.usage_events) {
    const owner = validateEvent(event, nodes, scopes);
    const identity = JSON.stringify([event.provider, event.identity.kind, event.identity.value]);
    const previous = seen.get(identity);
    if (previous) {
      requireValid(isDeepStrictEqual(previous, event), 'Conflicting or overlapping native request identity.');
      continue;
    }
    requireValid(!requests.has(event.request_span_id), 'A model request has more than one usage event.');
    seen.set(identity, event);
    requests.add(event.request_span_id);
    const usage = normalise(event.usage);
    owner.requestCount += 1;
    const scope = scopes.get(event.scope_id);
    const unreported = new Set(event.unreported_counters ?? []);
    owner.missing ||= event.observed_at === null || scope.window.started_at === null || scope.window.cutoff === null
      || Object.entries(usage).some(([name, value]) => value === null && !unreported.has(name));
    owner.observed.set(event.scope_id, plus(owner.observed.get(event.scope_id) ?? counters(null), usage, true));
    scope.observed = plus(scope.observed, usage, true);
  }
  for (const { span } of nodes.values()) {
    if (span.kind !== 'model_request' || requests.has(span.id)) continue;
    nodes.get(span.id).missing = true;
    nodes.get(span.parent_id).missing = true;
  }
  return { requests: requests.size, duplicates: trace.usage_events.length - seen.size };
}

function summarise(node, verified) {
  const { span, children, observed, requestCount, missing } = node;
  const coverage = span.coverage.status;
  requireValid(coverage !== 'empty' || requestCount === 0, 'Known empty scope has request evidence.');
  const ownScopes = [...observed].sort(([a], [b]) => a < b ? -1 : 1);
  let exclusive = null;
  if (coverage === 'empty' && !missing) exclusive = counters(0);
  if (coverage === 'complete' && requestCount && !missing && (ownScopes.length === 1 || verified)) {
    exclusive = ownScopes.reduce((total, [, usage]) => plus(total, usage, false), counters(0));
  }
  const accounted = !span.descendants_reason && children.every((child) => child.result.inclusive !== null);
  // An evidenced empty span adds zero and introduces no counter window.
  let scope = ownScopes.length > 1 ? false : ownScopes[0]?.[0] ?? null;
  for (const child of children) {
    if (child.scope === null) continue;
    scope = scope === null || scope === child.scope ? child.scope : false;
  }
  node.scope = scope;
  const canCombine = verified || scope !== false;
  const inclusive = exclusive !== null && accounted && canCombine
    ? children.reduce((total, child) => plus(total, child.result.inclusive, false), exclusive) : null;
  return { exclusive, inclusive, observed_by_scope: Object.fromEntries(ownScopes), request_count: requestCount,
    reason: inclusive !== null ? null : exclusive === null ? span.coverage.reason ?? 'incomplete_request_counters'
      : span.descendants_reason ?? (!canCombine ? 'unverified_scope_boundaries' : 'incomplete_descendant_coverage') };
}

export function reconcileTrace(trace) {
  requireValid(trace?.schema_version === TRACE_VERSION && id(trace.id) && Array.isArray(trace.spans)
    && id(trace.prompt_id) && (trace.session_ref === null || id(trace.session_ref))
    && (trace.task_ref === null || id(trace.task_ref)) && Array.isArray(trace.usage_events)
    && Array.isArray(trace.scopes), 'Invalid or unsupported trace contract.');
  const verified = trace.boundary?.status === 'verified';
  requireValid(verified ? id(trace.boundary.evidence_ref)
    : trace.boundary?.status === 'unverified' && id(trace.boundary.reason), 'Missing scope boundary evidence.');
  const { nodes, order, root } = indexSpans(trace);
  const scopes = new Map();
  for (const window of trace.scopes) {
    const stream = nodes.get(window.stream_span_id);
    requireValid(id(window.id) && !scopes.has(window.id) && id(window.evidence_ref)
      && stream && stream.stream === window.stream_span_id
      && (window.started_at === null || time(window.started_at)) && (window.cutoff === null || time(window.cutoff))
      && (!window.started_at || !window.cutoff || window.started_at <= window.cutoff),
    'Invalid or duplicate native counter window.');
    scopes.set(window.id, { window, observed: counters(null) });
  }
  const counts = scopeObservations(trace, nodes, scopes);
  for (const node of order.reverse()) node.result = summarise(node, verified);
  const sorted = (entries) => Object.fromEntries([...entries].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  return { schema_version: TRACE_VERSION, trace_id: trace.id, ...counts, boundary: { ...trace.boundary },
    inclusive: root.result.inclusive, reason: root.result.reason,
    observed_by_scope: sorted([...scopes].map(([id, scope]) => [id, scope.observed])), spans: sorted([...nodes].map(([id, node]) => [id, node.result])) };
}
