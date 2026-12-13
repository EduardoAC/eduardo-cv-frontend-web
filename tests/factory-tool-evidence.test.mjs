import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { agentTraceEvidence, codexAttempt } from '../scripts/factory/codex-agent-trace.mjs';
import { captureTree, collect, snapshot } from '../scripts/factory/capture-prompt.mjs';
import { toolEvidence } from '../scripts/factory/tool-evidence.mjs';
import { reconcileTrace } from '../scripts/factory/trace-accounting.mjs';

const id = (digit) => digit.repeat(64);
const root = id('a');
const agent = id('b');
const parent = id('c');
const failed = id('d');
const retry = id('e');
const sibling = id('f');
const childTool = id('1');
const rootRequest = id('2');
const earlyRequest = id('3');
const contextRequest = id('4');
const childRequest = id('5');
const at = (second) => '2026-12-13T14:00:0' + second + '.000Z';
const usage = { input_tokens: 10, cached_input_tokens: 3, cache_write_input_tokens: 0,
  output_tokens: 4, reasoning_output_tokens: 1, total_tokens: 14 };

function tool(id, start, end, outcome = 'completed') {
  return { id, name: 'CommandExecution', category: 'shell', started_at: at(start), finished_at: at(end),
    elapsed_ms: (end - start) * 1000, outcome };
}

function proof(invocation_id, overrides = {}) {
  return { schema_version: '1.0.0', invocation_id, evidence_ref: id('6'), source: 'verified_scoped',
    parent_invocation_id: null, retry_of: null, direct_resources: null, direct_charge: null,
    direct_requests_complete: false, request_links: [], ...overrides };
}

function invocationCase() {
  return {
    execution: { id: root, tools: [tool(parent, 1, 8), tool(failed, 2, 3, 'failed'), tool(retry, 4, 6), tool(sibling, 4, 6)],
      delegates: [{ id: agent, tools: [tool(childTool, 1, 4)] }] },
    trace: { usage_events: [[rootRequest, root, 5], [earlyRequest, root, 3], [contextRequest, root, 7],
      [childRequest, agent, 3]].map(([value, owner_span_id, second]) => ({
      identity: { value }, owner_span_id, observed_at: at(second),
    })) },
  };
}

test('retains scoped nested and parallel tool relationships, retry, resources and verified external charge', () => {
  const { execution, trace } = invocationCase();
  const links = [
    { request_id: rootRequest, relationship: 'owned' },
    { request_id: earlyRequest, relationship: 'arguments' },
    { request_id: contextRequest, relationship: 'result_context' },
  ];
  const currencyCharge = { charge_ref: id('7'), currency: 'EUR', amount_minor: 35, minor_unit_scale: 2 };
  const report = toolEvidence(execution, trace, new Map(), [
    proof(retry, { retry_of: failed, parent_invocation_id: parent, direct_resources: { cpu_time_ms: 9, peak_memory_bytes: null },
      direct_charge: currencyCharge, direct_requests_complete: true, request_links: links }),
    proof(sibling, { parent_invocation_id: parent, direct_requests_complete: true,
      request_links: [{ request_id: contextRequest, relationship: 'result_context' }] }),
    proof(childTool, { request_links: [{ request_id: childRequest, relationship: 'owned' }] }),
  ]);
  const byId = new Map(report.invocations.map((item) => [item.id, item]));
  assert.equal(byId.get(retry).retry_of, failed);
  assert.equal(byId.get(retry).parent_invocation_id, parent);
  assert.equal(byId.get(retry).direct_model_requests, 1);
  assert.equal(byId.get(retry).direct_resources.cpu_time_ms, 9);
  assert.deepEqual(byId.get(retry).direct_charge, currencyCharge);
  assert.equal(byId.get(failed).status, 'failed');
  assert.equal(byId.get(sibling).direct_model_requests, 0);
  assert.equal(byId.get(sibling).associated_model_tokens, null);
  assert.equal(byId.get(childTool).direct_model_requests, null);
  assert.equal(report.request_associations.find((item) => item.request_id === contextRequest).allocation, 'shared_unattributed');
  assert.equal(report.request_associations.find((item) => item.request_id === rootRequest).owned_by, retry);
  assert.equal(report.request_associations.find((item) => item.request_id === childRequest).owned_by, childTool);
});

test('rejects invalid tool receipts and keeps competing ownership unattributed', () => {
  const { execution, trace } = invocationCase();
  const owns = [{ request_id: rootRequest, relationship: 'owned' }];
  const report = toolEvidence(execution, trace, new Map(), [
    proof(retry, { direct_requests_complete: true, request_links: owns }),
    proof(sibling, { direct_requests_complete: true, request_links: owns }),
  ]);
  assert.equal(report.request_associations[0].owned_by, null);
  assert.equal(report.request_associations[0].allocation, 'shared_unattributed');
  for (const tool of report.invocations.filter((item) => [retry, sibling].includes(item.id))) {
    assert.equal(tool.direct_model_requests, null);
    assert.equal(tool.direct_model_reason, 'conflicting_request_ownership');
  }
  function reject(receipts, pattern) {
    assert.throws(() => toolEvidence(execution, trace, new Map(), receipts), pattern);
  }
  reject([proof(retry, { retry_of: parent })], /retry/);
  reject([proof(retry, { parent_invocation_id: childTool })], /owner boundary/);
  reject([proof(retry, { request_links: [{ request_id: childRequest, relationship: 'owned' }] })], /canonical owner/);
  reject([proof(retry, { request_links: [{ request_id: earlyRequest, relationship: 'result_context' }] })], /contradicts/);
  reject([proof(retry, { parent_invocation_id: sibling }), proof(sibling, { parent_invocation_id: retry })], /Cyclic/);
  const direct_charge = { charge_ref: id('7'), currency: 'USD', amount_minor: 0, minor_unit_scale: 2 };
  reject([proof(retry, { direct_charge }), proof(sibling, { direct_charge })], /repeated direct charge/);
  reject([proof(retry, { direct_resources: { cpu_time_ms: -1, peak_memory_bytes: null } })], /resource counters/);
  const pending = execution.tools.find(item => item.id === retry);
  pending.outcome = 'inProgress';
  pending.finished_at = null;
  reject([proof(retry, { direct_requests_complete: true })], /bounded terminal lifecycle/);
  const conflict = new Map([[root, { tools: new Map([[sibling, {
    category: 'unknown', status: 'unknown', started_at: null, finished_at: null,
    lifecycle_reason: 'conflicting_native_tool_records',
  }]]) }]]);
  assert.throws(() => toolEvidence(execution, trace, conflict, [proof(sibling, { direct_requests_complete: true })]),
    /bounded terminal lifecycle/);
});

const terminal = (turn) => ({ type: 'event_msg', timestamp: at(8), payload: { type: 'task_complete', turn_id: turn } });
const started = (turn, parentTurn = null) => ({ type: 'event_msg', timestamp: at(0), payload: {
  type: 'task_started', turn_id: turn, ...(parentTurn ? { turn_attribution: { root_turn_id: parentTurn, parent_turn_id: parentTurn } } : {}),
} });
function nativeTool(thread, turn, id, item, times = { started_at_ms: Date.parse(at(1)), completed_at_ms: Date.parse(at(3)) }) {
  return { type: 'event_msg', timestamp: at(3), payload: { type: 'item_completed', thread_id: thread, turn_id: turn,
    ...times, item: { id, status: 'completed', ...item } } };
}
function nativeCharge(thread, turn) {
  return { type: 'token_usage_record', timestamp: at(4), payload: { thread_id: thread, session_id: 'owner',
    turn_id: turn, response_id: turn + '-response', usage, turn_token_usage: usage } };
}

test('native owner and delegate activity records bounded footprints without guessing context, costs, retries or CPU', () => {
  const thread = '00000000-1234-1234-1234-123456789abc';
  const delegate = 'aaaaaaaa-1234-1234-1234-123456789abc';
  const item = nativeTool(thread, 'root', 'private-native-id', { type: 'CommandExecution', exit_code: 7,
    command: ['sh', 'private-args'], aggregated_output: 'private-résult', duration: { secs: 1, nanos: 500000000 } });
  const mcp = nativeTool(delegate, 'child', 'private-link', { type: 'McpToolCall', tool: 'private-tool',
    arguments: { value: 'private-args' }, result: { nested: 'private-result' } }, {});
  const rootRows = [started('root'), item, item, nativeCharge(thread, 'root'), terminal('root')];
  const childRows = [started('child', 'root'), mcp, nativeCharge(delegate, 'child'), terminal('child')];
  const attempts = new Map();
  const execution = captureTree(rootRows, thread, 'root', 'Stop', () => childRows, null,
    (owner) => owner === thread ? [delegate] : [],
    (id, rows, stream, turn) => attempts.set(id, codexAttempt(rows, stream, turn)));
  const evidence = agentTraceEvidence(execution, attempts);
  const [shell, child] = evidence.tool_evidence.invocations;
  assert.equal(shell.status, 'failed');
  assert.equal(shell.elapsed_ms, 2000);
  assert.equal(shell.native_duration_ms, 1500);
  assert.equal(shell.payload_footprint.result_bytes, Buffer.byteLength('private-résult'));
  assert.equal(shell.payload_footprint.arguments_bytes, Buffer.byteLength(JSON.stringify(item.payload.item.command)));
  assert.equal(child.owner_span_id, execution.delegates[0].id);
  assert.equal(child.started_at, null);
  assert.equal(child.native_duration_ms, null);
  assert.equal(child.payload_footprint.result_basis, 'recorded_result_json_utf8');
  assert(shell.retry_of === null && shell.direct_charge === null && shell.direct_resources === null);
  assert.equal(shell.direct_model_requests, null);
  assert.equal(evidence.tool_evidence.request_associations.length, 0);
  assert.deepEqual(evidence.usage, reconcileTrace(evidence.trace));
  assert.equal(evidence.usage.requests, 2);
  assert.equal(evidence.usage.inclusive, null);
  assert.doesNotMatch(JSON.stringify(evidence.tool_evidence), /private-|123456789abc/);
});

test('unknown, pending and conflicting native evidence stay unavailable and collector replay stays idempotent', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-tool-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const first = nativeTool('owner', 'turn', 'test-tool', { type: 'CommandExecution',
    aggregated_output: 'original', duration: { secs: 0, nanos: 900000000 } });
  const second = structuredClone(first);
  second.payload.item.aggregated_output = 'conflicting';
  const open = nativeTool('owner', 'turn', 'open-tool', { type: 'CommandExecution', status: 'inProgress',
    command: ['node', 'private-command'], aggregated_output: 'premature-result' },
  { started_at_ms: Date.parse(at(1)) });
  open.payload.type = 'item_started';
  const rows = [started('turn'), first, second, open, nativeCharge('owner', 'turn'), terminal('turn')];
  const event = { hook_event_name: 'Stop', session_id: 'owner', turn_id: 'turn' };
  const receipt = snapshot(rows, 'owner', 'turn');
  collect(event, rows, directory);
  collect(event, rows, directory);
  const traceDir = path.join(directory, 'agent-traces', receipt.id);
  const versions = fs.readdirSync(traceDir);
  assert.equal(versions.length, 1);
  const evidence = JSON.parse(fs.readFileSync(path.join(traceDir, versions[0]), 'utf8'));
  const conflict = evidence.tool_evidence.invocations.find(item => item.lifecycle_reason);
  const pending = evidence.tool_evidence.invocations.find(item => item.status === 'open');
  assert.equal(conflict.payload_footprint, null);
  assert.equal(conflict.native_duration_ms, null);
  assert.equal(conflict.status, 'unknown');
  assert.equal(conflict.lifecycle_reason, 'conflicting_native_tool_records');
  assert.equal(pending.status, 'open');
  assert.equal(pending.finished_at, null);
  assert.equal(pending.payload_footprint.arguments_bytes, Buffer.byteLength(JSON.stringify(open.payload.item.command)));
  assert.equal(pending.payload_footprint.result_bytes, null);
  assert.equal(pending.direct_model_requests, null);
  assert.equal(evidence.usage.inclusive.total_tokens, 14);
});

test('native lifecycle reconciles out of order and withholds contradictory evidence across categories', () => {
  const turn = 'turn';
  const thread = 'owner';
  const inverted = nativeTool(thread, turn, 'inverted', { type: 'CommandExecution' }, {
    started_at_ms: Date.parse(at(4)), completed_at_ms: Date.parse(at(3)),
  });
  const dynamic = nativeTool(thread, turn, 'conflicting-dynamic', { type: 'DynamicToolCall', status: 'failed' });
  const repeat = structuredClone(dynamic);
  repeat.payload.item.status = 'completed';
  const finish = nativeTool(thread, turn, 'out-of-order', { type: 'FileChange' }, { completed_at_ms: Date.parse(at(4)) });
  const begin = nativeTool(thread, turn, 'out-of-order', { type: 'FileChange', status: 'inProgress' }, { started_at_ms: Date.parse(at(2)) });
  begin.payload.type = 'item_started';
  const project = (items) => {
    const rows = [started(turn), ...items, nativeCharge(thread, turn), terminal(turn)];
    const execution = snapshot(rows, thread, turn);
    return agentTraceEvidence(execution, new Map([[execution.id, codexAttempt(rows, thread, turn)]])).tool_evidence;
  };
  const events = [inverted, dynamic, repeat, finish, begin];
  const projected = project(events);
  assert.deepEqual(projected, project(events.slice().reverse()));
  const edit = projected.invocations.find(item => item.category === 'edit');
  assert.equal(edit.status, 'completed');
  assert.equal(edit.started_at, at(2));
  assert.equal(edit.finished_at, at(4));
  assert.equal(edit.elapsed_ms, 2000);
  const problems = projected.invocations.filter(item => item.lifecycle_reason);
  assert.deepEqual(problems.map(item => item.lifecycle_reason).sort(),
    ['conflicting_native_tool_records', 'contradictory_native_tool_timing']);
  assert(problems.every(item => item.status === 'unknown' && item.started_at === null && item.finished_at === null));
});
