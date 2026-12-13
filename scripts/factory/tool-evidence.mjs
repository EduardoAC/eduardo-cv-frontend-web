const opaque = (value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const count = (value) => Number.isSafeInteger(value) && value >= 0;
const nullableCount = (value) => value === null || count(value);
const instant = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString() === value;
const terminalStatuses = new Set(['completed', 'failed', 'cancelled', 'interrupted']);
const categories = new Set(['shell', 'mcp', 'dynamic', 'edit', 'search', 'delegation']);
const relationships = new Set(['arguments', 'result_context', 'owned']);
const outcomes = new Map([
  ['completed', 'completed'], ['failed', 'failed'], ['declined', 'cancelled'], ['inProgress', 'open'],
]);

function requireEvidence(condition, message) {
  if (!condition) throw Error(message);
}

function verifiedToolReceipts(receipts, tools, canonical) {
  const seen = new Set();
  const charges = new Set();
  const requestLinks = new Map();
  for (const receipt of receipts) {
    const invocation = tools.get(receipt.invocation_id);
    requireEvidence(receipt.schema_version === '1.0.0' && invocation && !seen.has(receipt.invocation_id)
      && receipt.source === 'verified_scoped' && opaque(receipt.evidence_ref), 'Invalid or duplicate tool evidence receipt.');
    seen.add(receipt.invocation_id);
    const { report } = invocation;
    for (const [type, key] of [['parent', 'parent_invocation_id'], ['retry', 'retry_of']]) {
      if (receipt[key] === null) continue;
      const other = tools.get(receipt[key]);
      requireEvidence(other && other !== invocation && other.report.owner_span_id === report.owner_span_id,
        'Tool relationship crosses an unverified owner boundary.');
      if (type === 'parent') {
        requireEvidence(other.report.started_at && report.started_at && other.report.started_at <= report.started_at
          && (!other.report.finished_at || report.finished_at && report.finished_at <= other.report.finished_at),
        'Tool parent does not enclose the observed invocation.');
      } else {
        requireEvidence(other.name === invocation.name && other.report.category === report.category && other.report.finished_at
          && report.started_at && other.report.finished_at <= report.started_at
          && ['failed', 'cancelled', 'interrupted'].includes(other.report.status),
        'Tool retry lacks a prior failed or interrupted invocation.');
      }
      report[key] = receipt[key];
    }
    const { direct_resources: resources, direct_charge: charge, direct_requests_complete: complete } = receipt;
    requireEvidence(resources === null || (resources && nullableCount(resources.cpu_time_ms) && nullableCount(resources.peak_memory_bytes)),
      'Invalid direct resource counters.');
    if (resources) {
      report.direct_resources = { cpu_time_ms: resources.cpu_time_ms, peak_memory_bytes: resources.peak_memory_bytes };
    }
    if (charge !== null) {
      requireEvidence(charge && opaque(charge.charge_ref) && !charges.has(charge.charge_ref) && typeof charge.currency === 'string' && /^[A-Z]{3}$/.test(charge.currency)
        && count(charge.amount_minor) && count(charge.minor_unit_scale) && charge.minor_unit_scale <= 6, 'Invalid or repeated direct charge.');
      charges.add(charge.charge_ref);
      report.direct_charge = { charge_ref: charge.charge_ref, currency: charge.currency,
        amount_minor: charge.amount_minor, minor_unit_scale: charge.minor_unit_scale };
    }
    requireEvidence(typeof complete === 'boolean' && Array.isArray(receipt.request_links), 'Invalid tool request coverage.');
    if (complete) {
      requireEvidence(!report.lifecycle_reason && terminalStatuses.has(report.status)
        && instant(report.started_at) && instant(report.finished_at) && report.started_at <= report.finished_at,
      'Complete tool request coverage requires a bounded terminal lifecycle.');
    }
    invocation.complete = complete;
    report.evidence_ref = receipt.evidence_ref;
    const links = new Set();
    for (const link of receipt.request_links) {
      const event = canonical.get(link.request_id);
      const key = JSON.stringify([link.request_id, link.relationship]);
      requireEvidence(opaque(link.request_id) && event?.owner_span_id === report.owner_span_id
        && relationships.has(link.relationship) && !links.has(key), 'Tool request link lacks matching canonical owner or relationship.');
      const observed = event.observed_at;
      if (observed) {
        const start = report.started_at;
        const end = report.finished_at;
        requireEvidence(link.relationship === 'arguments' ? !start || observed <= start
          : link.relationship === 'result_context' ? !end || observed >= end
            : (!start || observed >= start) && (!end || observed <= end), 'Tool request link contradicts observed lifecycle.');
      }
      links.add(key);
      const group = requestLinks.get(link.request_id) ?? [];
      group.push({ invocation_id: report.id, relationship: link.relationship });
      requestLinks.set(link.request_id, group);
    }
  }
  for (const { report } of tools.values()) {
    for (const field of ['parent_invocation_id', 'retry_of']) {
      const visited = new Set([report.id]);
      let ancestor = report[field];
      while (ancestor) {
        requireEvidence(!visited.has(ancestor), 'Cyclic tool relationships.');
        visited.add(ancestor);
        ancestor = tools.get(ancestor).report[field];
      }
    }
  }
  return requestLinks;
}

export function toolEvidence(execution, trace, attempts, receipts = []) {
  const tools = new Map();
  for (const stream of [execution, ...execution.delegates]) {
    const native = attempts.get(stream.id)?.tools;
    for (const tool of [...stream.tools].sort((a, b) => a.id.localeCompare(b.id))) {
      requireEvidence(opaque(stream.id) && opaque(tool.id) && !tools.has(tool.id), 'Invalid or duplicate native tool invocation.');
      const measured = native?.get(tool.id);
      const lifecycle = measured ?? {
        category: categories.has(tool.category) ? tool.category : 'unknown', status: outcomes.get(tool.outcome) ?? 'unknown',
        started_at: tool.started_at ?? null, finished_at: tool.finished_at ?? null,
        elapsed_ms: count(tool.elapsed_ms) ? tool.elapsed_ms : null,
        lifecycle_reason: null, native_duration_ms: null, payload_footprint: null,
      };
      tools.set(tool.id, { name: tool.name, observed: 0, ambiguous: false, complete: false, report: {
        id: tool.id, owner_span_id: stream.id, parent_invocation_id: null, retry_of: null, ...lifecycle,
        direct_resources: null, direct_charge: null, direct_model_requests: null,
        associated_model_tokens: null, associated_model_reason: 'request_fragment_usage_unavailable', evidence_ref: null,
      } });
    }
  }
  const canonical = new Map(trace.usage_events.map((event) => [event.identity.value, event]));
  const links = verifiedToolReceipts(receipts, tools, canonical);
  const request_associations = [...links].map(([request_id, relations]) => {
    const owners = new Set(relations.filter(({ relationship }) => relationship === 'owned').map(({ invocation_id }) => invocation_id));
    for (const id of owners) {
      const tool = tools.get(id);
      if (owners.size === 1) tool.observed += 1;
      else tool.ambiguous = true;
    }
    const shared = new Set(relations.map(({ invocation_id }) => invocation_id)).size > 1;
    return { request_id, relations, owned_by: owners.size === 1 ? [...owners][0] : null,
      allocation: owners.size === 1 ? 'verified_owner' : shared ? 'shared_unattributed' : 'unattributed' };
  });
  for (const item of tools.values()) {
    const { report, complete, ambiguous, observed } = item;
    if (complete && !ambiguous) report.direct_model_requests = observed;
    report.direct_model_reason = ambiguous ? 'conflicting_request_ownership'
      : complete ? null : 'direct_request_coverage_unavailable';
  }
  return {
    schema_version: '1.0.0', invocations: [...tools.values()].map(({ report }) => report), request_associations,
    coverage: { source: 'native_tool_items', complete: false, model_token_totals: 'canonical_requests_only',
      other_evidence: receipts.length ? 'verified_scoped_receipts' : 'unavailable' },
  };
}
