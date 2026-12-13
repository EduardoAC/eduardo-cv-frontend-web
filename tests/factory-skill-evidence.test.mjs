import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { codexSkillObservations, skillEvidence } from '../scripts/factory/codex-skill-evidence.mjs';
import { agentTraceEvidence, codexAttempt } from '../scripts/factory/codex-agent-trace.mjs';
import { collect, snapshot } from '../scripts/factory/capture-prompt.mjs';
import { committedSkill, contentDigest, skillGit, skillMarker } from '../scripts/factory/load-skill.mjs';

const start = '2026-12-13T14:00:00.000Z';
const finish = '2026-12-13T14:00:03.000Z';
const seen = '2026-12-13T14:00:02.000Z';
const turn = 'turn';
const root = 'root';
const agent = 'agent';
const revision = skillGit(process.cwd(), ['rev-parse', 'HEAD']).trim();
const request = (id) => contentDigest(JSON.stringify(['response', id]));
const refs = ['a', 'b', 'c', 'd'].map((char) => char.repeat(8) + '-1111-1111-1111-111111111111');
const usage = { input_tokens: 10, cached_input_tokens: 2, cache_write_input_tokens: 0,
  output_tokens: 4, reasoning_output_tokens: 1, total_tokens: 14 };

function load(index, { mode = 'activate', skill = 'software-factory', parent = null, thread = root, time = start } = {}) {
  const flag = parent ? ' ' + parent : '';
  let body;
  try { body = committedSkill(process.cwd(), revision, skill); } catch { body = '# Untracked test marker\n'; }
  return { type: 'event_msg', timestamp: time, payload: { type: 'item_completed', thread_id: thread,
    turn_id: turn, completed_at_ms: Date.parse(time), item: { type: 'CommandExecution', id: 'native-tool-' + index,
      command: ['/bin/zsh', '-lc', 'node scripts/factory/load-skill.mjs ' + mode + ' ' + skill + flag],
      cwd: pathToFileURL(process.cwd()).href, status: 'completed', exit_code: 0, aggregated_output: skillMarker
        + JSON.stringify({ mode, skill, revision, version: contentDigest(body), invocation: refs[index], parent }) + '\n' + body } } };
}

function charge(id, thread = root, timestamp = seen) {
  return { type: 'token_usage_record', timestamp, payload: { thread_id: thread, session_id: root, turn_id: turn,
    response_id: id, usage, turn_token_usage: usage } };
}

function project(rootRows, agentRows = []) {
  return skillEvidence({ usage_events: [
    { owner_span_id: root, identity: { value: request('response') }, observed_at: seen },
    { owner_span_id: agent, identity: { value: request('child-response') }, observed_at: seen },
  ] }, new Map([
    [root, { skills: codexSkillObservations(rootRows, root, turn) }],
    [agent, { skills: codexSkillObservations(agentRows, agent, turn) }],
  ]));
}

test('records nested and repeated root skills plus agent loads, with shared requests and unknown attribution', () => {
  const first = load(0);
  const nested = load(1, { skill: 'frontend-architecture', parent: refs[0] });
  const agentLoad = load(3, { thread: agent, mode: 'load', parent: refs[0] });
  const report = project([first, first, nested, charge('response'), load(2), charge('response')],
    [agentLoad, charge('response', agent), charge('child-response', agent)]);
  assert.equal(report.invocations.length, 4);
  const [a, b, repeat, child] = report.invocations;
  assert.equal(a.version, repeat.version);
  assert.notEqual(a.id, repeat.id);
  assert.equal(b.parent_invocation_id, a.id);
  assert.equal(child.event, 'loaded');
  assert.equal(child.parent_invocation_id, null);
  assert.equal(child.parent_reason, 'parent_activation_unverified');
  assert.equal(report.request_associations.length, 2);
  assert.deepEqual(report.request_associations[0], { request_id: request('response'), invocation_ids: [a.id, b.id],
    evidence: 'next_observed_request_in_same_attempt', allocation: 'shared_unattributed' });
  assert.deepEqual(report.request_associations[1].invocation_ids, [child.id]);
  assert(report.invocations.every(({ exclusive_tokens, context_tokens }) => exclusive_tokens === null && context_tokens === null));
  assert.doesNotMatch(JSON.stringify(report), /Trace entry points|native-tool-/);
});

test('rejects tampered and truncated tool results, unrecognised commands, failures and conflicting marker replays', () => {
  const invalid = [
    (item) => { item.aggregated_output += 'unrecorded text'; },
    (item) => { item.aggregated_output = item.aggregated_output.slice(0, -5); },
    (item) => { item.command[2] += ' && echo forged'; },
    (item) => { item.exit_code = 1; },
    (item) => { item.cwd = os.tmpdir(); },
    (item) => { item.cwd = path.join(process.cwd(), 'scripts'); },
    (item) => { item.cwd = pathToFileURL(path.join(process.cwd(), 'scripts')).href; },
  ];
  for (const mutate of invalid) {
    const row = load(0);
    mutate(row.payload.item);
    assert.equal(project([row, charge('response')]).invocations.length, 0);
  }
  assert.equal(project([load(0, { skill: 'untracked-test-skill' })]).invocations.length, 0);
  const tree = skillGit(process.cwd(), ['rev-parse', 'HEAD^{tree}']).trim();
  const wrongRevision = load(0);
  wrongRevision.payload.item.aggregated_output = wrongRevision.payload.item.aggregated_output.replace(revision, tree);
  assert.equal(project([wrongRevision]).invocations.length, 0);
  const first = load(0);
  const copy = structuredClone(first);
  copy.payload.item.id = 'unrelated-native-item';
  assert.equal(project([first, copy, charge('response')]).invocations.length, 0);
});

test('attaches skill evidence to a native trace without changing usage arithmetic or inventing request links', () => {
  const begin = { type: 'event_msg', timestamp: start, payload: { type: 'task_started', turn_id: turn } };
  const end = { type: 'event_msg', timestamp: finish, payload: { type: 'task_complete', turn_id: turn } };
  const response = charge('response');
  const rows = [begin, load(0), response, load(1, { time: finish }), end];
  const receipt = snapshot(rows, root, turn);
  const plain = agentTraceEvidence(receipt, new Map());
  const observed = agentTraceEvidence(receipt, new Map([[receipt.id, codexAttempt(rows, root, turn)]]));
  assert.deepEqual(observed.usage, plain.usage);
  assert.deepEqual(observed.trace, plain.trace);
  assert.equal(observed.usage.inclusive.total_tokens, 14);
  assert.equal(observed.skill_evidence.invocations.length, 2);
  assert.equal(observed.skill_evidence.request_associations.length, 1);
  assert.deepEqual(observed.skill_evidence.request_associations[0].invocation_ids, [observed.skill_evidence.invocations[0].id]);
  assert.equal(observed.skill_evidence.coverage.complete, false);
});

test('loader emits the exact current project skill and its version', () => {
  const output = execFileSync(process.execPath, ['scripts/factory/load-skill.mjs', 'load', 'software-factory'], { encoding: 'utf8' });
  const newline = output.indexOf('\n');
  assert(output.startsWith(skillMarker));
  const marker = JSON.parse(output.slice(skillMarker.length, newline));
  assert.equal(marker.version, contentDigest(output.slice(newline + 1)));
  assert.equal(marker.skill, 'software-factory');
  assert.equal(marker.mode, 'load');
  assert.equal(marker.revision, revision);
});

test('ordinary collector writes one private skill trace revision on exact replay', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-skill-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const begin = { type: 'event_msg', timestamp: start, payload: { type: 'task_started', turn_id: turn } };
  const end = { type: 'event_msg', timestamp: finish, payload: { type: 'task_complete', turn_id: turn } };
  const rows = [begin, load(0), charge('response'), end];
  const event = { hook_event_name: 'Stop', session_id: root, turn_id: turn };
  const receipt = snapshot(rows, root, turn);
  collect(event, rows, directory);
  collect(event, rows, directory);
  const tracePath = path.join(directory, 'agent-traces', receipt.id);
  const revisions = fs.readdirSync(tracePath);
  assert.equal(revisions.length, 1);
  const serialized = fs.readFileSync(path.join(tracePath, revisions[0]), 'utf8');
  const detail = JSON.parse(serialized);
  assert.equal(detail.skill_evidence.invocations[0].source_revision, revision);
  assert.equal(detail.usage.inclusive.total_tokens, receipt.own_usage.total_tokens);
  assert.doesNotMatch(serialized, /Trace entry points|scripts\/factory\/load-skill|native-tool-/);
});
