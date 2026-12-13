import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { externalPath } from '../factory-telemetry.mjs';
import { atomicWrite, privateFile } from './execution-store.mjs';
import { reconcileTrace } from './trace-accounting.mjs';
import { breakdownStatus } from './execution-breakdown.mjs';
import { breakdownDigest, capabilities, count, keys, kinds, publishedUsage, readApprovedBreakdowns, total,
  validateApprovedBreakdown } from './execution-breakdown-schema.mjs';

const contents = (file) => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
/** @returns {import('./execution-breakdown.mjs').Breakdown} */
export function projectApprovedTrace(trace, approval, execution) {
  keys(approval, ['execution', 'cutoff', 'traceDigest', 'capabilities']);
  assert.ok(approval.execution === execution.id && approval.cutoff === execution.cutoff && approval.traceDigest === breakdownDigest(trace),
    'Private trace is outside the approved publication scope.');
  const usage = reconcileTrace(trace);
  const scopes = trace.scopes.filter(({ stream_span_id }) => stream_span_id === trace.root_span_id);
  assert.ok(scopes.length === 1 && scopes[0].cutoff === execution.cutoff && scopes[0].started_at === execution.started,
    'Private root window differs from the published window.');
  const rootScope = total(usage.observed_by_scope[scopes[0].id]);
  const counters = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens',
    'reasoning_output_tokens', 'total_tokens'];
  const signature = (usage) => JSON.stringify(counters.map(key => usage?.[key] ?? null));
  const unique = new Map(trace.usage_events.filter(event => event.scope_id === scopes[0].id)
    .map(event => [JSON.stringify([event.provider, event.identity.kind, event.identity.value]), event.usage]));
  const observed = [...unique.values()].map(signature).sort();
  const published = execution.charges.filter(charge => charge.owner === execution.id).map(charge => signature(charge.usage)).sort();
  assert.deepEqual(observed, published, 'Private root requests differ from the published window.');
  assert.ok(count(rootScope) && rootScope === publishedUsage(execution), 'Private root subtotal differs from public evidence.');
  const spans = new Map(trace.spans.map(span => [span.id, span]));
  const owner = spans.get(trace.root_span_id);
  assert.ok(owner.started_at === execution.started && owner.finished_at === execution.finished
    && owner.status === execution.outcome, 'Private owner lifecycle differs from the published window.');
  const approved = new Map();
  for (const { span, slug: capability } of approval.capabilities) {
    assert.ok(!approved.has(span) && typeof capability === 'string' && capabilities.has(kinds[spans.get(span)?.kind] + ':' + capability),
      'Unapproved capability reference.');
    approved.set(span, capability);
  }
  const children = new Map();
  for (const span of trace.spans) {
    if (span.kind === 'model_request') continue;
    if (!children.has(span.parent_id)) children.set(span.parent_id, []);
    children.get(span.parent_id).push(span);
  }
  const ordered = [spans.get(trace.root_span_id)];
  for (const span of ordered) ordered.push(...(children.get(span.id) ?? []));
  const aliases = new Map(ordered.map(({ id }, index) => [id, 'b' + index]));
  const methodsBySpan = new Map();
  for (const event of trace.usage_events) {
    const methods = methodsBySpan.get(event.owner_span_id) ?? new Set();
    methods.add(event.method);
    methodsBySpan.set(event.owner_span_id, methods);
  }
  const nodes = ordered.map((span) => {
    const exclusive = total(usage.spans[span.id].exclusive);
    const coverage = exclusive === null && ['complete', 'empty'].includes(span.coverage.status)
      ? 'partial' : span.coverage.status;
    return {
      id: aliases.get(span.id), parent: aliases.get(span.parent_id) ?? null, kind: span.kind,
      capability: approved.get(span.id) ?? null,
      coverage, methods: [...(methodsBySpan.get(span.id) ?? [])].sort(),
      exclusive, inclusive: total(usage.spans[span.id].inclusive),
      duration: span.started_at && span.finished_at ? Date.parse(span.finished_at) - Date.parse(span.started_at) : null,
      status: breakdownStatus(span.status), retryOf: aliases.get(span.retry_of) ?? null,
    };
  });
  return validateApprovedBreakdown({ version: '2.0.0', mode: 'trace', execution: execution.id,
    cutoff: execution.cutoff, rootScope, nodes }, execution);
}

function publishedExecutions() {
  const uri = new URL('../../content/factory/prompt-receipts/', import.meta.url);
  return [...contents('../../content/factory/evolution-v1.1.0.json').executions,
    ...fs.readdirSync(uri).filter(name => name.endsWith('.json')).map(name => contents(new URL(name, uri)))];
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [source, receipt, output, ...extra] = process.argv.slice(2);
  try {
    const published = publishedExecutions();
    if (source === '--check' && !receipt) readApprovedBreakdowns(published);
    else {
      assert.ok(source && receipt && output && !extra.length, 'Supply a private trace, approval and output path.');
      const value = privateFile(externalPath(source));
      const approval = privateFile(externalPath(receipt));
      const execution = published.find(candidate => candidate.id === approval.execution);
      assert.ok(execution, 'Approval targets an unpublished execution.');
      const view = projectApprovedTrace(value.trace ?? value, approval, execution);
      atomicWrite(externalPath(path.resolve(output)), view, false);
      console.log(JSON.stringify({ execution: view.execution, publicationDigest: breakdownDigest(view) }));
    }
  } catch (error) {
    console.error(error.code === 'ERR_ASSERTION' ? error.message.split('\n')[0] : 'Execution breakdown rejected.');
    process.exitCode = 1;
  }
}
