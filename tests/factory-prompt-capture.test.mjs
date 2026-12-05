import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { captureTree, collect, rolloutRows, snapshot } from '../scripts/factory/capture-prompt.mjs';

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

test('distinct turns can initialise one store concurrently without partial files', async (t) => {
  const root = store(t);
  const collector = new URL('../scripts/factory/capture-prompt.mjs', import.meta.url).href;
  const run = (turn) => new Promise((resolve, reject) => {
    const begin = { ...started, payload: { ...started.payload, turn_id: turn } };
    const source = `import {collect} from ${JSON.stringify(collector)};
      const result = collect(${JSON.stringify({ ...event, turn_id: turn })}, ${JSON.stringify([begin])}, process.argv[1]);
      console.log(result);`;
    const child = spawn(process.execPath, ['--input-type=module', '-e', source, root]);
    let file = '';
    child.stdout.on('data', (chunk) => { file += chunk; });
    child.on('error', reject);
    child.on('close', (status) => status === 0 ? resolve(file.trim()) : reject(Error('Collector process failed')));
  });
  const files = await Promise.all([run('turn-1'), run('turn-2')]);
  assert.notEqual(files[0], files[1]);
  for (const file of files) assert.equal(JSON.parse(fs.readFileSync(file)).outcome, 'stop_observed');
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
