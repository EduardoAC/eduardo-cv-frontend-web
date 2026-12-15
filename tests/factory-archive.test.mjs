import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { projectArchive, receiptPhaseWindows, validateArchive } from '../scripts/factory/archive-projection.mjs';

const start = Date.parse('2026-12-01T00:00:00.000Z');
const end = start + 10_000;
const repository = 'https://github.com/EduardoAC/eduardo-cv-frontend-web.git';
const usage = { input_tokens: 100, cached_input_tokens: 50, cache_write_input_tokens: 0,
  output_tokens: 20, reasoning_output_tokens: 1, total_tokens: 120 };
const root = { id: 'private-primary', created: start, origin: repository, factory: 1 };
const child = { ...root, id: 'private-child', delegate: 1, role: 'engineering_quality_reviewer' };
const turn = { id: 'private-turn', start, finish: end, status: 'completed', user: 1, elapsed: end - start };

const request = (thread, id, overrides = {}) => ({
  timestamp: new Date(end - 2_000).toISOString(), type: 'token_usage_record',
  payload: { response_id: id, thread_id: thread, session_id: thread, turn_id: turn.id,
    usage, turn_token_usage: usage, model: 'gpt-6-luna', ...overrides },
});

function project(overrides = {}) {
  return projectArchive({
    through: '2026-12-01', threads: [root, child], readTurns: () => [turn], readTools: () => [],
    readRows: ({ id }) => [request(id, id + '-request')], verifySkills: () => [], ...overrides,
  });
}

test('archive reconciles losses and keeps primary and delegate numbers disjoint', () => {
  const archive = project({
    readRows: ({ id }) => id === root.id ? [request(id, 'request'), request(id, 'request')] : null,
    readTools: ({ id }) => id === root.id ? [{ turn: turn.id, type: 'commandExecution', start, finish: end,
      status: 'completed', exitCode: 4, arguments: 'PRIVATE CONTENT' }] : [],
  });
  assert.equal(archive.prompts, 1);
  assert.equal(archive.workflows, 1);
  assert.equal(archive.factoryThreads, 2);
  assert.equal(archive.duplicates, 1);
  assert.deepEqual(archive.days.map(({ lane, count, measured, tokens }) => [lane, count, measured, tokens]),
    [['delegate', 1, 0, 0], ['root', 1, 1, 120]]);
  assert.equal(archive.tools[0].failed, 1);
  assert.equal(archive.tools[0].tokens, 0);
  assert.ok(archive.capabilities.some((row) => row.capability === 'agents/engineering-quality-reviewer'));
  assert.doesNotMatch(JSON.stringify(archive), /private-|PRIVATE CONTENT|github\.com/);
});

test('conflicting response identity quarantines all affected turns', () => {
  const archive = project({ readRows: ({ id }) => [request(id, 'shared')] });
  assert.equal(archive.quarantined, 2);
  assert.equal(archive.duplicates, 1);
  assert.deepEqual(archive.models, []);
  assert.ok(archive.days.every(({ measured }) => measured === 0));
});

test('ignores nonmatching repositories, unfinished attempts, and later terminal data', () => {
  const future = Date.parse('2026-12-02T00:00:00.000Z');
  const archive = project({
    threads: [root, { ...child, origin: repository + '.invalid' }],
    readTurns: () => [{ ...turn, status: 'inProgress' }, { ...turn, id: 'future', finish: future }],
  });
  assert.equal(archive.threads, 1);
  assert.equal(archive.first, null);
  assert.deepEqual(archive.days, []);
  assert.equal(archive.workflows, 0);
});

test('partials stay unavailable and request model labels must be allowlisted', () => {
  const archive = project({
    readRows: ({ id }) => [request(id, id, id === root.id
      ? { model: 'private provider label' }
      : { turn_token_usage: { ...usage, total_tokens: 121 } })],
  });
  assert.equal(archive.models[0].model, 'Unattributed');
  assert.equal(archive.days.find(({ lane }) => lane === 'delegate').measured, 0);
  assert.throws(() => validateArchive({ ...archive, private: 'private content' }), /header/);
  assert.throws(() => validateArchive({ ...archive, models: [{ ...archive.models[0], tokens: 1 }] }), /reconcile/);
  assert.throws(() => validateArchive({ ...archive, models: [{ ...archive.models[0], model: 'private label' }] }), /row/);
});

test('one verified skill invocation is counted once and never assigns any request usage', () => {
  const invocation = { skill: 'web-quality', invocation: 'private-marker', observed: new Date(start + 1_000).toISOString() };
  const archive = project({ verifySkills: () => [{ invocation }, { invocation }] });
  const skill = archive.capabilities.find(({ capability }) => capability === 'skills/web-quality');
  assert.equal(skill.count, 1);
  assert.equal(skill.measured, 0);
  assert.ok(archive.days.every(({ measured }) => measured === 1));
});

test('terminal canonical evidence repairs missing rollouts only after identity and finish match', () => {
  const digest = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex');
  const id = digest(root.id, turn.id);
  const execution = {
    id, project: 'eduardo-cv-frontend-web', parent_id: null, delegates: [],
    outcome: 'completed', finished_at: new Date(end).toISOString(),
    coverage: { responses: 'reconciled' }, own_usage: usage,
    requests: [{ id: digest('response', 'private-request'), parent_id: id, usage }],
  };
  const archive = project({ readRows: () => null, canonical: new Map([[id, execution]]) });
  assert.equal(archive.canonicalRecovered, 1);
  assert.equal(archive.models[0].tokens, 120);
  const partial = project({ readRows: () => null, canonical: new Map([[id, { ...execution, outcome: 'stop_observed' }]]) });
  assert.equal(partial.canonicalRecovered, 0);
});

test('development phase totals and workflow allocations cannot exceed their primary scope', () => {
  const archive = project();
  const rootPhase = archive.development.find((row) => row.lane === 'root');
  assert.throws(() => validateArchive({ ...archive, development: [...archive.development, { ...rootPhase, phase: 'Discovery' }] }),
    /overlapping Factory development scope/);
  assert.throws(() => validateArchive({ ...archive, workflowRows: [{ ...archive.workflowRows[0], tokens: 121 }] }),
    /overlaps primary execution totals/);
});

test('recognises direct registered scripts without publishing their arguments or adding another tool item', () => {
  const archive = project({ readTools: ({ id }) => id === root.id ? [
    { turn: turn.id, type: 'commandExecution', start, finish: end, status: 'completed',
      command: "/bin/zsh -lc 'node scripts/factory/verify-capture.mjs PRIVATE'" },
    { turn: turn.id, type: 'commandExecution', start, finish: end, status: 'completed',
      command: "rg 'node scripts/factory/verify-capture.mjs' PRIVATE" },
  ] : [] });
  assert.equal(archive.tools[0].count, 2);
  assert.equal(archive.capabilities.find((row) => row.capability === 'tools/verifier').count, 1);
  assert.doesNotMatch(JSON.stringify(archive), /PRIVATE/);
});

test('matched closed request boundaries supply a phase without another charge', () => {
  const hash = (value) => createHash('sha256').update(value).digest('hex');
  const scope = hash(root.id);
  const after = new Date(start).toISOString();
  const through = new Date(end).toISOString();
  const phaseWindows = receiptPhaseWindows([{ bundle: { runs: [{
    phase: 'Merged-main verification and seed acceptance', coverage: 'complete_core', included_in_aggregate: false,
    counter_scope_id: scope, started_at: after, ended_at: through,
  }] }, windows: [{ scope, after, through, responses: [hash(root.id + '-request')] }] }]);
  const archive = project({ phaseWindows });
  assert.equal(archive.development.find(({ lane }) => lane === 'root').phase, 'Testing');
  assert.equal(archive.days.find(({ lane }) => lane === 'root').tokens, 120);
});

test('a verifier cannot accelerate a future invocation into historical replay', () => {
  const until = new Date(end + 1_000).toISOString();
  const invocation = { skill: 'web-quality', invocation: 'future-marker', observed: until };
  const archive = project({ until, verifySkills: () => [{ invocation }] });
  assert.ok(!archive.capabilities.some(({ capability }) => capability === 'skills/web-quality'));
});

test('whole-second cutoffs avoid ambiguous rounded index terminal timestamps', () => {
  assert.throws(() => project({ until: new Date(end + 100).toISOString() }), /whole-second UTC/);
  const archive = project({ until: new Date(end).toISOString() });
  assert.deepEqual(archive.days, []);
});
