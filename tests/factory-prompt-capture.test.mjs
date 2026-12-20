import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { captureTree, collect, rolloutRows, snapshot } from '../scripts/factory/capture-prompt.mjs';
import { completedCapture, findCapture } from '../scripts/factory/verify-capture.mjs';

const start = '2026-12-05T10:00:00.000Z';
const finish = '2026-12-05T10:00:03.000Z';
const session = 'root-session';
const event = { session_id: session, turn_id: 'turn-1', hook_event_name: 'Stop' };
const usage = { input_tokens: 10, cached_input_tokens: 7, cache_write_input_tokens: 0,
  output_tokens: 4, reasoning_output_tokens: 1, total_tokens: 14 };
const started = { type: 'event_msg', timestamp: start, payload: { type: 'task_started', turn_id: 'turn-1' } };
const response = { type: 'token_usage_record', timestamp: finish, payload: {
  turn_id: 'turn-1', thread_id: session, session_id: session, response_id: 'response-1',
  turn_token_usage: usage, usage,
} };
const shell = { type: 'event_msg', timestamp: finish, payload: {
  type: 'item_completed', turn_id: 'turn-1', thread_id: session,
  started_at_ms: Date.parse(start), completed_at_ms: Date.parse(finish),
  item: { type: 'CommandExecution', id: 'invocation-1', status: 'completed',
    command: 'PRIVATE_ARGUMENT', aggregated_output: 'PRIVATE_RESULT' },
} };

function store(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-prompt-'));
  t.after(() => fs.rmSync(directory, { force: true, recursive: true }));
  return directory;
}

test('completed capture verification binds native workspace and rejects missing or duplicate snapshots', (t) => {
  const directory = store(t);
  const rows = [{ type: 'session_meta', payload: { id: session, cwd: process.cwd() } }, started, response,
    { type: 'event_msg', timestamp: finish, payload: { type: 'task_complete', turn_id: 'turn-1' } }];
  const { value } = completedCapture(rows, process.cwd());
  assert.throws(() => completedCapture(rows, directory), /workspace differs/);
  assert.throws(() => completedCapture(rows.slice(0, -1), process.cwd()), /No completed native turn/);
  assert.throws(() => findCapture(directory, value.id), /found 0/);
  const file = collect(event, rows, directory);
  assert.deepEqual(findCapture(directory, value.id), value);
  const duplicate = path.join(path.dirname(path.dirname(file)), 'duplicate-' + value.id);
  fs.mkdirSync(duplicate, { mode: 0o700 });
  fs.copyFileSync(file, path.join(duplicate, 'execution.json'));
  assert.throws(() => findCapture(directory, value.id), /found 2/);
});

test('native items retain duration and exclude arguments, results and unverified costs', () => {
  const value = snapshot([started, response, response, shell], session, 'turn-1', 'Stop');
  assert.equal(value.requests.length, 1);
  assert.equal(value.requests[0].usage.uncached_input_tokens, 3);
  assert.equal(value.own_usage.total_tokens, 14);
  assert.equal(value.inclusive_usage, null);
  assert.equal(value.requests[0].served_model, null);
  assert.equal(value.requests[0].api_estimate, null);
  assert.equal(value.tools[0].elapsed_ms, 3000);
  assert.deepEqual(value.tools[0].request_refs, []);
  assert.doesNotMatch(JSON.stringify(value), /PRIVATE_|root-session|invocation-1|response-1/);
});

test('zero and missing counters differ and conflicting responses fail closed', () => {
  const zero = { ...usage, cached_input_tokens: 0 };
  const record = structuredClone(response);
  record.payload.usage = zero;
  record.payload.turn_token_usage = zero;
  assert.equal(snapshot([started, record], session, 'turn-1').requests[0].usage.cached_input_tokens, 0);
  assert.equal(snapshot([started], session, 'turn-1').own_usage, null);
  assert.throws(() => snapshot([started, response, record], session, 'turn-1'), /Conflicting/);
  record.payload.usage = { ...zero, reasoning_output_tokens: 5 };
  assert.throws(() => snapshot([started, record], session, 'turn-1'), /subsets/);
});

test('hook replay has one private snapshot and recovers a prior recorded interruption', (t) => {
  const root = store(t);
  const submit = { ...event, hook_event_name: 'UserPromptSubmit' };
  assert.equal(collect(submit, [], root), null);
  assert.deepEqual(fs.readdirSync(root), []);
  const file = collect(submit, [started], root);
  assert.equal(JSON.parse(fs.readFileSync(file)).outcome, 'open');
  collect(event, [started, response, shell], root);
  const before = fs.statSync(file);
  assert.equal(collect(event, [started, response, shell], root), file);
  assert.equal(fs.statSync(file).ino, before.ino);
  assert.equal(before.mode & 0o777, 0o600);
  assert.equal(fs.statSync(path.dirname(file)).mode & 0o777, 0o700);
  const aborted = { type: 'event_msg', timestamp: finish, payload: { type: 'turn_aborted', turn_id: 'turn-1' } };
  collect({ ...submit, turn_id: 'turn-2' }, [started, response, shell, aborted], root);
  const recovered = JSON.parse(fs.readFileSync(file));
  assert.equal(recovered.outcome, 'interrupted');
  assert.equal(recovered.requests.length, 1);
  assert.equal(recovered.finished_at, finish);
  assert.equal(collect(event, [started, response, shell], root), file);
  assert.equal(JSON.parse(fs.readFileSync(file)).outcome, 'interrupted');
});

test('Interrupt marks only an existing snapshot without rebuilding native evidence', (t) => {
  const root = store(t);
  const interrupt = { ...event, hook_event_name: 'Interrupt' };
  const unreadable = () => { throw Error('Interrupt must not read native evidence'); };
  assert.equal(collect(interrupt, [], root, unreadable), null);
  const file = collect(event, [started, response, shell], root);
  const before = JSON.parse(fs.readFileSync(file));
  assert.equal(collect(interrupt, [], root, unreadable), file);
  assert.deepEqual(JSON.parse(fs.readFileSync(file)), { ...before, interruption_observed: true });
  const updated = fs.statSync(file);
  collect(interrupt, [], root, unreadable);
  assert.equal(fs.statSync(file).ino, updated.ino);
});

function collectInChild(root, rows, hookEvent = event) {
  const collector = new URL('../scripts/factory/capture-prompt.mjs', import.meta.url).href;
  return new Promise((resolve, reject) => {
    const source = `import {collect} from ${JSON.stringify(collector)};
      try { console.log(collect(${JSON.stringify(hookEvent)}, ${JSON.stringify(rows)}, process.argv[1])); }
      catch (error) { console.error(error.message); process.exitCode = 1; }`;
    const child = spawn(process.execPath, ['--input-type=module', '-e', source, root]);
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.on('error', reject);
    child.on('close', (status) => resolve({ status, output: output.trim() }));
  });
}

test('distinct turns can initialise one store concurrently without partial files', async (t) => {
  const root = store(t);
  const files = await Promise.all(['turn-1', 'turn-2'].map((turn) => collectInChild(root,
    [{ ...started, payload: { ...started.payload, turn_id: turn } }], { ...event, turn_id: turn })));
  assert.notEqual(files[0].output, files[1].output);
  for (const { output, status } of files) {
    assert.equal(status, 0, output);
    assert.equal(JSON.parse(fs.readFileSync(output)).outcome, 'stop_observed');
  }
});

test('competing captures of the same execution preserve the richer native evidence', async (t) => {
  const root = store(t);
  const files = await Promise.all([
    collectInChild(root, [started], { ...event, hook_event_name: 'UserPromptSubmit' }),
    collectInChild(root, [started, response, shell]),
    collectInChild(root, [started, response, shell]),
  ]);
  assert.ok(files.every(({status}) => status === 0), JSON.stringify(files));
  assert.equal(new Set(files.map(({ output }) => output)).size, 1);
  const value = JSON.parse(fs.readFileSync(files[0].output));
  assert.equal(value.own_usage.total_tokens, 14);
  assert.equal(value.tools.length, 1);
  assert.equal(value.outcome, 'stop_observed');
});

test('concurrent executions cannot claim the same provider response', async (t) => {
  const root = store(t);
  const results = await Promise.all(['turn-1', 'turn-2'].map((turn) => collectInChild(root,
    [started, response].map((row) => ({ ...row, payload: { ...row.payload, turn_id: turn } })),
    { ...event, turn_id: turn })));
  assert.deepEqual(results.map(({ status }) => status).sort(), [0, 1]);
  assert.match(results.find(({ status }) => status === 1).output, /identity belongs to another snapshot/);
  const value = JSON.parse(fs.readFileSync(results.find(({ status }) => status === 0).output));
  assert.equal(value.own_usage.total_tokens, 14);
});

test('only the incomplete final rollout line is ignored', () => {
  assert.deepEqual(rolloutRows(JSON.stringify(started) + '\n{"not-yet'), [started]);
  assert.throws(() => rolloutRows('{"corrupt\n' + JSON.stringify(started) + '\n'), SyntaxError);
});

test('explicit native links preserve three descendant levels and reject cycles', () => {
  const agents = ['a', 'b', 'c'].map((digit) => digit.repeat(8) + '-1234-1234-1234-123456789abc');
  const rootSession = '00000000-1234-1234-1234-123456789abc';
  function link(from, to, turn) {
    return { type: 'event_msg', payload: { type: 'item_completed', thread_id: from, turn_id: turn,
      item: { type: 'CollabAgentToolCall', tool: 'spawnAgent', id: 'spawn-' + turn,
        senderThreadId: from, receiverThreadIds: [to], prompt: 'PRIVATE_PROMPT' },
    } };
  }
  const rootRows = [started, link(rootSession, agents[0], 'turn-1')];
  const rowsByAgent = new Map(agents.slice(0, 2).map((agent, index) => {
    const turn = 'turn-' + (index + 2);
    return [agent, [{ ...started, payload: { ...started.payload, turn_id: turn, turn_attribution: {
      root_turn_id: 'turn-1', parent_turn_id: 'turn-' + (index + 1),
    } } }, link(agent, agents[index + 1], turn)]];
  }));
  const snapshot = () => captureTree(rootRows, rootSession, 'turn-1', 'Stop', (agent) => rowsByAgent.get(agent));
  const value = snapshot();
  const [first, second, third] = value.delegates;
  assert.equal(first.parent_id, value.id);
  assert.equal(second.parent_id, first.id);
  assert.equal(third.parent_id, second.id);
  assert.equal(third.own_usage, null);
  assert.equal(third.coverage.responses, 'unavailable');
  assert.doesNotMatch(JSON.stringify(value), /PRIVATE_PROMPT|123456789abc/);
  rowsByAgent.get(agents[1]).push(link(agents[1], rootSession, 'turn-3'));
  assert.throws(snapshot, /Cyclic/);
});

test('a submit before native start keeps one identity through interruption recovery', (t) => {
  const root = store(t);
  const receipt = '2026-12-05T09:59:59.000Z';
  const file = collect({ ...event, hook_event_name: 'UserPromptSubmit' }, [], root, undefined, receipt);
  assert.equal(JSON.parse(fs.readFileSync(file)).started_at, receipt);
  const interrupted = collect({ ...event, hook_event_name: 'Interrupt' }, [started, shell], root);
  assert.equal(interrupted, file);
  assert.equal(JSON.parse(fs.readFileSync(file)).interruption_observed, true);
  const aborted = { type: 'event_msg', timestamp: finish, payload: { type: 'turn_aborted', turn_id: 'turn-1' } };
  collect({ ...event, hook_event_name: 'UserPromptSubmit', turn_id: 'turn-2' }, [started, shell, aborted], root);
  const final = JSON.parse(fs.readFileSync(file));
  assert.equal(final.outcome, 'interrupted');
  assert.equal(final.native_started_at, start);
  assert.equal(final.elapsed_ms, 4000);
});

test('immutable historical rate cards price only exact evidenced tiers at the effective date', async (t) => {
  const { registerRateCard, loadRateCards, estimateRequest } = await import('../scripts/factory/pricing.mjs');
  const root = store(t);
  const card = { provider: 'synthetic', served_model: 'example-v1', tier: 'standard',
    effective_at: start, observed_at: finish, currency: 'USD', unit: 100,
    uncached_input: 2, cached_input: 1, output: 4, multiplier: 2,
    source_url: 'https://example.invalid/synthetic', synthetic: true };
  const first = registerRateCard(root, card);
  assert.equal(registerRateCard(root, card), first);
  const nextTime = '2026-12-06T00:00:00.000Z';
  registerRateCard(root, { ...card, effective_at: nextTime, observed_at: nextTime, output: 8 });
  const cards = loadRateCards(root);
  const request = { ...card, observed_at: finish, usage: { uncached_input_tokens: 3, cached_input_tokens: 7, output_tokens: 4, reasoning_output_tokens: 1 }};
  assert.equal(estimateRequest(request, cards), null);
  assert.equal(estimateRequest(request, cards, { synthetic: true }).amount, 0.58);
  assert.equal(estimateRequest({ ...request, observed_at: nextTime }, cards, { synthetic: true }).amount, 0.9);
  assert.equal(estimateRequest({ ...request, tier: null }, cards, { synthetic: true }), null);
  fs.writeFileSync(first, JSON.stringify({ ...card, output: 100 }));
  assert.throws(() => loadRateCards(root), /Immutable pricing card changed/);
});

test('SubagentStop registers an owner-only link and resolves an explicitly attributed child', async (t) => {
  const { recordChildLink, childLinkDigests } = await import('../scripts/factory/capture-prompt.mjs');
  const root = store(t);
  const parent = '00000000-1234-1234-1234-123456789abc';
  const child = 'aaaaaaaa-1234-1234-1234-123456789abc';
  recordChildLink(root, parent, 'turn-1', child);
  recordChildLink(root, parent, 'turn-1', child);
  const linkDir = path.join(root, 'links', fs.readdirSync(path.join(root, 'links'))[0]);
  const names = fs.readdirSync(linkDir);
  assert.equal(names.length, 1);
  assert.match(names[0], /^[a-f0-9]{64}\.json$/);
  assert.equal(fs.statSync(path.join(linkDir, names[0])).mode & 0o777, 0o600);
  const childStart = { ...started, payload: { ...started.payload, turn_id: 'child-turn',
    turn_attribution: { root_turn_id: 'turn-1', parent_turn_id: 'turn-1' } } };
  const childResponse = { ...response, payload: { ...response.payload, thread_id: child, turn_id: 'child-turn' } };
  const childHook = { ...event, session_id: parent, hook_event_name: 'SubagentStop', agent_id: child };
  assert.equal(collect(childHook, [], root), null);
  assert.equal(fs.existsSync(path.join(root, 'prompts')), false);
  const file = collect({ ...event, session_id: parent }, [started], root, () => [childStart, childResponse],
    undefined, (stream, turn) => childLinkDigests(root, stream, turn).size ? [child] : []);
  const value = JSON.parse(fs.readFileSync(file));
  assert.equal(value.delegates[0].parent_id, value.id);
  assert.equal(value.delegates[0].own_usage.total_tokens, 14);
  assert.equal(value.inclusive_usage, null);
});

test('inclusive accounting requires exact independently verified, finished charge windows', async () => {
  const { reconcileCanonical } = await import('../scripts/factory/canonical-accounting.mjs');
  const terminalRow = { type: 'event_msg', timestamp: finish, payload: { type: 'task_complete', turn_id: 'turn-1' } };
  const root = snapshot([started, response, terminalRow], session, 'turn-1');
  const child = structuredClone(root);
  child.id = 'f'.repeat(64);
  child.parent_id = root.id;
  child.requests[0].id = 'e'.repeat(64);
  child.requests[0].parent_id = child.id;
  root.delegates.push(child);
  assert.equal(reconcileCanonical(root).get(root.id).exclusive.total_tokens, 14);
  assert.equal(reconcileCanonical(root).get(root.id).inclusive, null);
  const receipt = { execution_id: root.id, basis: 'independently_verified_native_boundaries',
    evidence_digest: 'a'.repeat(64), streams: [root, child].map((node) => ({
      execution_id: node.id, finished_at: node.finished_at, charge_ids: node.requests.map(({ id }) => id),
    })) };
  assert.equal(reconcileCanonical(root, receipt).get(root.id).inclusive.total_tokens, 28);
  assert.equal(reconcileCanonical(root, receipt).get(child.id).inclusive.total_tokens, 14);
  const incorrect = structuredClone(receipt);
  incorrect.streams[0].charge_ids[0] = 'c'.repeat(64);
  assert.throws(() => reconcileCanonical(root, incorrect), /does not cover/);
  child.requests[0].id = root.requests[0].id;
  assert.throws(() => reconcileCanonical(root, receipt), /Duplicate/);
});

test('ordinary hook captures scoped native agent attempts, reports model labels and appends distinct revisions', async (t) => {
  const local = store(t);
  const native = path.join(local, 'sessions');
  fs.mkdirSync(native);
  const telemetry = path.join(local, 'private-store');
  const parent = '00000000-1234-1234-1234-123456789abc';
  const agent = 'aaaaaaaa-1234-1234-1234-123456789abc';
  const other = 'bbbbbbbb-1234-1234-1234-123456789abc';
  const foreign = 'cccccccc-1234-1234-1234-123456789abc';
  const guardian = 'dddddddd-1234-1234-1234-123456789abc';
  const terminalRow = { type: 'event_msg', timestamp: finish,
    payload: { type: 'task_complete', turn_id: 'turn-1' } };
  const meta = (id, extra = {}) => ({ type: 'session_meta', payload: {
    id, cwd: process.cwd(), creator_account_id: 'private-account', ...extra,
  } });
  const write = (id, rows) => {
    const file = path.join(native, 'rollout-fixture-' + id + '.jsonl');
    fs.writeFileSync(file, rows.map((row) => JSON.stringify(row)).join('\n') + '\n');
    return file;
  };
  const child = (id, turn, parentTurn, rootTurn, ended) => [
    { ...started, payload: { ...started.payload, turn_id: turn, root_turn_id: rootTurn,
      turn_attribution: { turn_id: turn, parent_turn_id: parentTurn, root_turn_id: rootTurn } } },
    { ...response, payload: { ...response.payload, session_id: parent, thread_id: id,
      turn_id: turn, root_turn_id: rootTurn, response_id: 'request-' + turn, model: 'provider-reported' } },
    ended,
  ].filter(Boolean);
  const rootResponse = { ...response, payload: { ...response.payload, session_id: parent,
    thread_id: parent, model: 'provider-reported' } };
  const calls = ['spawn_agent', 'followup_task', 'spawn_agent'].map((name) =>
    ({ type: 'response_item', payload: { type: 'function_call', name, arguments: 'PRIVATE_PROMPT' } }));
  const rootRows = [meta(parent), started, ...calls, rootResponse, terminalRow];
  const transcript_path = write(parent, rootRows);
  const scoped = meta(agent, { parent_thread_id: parent, thread_source: 'subagent', agent_role: 'engineering_quality_reviewer' });
  const failed = { ...terminalRow, payload: { ...terminalRow.payload, turn_id: 'attempt-1',
    error: { message: 'PRIVATE_FAILURE' } } };
  const completed = { ...terminalRow, payload: { ...terminalRow.payload, turn_id: 'attempt-2' } };
  const first = child(agent, 'attempt-1', 'turn-1', 'turn-1', failed);
  const subsequent = child(agent, 'attempt-2', 'turn-1', 'turn-1');
  write(agent, [scoped, ...first, ...subsequent, ...child(agent, 'unrelated-turn', 'foreign-parent', 'turn-1')]);
  write(other, [meta(other, { parent_thread_id: parent, thread_source: 'subagent', cwd: local }), ...child(other, 'wrong-checkout', 'turn-1', 'turn-1')]);
  write(foreign, [meta(foreign, { parent_thread_id: parent, thread_source: 'subagent', creator_account_id: 'other-account' }),
    ...child(foreign, 'wrong-account', 'turn-1', 'turn-1')]);
  write(guardian, [meta(guardian, { parent_thread_id: parent, thread_source: 'guardian_review' }),
    ...child(guardian, 'platform-approval', 'turn-1', 'turn-1')]);

  const invoke = (hook_event_name, turn_id = 'turn-1') => new Promise((resolve, reject) => {
    const collector = spawn(process.execPath, [new URL('../scripts/factory/capture-prompt.mjs', import.meta.url).pathname], {
      env: { ...process.env, CODEX_HOME: local, FACTORY_TELEMETRY_ROOT: telemetry },
    });
    let stderr = '';
    collector.stderr.on('data', (data) => { stderr += data; });
    collector.on('error', reject);
    collector.on('exit', (status) => {
      if (status === 0) resolve();
      else reject(Error(stderr));
    });
    collector.stdin.end(JSON.stringify({ session_id: parent, turn_id, cwd: process.cwd(), hook_event_name, transcript_path }));
  });
  // The Codex closeout runs detached after Stop has returned {}: wait for its summary line.
  const summaryLog = path.join(telemetry, 'prompt-summaries.jsonl');
  const closeout = async (count) => {
    for (let waited = 0; waited < 15_000; waited += 50) {
      if (fs.existsSync(summaryLog) && fs.readFileSync(summaryLog, 'utf8').trim().split('\n').length >= count) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw Error('Codex closeout did not write its summary');
  };
  await invoke('UserPromptSubmit');
  await invoke('Stop');
  await closeout(1);
  const receiptId = snapshot(rootRows, parent, 'turn-1').id;
  const revisions = path.join(telemetry, 'agent-traces', receiptId);
  const priorFiles = fs.readdirSync(revisions);
  assert.equal(priorFiles.length, 2);
  await invoke('Stop');
  // A replayed Stop starts another closeout; give it time to finish before counting revisions.
  await new Promise((resolve) => setTimeout(resolve, 1_000));
  assert.deepEqual(fs.readdirSync(revisions), priorFiles);
  // Zero-token closeout: one private summary per revision; the detached closeout indexed the rollout, so the
  // self-cost is the engine's view of the Codex turn.
  const summaries = fs.readFileSync(path.join(telemetry, 'prompt-summaries.jsonl'), 'utf8').trim().split('\n')
    .map((line) => JSON.parse(line));
  assert.equal(summaries.filter((row) => row.id === receiptId).length, 1);
  assert.deepEqual([summaries.at(-1).selfCost.client, summaries.at(-1).selfCost.estimator], ['codex', 'context/1']);
  assert.ok(fs.readFileSync(path.join(telemetry, 'last-prompt.txt'), 'utf8').trim().split('\n').length <= 5);
  assert.doesNotMatch(fs.readFileSync(path.join(telemetry, 'prompt-summaries.jsonl'), 'utf8'), /PRIVATE_|private-account/);
  write(agent, [scoped, ...first, ...subsequent, completed]);
  await invoke('UserPromptSubmit', 'turn-2');
  const after = fs.readdirSync(revisions);
  const newFiles = after.filter((file) => !priorFiles.includes(file));
  assert.equal(newFiles.length, 1);
  const [file] = newFiles;
  const text = fs.readFileSync(path.join(revisions, file), 'utf8');
  assert.doesNotMatch(text, /PRIVATE_|private-account|123456789abc|wrong-checkout|wrong-account|unrelated-turn|platform-approval/);
  assert.equal(fs.statSync(path.join(revisions, file)).mode & 0o777, 0o600);
  const { trace, usage: measured } = JSON.parse(text);
  const agents = trace.spans.filter(({ kind }) => kind === 'agent').sort((a, b) => a.attempt - b.attempt);
  assert.deepEqual(agents.map(({ status, attempt, retry_of }) => [status, attempt, retry_of]),
    [['failed', 1, null], ['completed', 2, null]]);
  assert.equal(agents[0].capability.id, 'engineering_quality_reviewer');
  const models = trace.spans.find(({ kind }) => kind === 'model_request').runtime;
  assert.equal(models.reported_model, 'provider-reported');
  assert.equal(models.served_model, null);
  assert.equal(measured.spans[trace.root_span_id].exclusive.total_tokens, 14);
  assert.equal(measured.spans[trace.root_span_id].reason, 'native_delegation_attempt_without_turn_link');
  assert.equal(measured.spans[agents[0].id].inclusive.total_tokens, 14);
  assert.equal(measured.inclusive, null);
  assert.equal(findCapture(telemetry, receiptId).delegates.length, 2);

  const secondRoot = [
    { ...started, payload: { ...started.payload, turn_id: 'turn-2' } },
    { ...terminalRow, payload: { ...terminalRow.payload, turn_id: 'turn-2' } },
  ];
  write(parent, [...rootRows, ...secondRoot]);
  await invoke('Stop', 'turn-2');
  const late = 'eeeeeeee-1234-1234-1234-123456789abc';
  write(late, [meta(late, { parent_thread_id: parent, thread_source: 'subagent' }),
    ...child(late, 'late-attempt', 'turn-1', 'turn-1',
      { ...terminalRow, payload: { ...terminalRow.payload, turn_id: 'late-attempt' } })]);
  await invoke('UserPromptSubmit', 'turn-3');
  assert.equal(findCapture(telemetry, receiptId).delegates.length, 3);
  assert.equal(fs.readdirSync(revisions).length, after.length + 1);

  const buffered = 'ffffffff-1234-1234-1234-123456789abc';
  const identity = meta(buffered, { parent_thread_id: parent, thread_source: 'subagent' });
  const [begin, firstCharge, end] = child(buffered, 'buffered', 'turn-1', 'turn-1',
    { ...terminalRow, payload: { ...terminalRow.payload, turn_id: 'buffered' } });
  write(buffered, [identity, begin, end]);
  await invoke('UserPromptSubmit', 'turn-4');
  const withoutCharge = findCapture(telemetry, receiptId).delegates.find((node) => node.requests.length === 0);
  assert.equal(withoutCharge.finished_at, finish);
  assert.equal(withoutCharge.coverage.cutoff, null);
  const beforeBuffer = fs.readdirSync(revisions).length;
  write(buffered, [identity, begin, end, firstCharge]);
  await invoke('UserPromptSubmit', 'turn-5');
  assert.equal(findCapture(telemetry, receiptId).delegates.find((node) => node.id === withoutCharge.id).requests.length, 1);
  assert.equal(fs.readdirSync(revisions).length, beforeBuffer + 1);
  await invoke('UserPromptSubmit', 'turn-5');
  assert.equal(fs.readdirSync(revisions).length, beforeBuffer + 1);
});

test('duplicate responses across scopes quarantine both owners in the agent trace', async () => {
  const parent = '00000000-1234-1234-1234-123456789abc';
  const agent = 'aaaaaaaa-1234-1234-1234-123456789abc';
  const parentResponse = { ...response, payload: { ...response.payload, thread_id: parent } };
  const childRows = [
    { ...started, payload: { ...started.payload, turn_id: 'child', turn_attribution: {
      root_turn_id: 'turn-1', parent_turn_id: 'turn-1',
    } } },
    { ...response, payload: { ...response.payload, turn_id: 'child', thread_id: agent } },
  ];
  const { agentTraceEvidence } = await import('../scripts/factory/codex-agent-trace.mjs');
  const different = { ...usage, input_tokens: 40, total_tokens: 44 };
  for (const counters of [usage, different]) {
    childRows[1].payload.usage = counters;
    childRows[1].payload.turn_token_usage = counters;
    const result = captureTree([started, parentResponse], parent, 'turn-1', 'Stop', () => childRows,
      null, (stream) => stream === parent ? [agent] : []);
    assert.equal(result.own_usage, null);
    assert.equal(result.coverage.ambiguous_requests.length, 1);
    assert.deepEqual(result.delegates[0].requests, []);
    assert.equal(result.delegates[0].own_usage, null);
    assert.equal(result.delegates[0].coverage.ambiguous_requests.length, 1);
    const evidence = agentTraceEvidence(result, new Map());
    assert.equal(evidence.usage.requests, 0);
    assert.equal(evidence.usage.spans[result.id].exclusive, null);
    assert.equal(evidence.usage.spans[result.delegates[0].id].exclusive, null);
  }
});

test('contradictory explicit root and owner identities cannot establish a native request charge', () => {
  const shared = { ...response.payload, session_id: session, root_turn_id: 'turn-1' };
  for (const bad of [{ root_turn_id: 'foreign-root' }, { session_id: 'foreign-session' }]) {
    const mismatched = { ...response, payload: { ...shared, ...bad } };
    const value = snapshot([started, mismatched], session, 'turn-1');
    assert.equal(value.requests.length, 0);
    assert.equal(value.own_usage, null);
    assert.equal(value.coverage.responses, 'partial');
    assert.match(value.coverage.gaps.join(' '), /Conflicting native request root or owner/);
  }
});

test('only captured lifecycle events are registered, through the portable launcher, and others stay idle', async (t) => {
  const root = store(t);
  const options = JSON.parse(fs.readFileSync(new URL('../.codex/hooks.json', import.meta.url), 'utf8'));
  const captured = new Set(['UserPromptSubmit', 'Stop', 'Interrupt', 'SubagentStop']);
  assert.deepEqual(Object.keys(options.hooks).sort(), [...captured].sort());
  for (const groups of Object.values(options.hooks)) {
    for (const { command } of groups.flatMap(group => group.hooks)) {
      assert.match(command, /scripts\/factory\/run-node\.sh" scripts\/factory\/capture-prompt\.mjs \|\| true$/);
      assert.doesNotMatch(command, /\/Users\/|\.nvm\//);
    }
  }
  // Attribution comes from native rollouts at Stop; these events carry nothing the collector reads.
  const otherEvents = ['SessionStart', 'SessionEnd', 'PreModelRequest', 'PostModelRequest', 'PreToolUse', 'PostToolUse',
    'SubagentStart', 'PermissionRequest', 'PreCompact', 'PostCompact'];
  for (const hook_event_name of otherEvents) {
    await new Promise((resolve, reject) => {
      const collector = spawn(process.execPath, [new URL('../scripts/factory/capture-prompt.mjs', import.meta.url).pathname], {
        env: { ...process.env, FACTORY_TELEMETRY_ROOT: root },
      });
      let output = '';
      collector.stdout.on('data', (data) => { output += data; });
      collector.stderr.on('data', (data) => { output += data; });
      collector.on('error', reject);
      collector.on('exit', (status) => {
        if (status === 0 && output === '') resolve();
        else reject(Error(`Unexpected collector result for ${hook_event_name}: ${status} ${output}`));
      });
      collector.stdin.end(JSON.stringify({ hook_event_name, session_id: '00000000-1234-1234-1234-123456789abc',
        turn_id: 'turn-1', cwd: process.cwd() }));
    });
  }
  assert.deepEqual(fs.readdirSync(root), []);
});
