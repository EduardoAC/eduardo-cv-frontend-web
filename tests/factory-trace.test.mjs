import assert from 'node:assert/strict';
import test from 'node:test';
import { snapshot } from '../scripts/factory/capture-prompt.mjs';
import { traceFromCodexReceipt } from '../scripts/factory/codex-trace-adapter.mjs';
import { reconcileTrace, TRACE_VERSION } from '../scripts/factory/trace-accounting.mjs';

const start = '2026-12-05T10:00:00.000Z';
const finish = '2026-12-05T10:00:03.000Z';
const usage = { input_tokens: 10, cached_input_tokens: 7, cache_write_input_tokens: 0,
  output_tokens: 4, reasoning_output_tokens: 1, total_tokens: 14 };
const evidence = { status: 'verified', evidence_ref: 'boundary-1' };
const unverified = { status: 'unverified', reason: 'reviewer_overlap_unknown' };

function span(id, kind, parent_id, options = {}) {
  return { id, kind, parent_id, trace_id: 'trace', status: 'completed', started_at: start, finished_at: finish,
    attempt: 1, retry_of: null, capability: null, runtime: null, evidence_ref: 'fixture',
    coverage: { status: 'complete', evidence_ref: 'fixture' }, ...options };
}

function fixture() {
  const trace = { schema_version: TRACE_VERSION, id: 'trace', root_span_id: 'root', prompt_id: 'prompt-1',
    session_ref: 'session-1', task_ref: 'task-1', boundary: evidence,
    scopes: [{ id: 'owner', stream_span_id: 'root', started_at: start, cutoff: finish, evidence_ref: 'owner' }],
    spans: [span('root', 'prompt', null)], usage_events: [] };
  function window(id, stream_span_id) {
    trace.scopes.push({ id, stream_span_id, started_at: start, cutoff: finish, evidence_ref: id });
  }
  function add(owner, scope_id = 'owner', provider = 'vendor-1', value = owner) {
    const request = 'request-' + owner;
    trace.spans.push(span(request, 'model_request', owner, { coverage: { status: 'empty', evidence_ref: 'request' } }));
    const event = { identity: { kind: 'provider_request', value }, provider, request_span_id: request,
      owner_span_id: owner, scope_id, counter_semantics: 'native-v1', evidence_ref: 'receipt',
      method: owner === 'shared' ? 'shared_unattributed' : 'scoped_allocation', observed_at: finish,
      raw_counters: { ...usage, provider_extra_count: 9 }, usage: { ...usage }, associated_span_ids: [] };
    trace.usage_events.push(event);
    return event;
  }
  return { trace, add, window };
}

test('nested and parallel trace attempts reconcile root, root skill/tool, direct work and shared usage once', () => {
  const { trace, add, window } = fixture();
  const cap = { id: 'reviewer', version: 'v2' };
  trace.spans.push(span('agent-a', 'agent', 'root', { capability: cap, status: 'failed' }),
    span('agent-b', 'agent', 'root', { capability: cap, attempt: 2, retry_of: 'agent-a' }),
    span('agent-c', 'agent', 'root', { status: 'cancelled' }),
    span('nested', 'agent', 'agent-b', { status: 'interrupted' }),
    span('nested-tool', 'tool', 'nested'),
    span('skill', 'skill', 'root'), span('tool', 'tool', 'root'),
    span('direct', 'direct', 'root'), span('shared', 'shared', 'root'));
  for (const stream of ['agent-a', 'agent-b', 'agent-c', 'nested']) window(stream, stream);
  for (const item of trace.spans.slice()) {
    const scope = item.kind === 'agent' ? item.id : item.id === 'nested-tool' ? 'nested' : 'owner';
    add(item.id, scope);
  }
  trace.usage_events.at(-1).associated_span_ids = ['skill', 'tool'];
  const result = reconcileTrace(trace);
  assert.equal(result.requests, 10);
  assert.equal(result.inclusive.total_tokens, 140);
  assert.equal(result.inclusive.input_tokens, 100);
  assert.equal(result.inclusive.cached_input_tokens, 70);
  assert.equal(result.inclusive.uncached_input_tokens, 30);
  assert.equal(result.inclusive.output_tokens, 40);
  assert.equal(result.inclusive.reasoning_output_tokens, 10);
  for (const item of trace.spans) {
    const actual = result.spans[item.id];
    const children = trace.spans.filter((entry) => entry.parent_id === item.id);
    for (const key of Object.keys(actual.inclusive)) {
      assert.equal(actual.inclusive[key], actual.exclusive[key]
        + children.reduce((sum, child) => sum + result.spans[child.id].inclusive[key], 0));
    }
  }
  assert.equal(result.spans['agent-b'].inclusive.total_tokens, 42);
  assert.equal(result.spans.skill.inclusive.total_tokens, 14);
  assert.equal(result.spans.tool.inclusive.total_tokens, 14);
  assert.equal(result.spans.shared.exclusive.total_tokens, 14);
  trace.spans.reverse();
  trace.usage_events.reverse();
  trace.scopes.reverse();
  assert.deepEqual(reconcileTrace(trace), result);
});

test('one verified native counter window can include nested allocations without a cross-scope attestation', () => {
  const { trace, add } = fixture();
  trace.boundary = unverified;
  trace.spans.push(span('tool', 'tool', 'root'));
  add('root');
  add('tool');
  const result = reconcileTrace(trace);
  assert.equal(result.inclusive.total_tokens, 28);
  assert.equal(result.spans.root.exclusive.total_tokens, 14);
  assert.equal(result.spans.tool.inclusive.total_tokens, 14);
});

test('unknown overlap leaves reviewer and owner native scopes non-additive', () => {
  const { trace, add, window } = fixture();
  trace.boundary = unverified;
  trace.spans.push(span('agent', 'agent', 'root'));
  window('reviewer', 'agent');
  add('root');
  add('agent', 'reviewer');
  const result = reconcileTrace(trace);
  assert.equal(result.inclusive, null);
  assert.equal(result.reason, 'unverified_scope_boundaries');
  assert.equal(result.observed_by_scope.owner.total_tokens, 14);
  assert.equal(result.observed_by_scope.reviewer.total_tokens, 14);
  assert.equal(result.spans.agent.inclusive.total_tokens, 14);
  trace.boundary = evidence;
  assert.equal(reconcileTrace(trace).inclusive.total_tokens, 28);
});

test('partial, missing request and unknown counters preserve observed subtotals with no inferred zero', () => {
  const { trace, add, window } = fixture();
  window('reviewer', 'root');
  const rootEvent = add('root');
  rootEvent.usage.cached_input_tokens = null;
  rootEvent.raw_counters.cached_input_tokens = null;
  trace.spans.push(span('tool', 'tool', 'root'));
  add('tool');
  trace.usage_events.pop();
  const result = reconcileTrace(trace);
  assert.equal(result.inclusive, null);
  assert.equal(result.observed_by_scope.owner.total_tokens, 14);
  assert.equal(result.observed_by_scope.owner.uncached_input_tokens, null);
  assert.equal(result.observed_by_scope.reviewer.total_tokens, null);
  assert.equal(result.spans.root.reason, 'incomplete_request_counters');
  assert.equal(result.spans.tool.exclusive, null);
  assert.equal(result.spans['request-tool'].inclusive, null);
  trace.usage_events = [];
  trace.spans = [span('root', 'prompt', null, { coverage: { status: 'empty', evidence_ref: 'empty-scan' } })];
  assert.equal(reconcileTrace(trace).inclusive.total_tokens, 0);
  trace.spans[0].coverage = { status: 'partial', reason: 'cutoff' };
  assert.equal(reconcileTrace(trace).inclusive, null);
});

test('deduplicates native identities, separates providers and fails closed on conflict', () => {
  const { trace, add, window } = fixture();
  trace.spans.push(span('agent', 'agent', 'root'));
  window('reviewer', 'agent');
  const existing = add('root', 'owner', 'vendor-1', 'request-id');
  add('agent', 'reviewer', 'vendor-2', 'request-id');
  trace.usage_events.unshift(structuredClone(existing));
  assert.equal(reconcileTrace(trace).duplicates, 1);
  assert.equal(reconcileTrace(trace).inclusive.total_tokens, 28);
  trace.usage_events.at(-1).provider = 'vendor-1';
  assert.throws(() => reconcileTrace(trace), /Conflicting or overlapping/);
});

test('rejects an invalid subset, total, version, retry, hierarchy and charge on an associated span', () => {
  const { trace, add } = fixture();
  const event = add('root');
  const change = (changeTrace, message) => {
    const copy = structuredClone(trace);
    changeTrace(copy);
    assert.throws(() => reconcileTrace(copy), message);
  };
  change((t) => { t.schema_version = '2.0.0'; }, /unsupported/);
  change((t) => { t.usage_events[0].usage.cached_input_tokens = 11; }, /Cached input/);
  change((t) => { t.usage_events[0].usage.reasoning_output_tokens = 5; }, /Reasoning/);
  change((t) => { t.usage_events[0].usage.total_tokens = 15; }, /Request total/);
  change((t) => { Object.assign(t.usage_events[0].usage, { input_tokens: null, total_tokens: 3 }); }, /Request total/);
  change((t) => { Object.assign(t.usage_events[0].usage, { input_tokens: null, output_tokens: null, total_tokens: 7 }); }, /Request total/);
  change((t) => { t.spans[0].finished_at = start; t.spans[1].started_at = finish; }, /owner lifecycle/);
  change((t) => { t.usage_events[0].method = 'shared_unattributed'; }, /shared owner/);
  change((t) => { t.usage_events[0].associated_span_ids = [event.owner_span_id]; }, /association/);
  change((t) => { t.spans.push(span('retry', 'agent', 'root', { retry_of: 'absent' })); }, /retry relationship/);
  change((t) => { t.spans.push(span('self', 'agent', 'self')); }, /cyclic/);
  change((t) => { delete t.boundary.evidence_ref; }, /boundary evidence/);
  change((t) => { t.scopes[0].cutoff = start; }, /outside its native counter window/);
  change((t) => {
    const max = Number.MAX_SAFE_INTEGER;
    const second = structuredClone(t.usage_events[0]);
    second.identity.value = 'different';
    second.request_span_id = 'second';
    Object.assign(second.usage, { input_tokens: max, output_tokens: 0, reasoning_output_tokens: 0, total_tokens: max });
    t.spans.push(span('second', 'model_request', 'root'));
    t.usage_events.push(second);
  }, /overflow/);
});

test('adapts the existing Codex v1 snapshot without changing the receipt or exposing raw identifiers', () => {
  const session = 'private-session';
  const turn = 'private-turn';
  const receipt = snapshot([
    { type: 'event_msg', timestamp: start, payload: { type: 'task_started', turn_id: turn } },
    { type: 'token_usage_record', timestamp: finish, payload: { thread_id: session, session_id: session,
      turn_id: turn, response_id: 'private-request', turn_token_usage: usage, usage } },
    { type: 'event_msg', timestamp: finish, payload: { type: 'task_complete', turn_id: turn } },
  ], session, turn);
  const original = structuredClone(receipt);
  const trace = traceFromCodexReceipt(receipt);
  assert.deepEqual(receipt, original);
  assert.doesNotMatch(JSON.stringify(trace), /private-session|private-turn|private-request/);
  assert.deepEqual(trace.usage_events[0].raw_counters, usage);
  assert.equal(trace.spans[1].runtime.served_model, null);
  const result = reconcileTrace(trace);
  assert.equal(result.inclusive.total_tokens, 14);
  assert.equal(result.observed_by_scope[receipt.id].cached_input_tokens, 7);
  assert.throws(() => traceFromCodexReceipt({ ...receipt, schema_version: '2.0.0' }), /Unsupported Codex/);
});

test('adapts retained v1 tools with omitted optional timestamps and unavailable attribution', () => {
  const session = 'legacy-session';
  const turn = 'legacy-turn';
  const receipt = snapshot([
    { type: 'event_msg', timestamp: start, payload: { type: 'task_started', turn_id: turn } },
    { type: 'event_msg', timestamp: finish, payload: { type: 'task_complete', turn_id: turn } },
  ], session, turn);
  const tool = 'a'.repeat(64);
  receipt.tools.push({ id: tool, parent_id: receipt.id, type: 'tool', category: 'shell',
    elapsed_ms: null, request_refs: [] });
  const trace = traceFromCodexReceipt(receipt);
  assert.equal(trace.spans[1].started_at, null);
  assert.equal(trace.spans[1].finished_at, null);
  assert.equal(trace.spans[1].status, 'unknown');
  const result = reconcileTrace(trace);
  assert.equal(result.inclusive, null);
  assert.equal(result.spans[tool].exclusive, null);
  assert.equal(result.spans[tool].reason, 'legacy_tool_request_ownership_unverified');
});

test('the pinned trace contract version matches the package (aiet trace version)', async () => {
  const { aietTrace } = await import('../scripts/factory/aiet.mjs');
  assert.equal(aietTrace('version').trace, TRACE_VERSION);
});
