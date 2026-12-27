import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { claudePromptId, claudeRecords, indexClaudeSession } from '../scripts/factory/claude-capture.mjs';
import { handle } from '../scripts/factory/capture-claude.mjs';
import { getPrompt, openLedger, pageInvocations, promptDocument, sweepStopObserved } from '../scripts/factory/evolution-ledger.mjs';
import { initializeLedgerV1, migrations } from '../scripts/factory/ledger-migrations.mjs';
import { reconcileTrace } from '../scripts/factory/trace-accounting.mjs';
import { dominantModel, NO_RATE_EVIDENCE, withRemainder } from '../scripts/factory/model-usage.mjs';
import { codexModelUsage } from '../scripts/factory/factory-manifest.mjs';
import { estimateRequest, registerRateCard, registerTrackedCards, loadRateCards } from '../scripts/factory/pricing.mjs';
import { modelCohorts } from '../scripts/factory/analytics-projection.mjs';
import { belongsToProvider, isRegistered, providerModels } from '../scripts/factory/model-registry.mjs';
import { captureHealth, claudeFolded, claudeProjectDirs } from '../scripts/factory/capture-health.mjs';

const project = fs.realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const counters = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'uncached_input_tokens',
  'output_tokens', 'total_tokens'];
const OPUS = 'claude-opus-5-5';
const HAIKU = 'claude-haiku-5-5';
const SONNET = 'claude-sonnet-5-5';

// One synthetic session with every acceptance shape:
// p1: Opus, with an inline Haiku helper response, streamed duplicate lines with growing usage, a skill and
//     a background Sonnet subagent that keeps running into p2.
// p2: single model (Opus), completed.
// p3: interrupted turn.
// p4: final prompt whose last line is only partly written.
function session(t) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'factory-claude-models-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const claudeHome = path.join(root, 'claude');
  const store = path.join(root, 'store');
  const id = '22222222-3333-4444-5555-666666666666';
  const directory = path.join(claudeHome, 'projects', '-synthetic');
  fs.mkdirSync(path.join(directory, id, 'subagents'), { recursive: true });
  const base = { sessionId: id, cwd: project };
  const usage = (input, output, read = 0, write = 0) => ({ input_tokens: input, cache_read_input_tokens: read,
    cache_creation_input_tokens: write, output_tokens: output, service_tier: 'standard' });
  const user = (uuid, parent, prompt, at, content) => ({ ...base, type: 'user', uuid, parentUuid: parent, promptId: prompt,
    timestamp: at, message: { role: 'user', content } });
  const assistant = (uuid, parent, at, message, extra = {}) => ({ ...base, type: 'assistant', uuid, parentUuid: parent,
    timestamp: at, requestedModel: OPUS, effort: 'high', message: { content: [], ...message }, ...extra });
  const lines = [
    user('u1', null, 'p1', '2026-12-19T10:00:00.000Z', 'PRIVATE ONE'),
    // Streamed: the same message ID on three lines, the counters growing until the final line.
    assistant('a1', 'u1', '2026-12-19T10:00:01.000Z', { id: 'm1', model: OPUS, usage: usage(10, 5, 1_000, 200) }),
    assistant('a1b', 'a1', '2026-12-19T10:00:02.000Z', { id: 'm1', model: OPUS, usage: usage(10, 40, 1_000, 200) }),
    assistant('a1c', 'a1b', '2026-12-19T10:00:03.000Z', { id: 'm1', model: OPUS, usage: usage(10, 60, 1_000, 200),
      stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't-skill', name: 'Skill', input: { skill: 'software-factory' } },
        { type: 'tool_use', id: 't-agent', name: 'Agent', input: { subagent_type: 'Explore' } }] }),
    user('r1', 'a1c', 'p1', '2026-12-19T10:00:04.000Z', [{ type: 'tool_result', tool_use_id: 't-skill' }]),
    // A Haiku helper response inside the same prompt.
    assistant('h1', 'r1', '2026-12-19T10:00:05.000Z', { id: 'm2', model: HAIKU, usage: usage(300, 20) }, { requestedModel: HAIKU }),
    assistant('a2', 'h1', '2026-12-19T10:00:06.000Z', { id: 'm3', model: OPUS, usage: usage(20, 30, 1_200, 0), stop_reason: 'end_turn' }),
    user('u2', 'a2', 'p2', '2026-12-19T10:01:00.000Z', 'PRIVATE TWO'),
    assistant('b1', 'u2', '2026-12-19T10:01:02.000Z', { id: 'm4', model: OPUS, usage: usage(7, 9, 1_500, 0), stop_reason: 'end_turn' }),
    user('u3', 'b1', 'p3', '2026-12-19T10:02:00.000Z', 'PRIVATE THREE'),
    assistant('c1', 'u3', '2026-12-19T10:02:01.000Z', { id: 'm5', model: OPUS, usage: usage(4, 2, 1_500, 0) }),
    { ...user('c2', 'c1', 'p3', '2026-12-19T10:02:02.000Z', [{ type: 'text', text: '[Request interrupted by user]' }]), interruptedByCancel: true },
    user('u4', 'c2', 'p4', '2026-12-19T10:03:00.000Z', 'PRIVATE FOUR'),
    assistant('d1', 'u4', '2026-12-19T10:03:01.000Z', { id: 'm6', model: OPUS, usage: usage(3, 3, 1_600, 0) }),
  ];
  const transcriptPath = path.join(directory, id + '.jsonl');
  // The last line stops mid-object, as when the hook reads a transcript that is still being written.
  fs.writeFileSync(transcriptPath, lines.map(line => JSON.stringify(line)).join('\n') + '\n'
    + JSON.stringify(assistant('d2', 'd1', '2026-12-19T10:03:02.000Z', { id: 'm7', model: OPUS, usage: usage(1, 1) })).slice(0, 80));
  const sub = { ...base, isSidechain: true, agentId: 'bg1' };
  fs.writeFileSync(path.join(directory, id, 'subagents', 'agent-bg1.jsonl'), [
    { ...sub, type: 'user', uuid: 's0', parentUuid: null, promptId: 'p1', timestamp: '2026-12-19T10:00:04.000Z',
      message: { role: 'user', content: [{ type: 'text', text: 'brief' }] } },
    { ...sub, type: 'assistant', uuid: 's1', parentUuid: 's0', timestamp: '2026-12-19T10:00:30.000Z', requestedModel: SONNET,
      message: { id: 'ms1', model: SONNET, usage: usage(50, 10), stop_reason: 'tool_use', content: [] } },
    { ...sub, type: 'user', uuid: 's2', parentUuid: 's1', promptId: 'p2', timestamp: '2026-12-19T10:01:10.000Z',
      message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x' }] } },
    // The background agent keeps running after the next owner prompt, still on Sonnet, with one Haiku call.
    { ...sub, type: 'assistant', uuid: 's3', parentUuid: 's2', timestamp: '2026-12-19T10:01:20.000Z', requestedModel: SONNET,
      message: { id: 'ms2', model: SONNET, usage: usage(60, 12), stop_reason: 'tool_use', content: [] } },
    { ...sub, type: 'assistant', uuid: 's4', parentUuid: 's3', timestamp: '2026-12-19T10:01:25.000Z', requestedModel: HAIKU,
      message: { id: 'ms3', model: HAIKU, usage: usage(5, 1), stop_reason: 'end_turn', content: [] } },
  ].map(line => JSON.stringify(line)).join('\n') + '\n');
  fs.writeFileSync(path.join(directory, id, 'subagents', 'agent-bg1.meta.json'),
    JSON.stringify({ agentType: 'Explore', toolUseId: 't-agent', finished: true }));
  return { root, claudeHome, store, id, transcriptPath, directory };
}

function assertExact(total, modelUsage) {
  for (const name of counters) {
    assert.equal(Object.values(modelUsage).reduce((sum, entry) => sum + entry.usage[name], 0), total[name], name);
  }
}

test('C01: mixed-model prompts split per model and sum exactly; single-model fields stay null', (t) => {
  const s = session(t);
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath, now: Date.parse('2026-12-19T10:05:00Z') });
  const db = openLedger(path.join(s.store, 'evolution'), true);
  try {
    const p1 = getPrompt(db, claudePromptId(s.id, 'p1'));
    assert.equal(p1.servedModel, null, 'two models served the prompt');
    assert.equal(p1.reportedModel, null);
    assert.equal(p1.requests, 3, 'three streamed lines are one request');
    assert.deepEqual(Object.keys(p1.modelUsage), [HAIKU, OPUS]);
    assert.equal(p1.modelUsage[OPUS].requests, 2);
    assert.equal(p1.modelUsage[HAIKU].requests, 1);
    assert.equal(p1.modelUsage[OPUS].usage.output_tokens, 90, 'the final streamed line (60) is kept, not the first (5)');
    assertExact(p1.usage, p1.modelUsage);
    assert.equal(p1.modelUsage[OPUS].estimatedCost, null);
    assert.equal(p1.modelUsage[OPUS].costReason, NO_RATE_EVIDENCE);
    assert.equal(p1.estimatedCost, null);
    assert.equal(dominantModel(p1.modelUsage), OPUS);

    const p2 = getPrompt(db, claudePromptId(s.id, 'p2'));
    assert.equal(p2.servedModel, OPUS, 'one model sets the single-model fields');
    assert.deepEqual(Object.keys(p2.modelUsage), [OPUS]);
    assertExact(p2.usage, p2.modelUsage);

    const agent = pageInvocations(db, p1.id, 0).invocations.find(row => row.kind === 'agent');
    assert.equal(agent.model, null, 'the background agent used Sonnet and Haiku');
    assert.deepEqual(agent.models.sort(), [HAIKU, SONNET]);
    assert.deepEqual(Object.keys(agent.modelUsage), [HAIKU, SONNET]);
    assert.equal(agent.modelUsage[SONNET].requests, 2, 'its requests after the next prompt stay with it');
    assertExact(agent.exclusiveUsage, agent.modelUsage);
    assert.equal(pageInvocations(db, p2.id, 0).invocations.length, 0);

    const p3 = getPrompt(db, claudePromptId(s.id, 'p3'));
    assert.equal(p3.outcome, 'interrupted');
    const p4 = getPrompt(db, claudePromptId(s.id, 'p4'));
    assert.equal(p4.outcome, 'stop_observed');
    assert.equal(p4.requests, 1, 'the partly written last line is not read');
  } finally { db.close(); }
});

test('C02: agent traces carry served_model per request and one usage event per message ID', (t) => {
  const s = session(t);
  const result = indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  assert.equal(result.traces, 4);
  const id = claudePromptId(s.id, 'p1');
  const files = fs.readdirSync(path.join(s.store, 'agent-traces', id));
  assert.equal(files.length, 1);
  const evidence = JSON.parse(fs.readFileSync(path.join(s.store, 'agent-traces', id, files[0]), 'utf8'));
  const { trace } = evidence;
  const requests = trace.spans.filter(span => span.kind === 'model_request');
  assert.equal(requests.length, 6, '3 prompt requests and 3 subagent requests');
  assert.equal(trace.usage_events.length, 6);
  assert.deepEqual(requests.map(span => span.runtime.served_model).sort(), [HAIKU, HAIKU, OPUS, OPUS, SONNET, SONNET]);
  assert.ok(requests.every(span => span.runtime.provider === 'anthropic' && span.runtime.reported_model === span.runtime.served_model));
  assert.equal(requests.find(span => span.runtime.served_model === HAIKU && span.parent_id === id).runtime.configured_model, HAIKU);
  const event = trace.usage_events[0];
  assert.equal(event.counter_semantics, 'anthropic.messages.v1');
  assert.equal(event.method, 'native_measured');
  assert.deepEqual(Object.keys(event.raw_counters), ['input_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens', 'output_tokens']);
  assert.deepEqual(event.raw_counters, { input_tokens: 10, cache_read_input_tokens: 1_000, cache_creation_input_tokens: 200, output_tokens: 60 });
  assert.equal(event.usage.input_tokens, 1_210, 'canonical input adds cache reads and writes');
  assert.deepEqual(trace.spans.filter(span => span.kind === 'skill').map(span => span.capability.id), ['software-factory']);
  // The stored accounting is what reconcileTrace returns, and prompt exclusive usage equals the ledger total.
  assert.deepEqual(evidence.usage, reconcileTrace(trace));
  const db = openLedger(path.join(s.store, 'evolution'), true);
  try {
    const prompt = getPrompt(db, id);
    const exclusive = evidence.usage.spans[id].exclusive;
    for (const name of ['input_tokens', 'cached_input_tokens', 'output_tokens', 'total_tokens']) assert.equal(exclusive[name], prompt.usage[name]);
    assert.equal(exclusive.reasoning_output_tokens, null, 'unreported thinking stays unknown');
  } finally { db.close(); }
  const serialized = fs.readdirSync(path.join(s.store, 'agent-traces'), { recursive: true })
    .filter(name => name.endsWith('.json')).map(name => fs.readFileSync(path.join(s.store, 'agent-traces', name), 'utf8')).join('');
  assert.doesNotMatch(serialized, /PRIVATE|brief|software-factory\/|tool_result/);
  assert.doesNotMatch(serialized, new RegExp(s.id), 'the native session ID never leaves the adapter');
  assert.doesNotMatch(serialized, /"m1"|"ms1"/, 'native message IDs are digested');
});

test('C03: replaying the transcript changes nothing and keeps the first provenance', (t) => {
  const s = session(t);
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath, capture: 'backfill' });
  const snapshot = () => {
    const db = openLedger(path.join(s.store, 'evolution'), true);
    try {
      return { prompts: db.prepare('SELECT id, history, live FROM prompts ORDER BY id').all().map(row => ({ ...row })),
        invocations: db.prepare('SELECT document FROM prompt_invocations ORDER BY prompt, id').all().map(row => row.document),
        traces: fs.readdirSync(path.join(s.store, 'agent-traces'), { recursive: true }).sort() };
    } finally { db.close(); }
  };
  const before = snapshot();
  const again = indexClaudeSession(s.store, { transcriptPath: s.transcriptPath, capture: 'automatic' });
  assert.equal(again.written, 0);
  assert.equal(again.traces, 0);
  assert.deepEqual(snapshot(), before);
  const db = openLedger(path.join(s.store, 'evolution'), true);
  try { assert.equal(getPrompt(db, claudePromptId(s.id, 'p1')).capture, 'backfill'); } finally { db.close(); }
});

test('C04: terminal Claude prompts move to history; stop_observed moves only through the sweep', (t) => {
  const s = session(t);
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath, sweep: false });
  const db = openLedger(path.join(s.store, 'evolution'));
  try {
    const history = (prompt) => JSON.parse(db.prepare('SELECT history FROM prompts WHERE id = ?').get(claudePromptId(s.id, prompt)).history);
    assert.equal(history('p1').outcome, 'completed');
    assert.deepEqual(history('p1').modelUsage, getPrompt(db, claudePromptId(s.id, 'p1')).modelUsage);
    assert.equal(history('p3').outcome, 'interrupted');
    assert.equal(history('p4'), null, 'stop_observed is not finalized at capture');
    assert.equal(sweepStopObserved(db, { now: Date.parse('2026-12-19T10:30:00Z') }), 0, 'not yet aged');
    assert.equal(sweepStopObserved(db, { now: Date.parse('2026-12-20T10:30:00Z') }), 1);
    assert.equal(history('p4').outcome, 'stop_observed', 'the sweep freezes the record without inferring completion');
    assert.equal(getPrompt(db, claudePromptId(s.id, 'p4')).source, 'history');
    assert.equal(sweepStopObserved(db, { now: Date.parse('2026-12-21T10:30:00Z') }), 0, 'idempotent');
  } finally { db.close(); }
});

test('C05: SubagentStop records parent, agent and models; an unknown agent writes no link', async (t) => {
  const s = session(t);
  const options = { store: s.store, project, claudeHome: s.claudeHome };
  const base = { session_id: s.id, transcript_path: s.transcriptPath, cwd: project };
  await handle({ ...base, hook_event_name: 'UserPromptSubmit', prompt_id: 'p1', prompt: 'PRIVATE ONE' }, options);
  const receipt = fs.readFileSync(fs.readdirSync(path.join(s.store, 'claude', 'receipts'))
    .map(name => path.join(s.store, 'claude', 'receipts', name))[0], 'utf8');
  assert.match(receipt, new RegExp(claudePromptId(s.id, 'p1')));
  assert.doesNotMatch(receipt, /PRIVATE ONE/);
  const result = await handle({ ...base, hook_event_name: 'SubagentStop', agent_id: 'bg1' }, options);
  assert.equal(result.link, true);
  const parent = claudePromptId(s.id, 'p1');
  const [file] = fs.readdirSync(path.join(s.store, 'links', parent));
  const link = JSON.parse(fs.readFileSync(path.join(s.store, 'links', parent, file), 'utf8'));
  assert.equal(link.parentPrompt, parent);
  assert.match(link.agent, /^[a-f0-9]{64}$/);
  assert.equal(link.provider, 'anthropic');
  assert.deepEqual(link.models.sort(), [HAIKU, SONNET]);
  const missing = await handle({ ...base, hook_event_name: 'SubagentStop', agent_id: 'not-in-transcript' }, options);
  assert.equal(missing.link, false);
  assert.equal(fs.readdirSync(path.join(s.store, 'links')).length, 1);
});

test('C06: a first submit before the transcript exists is kept; other events log a classified failure', async (t) => {
  const s = session(t);
  const options = { store: s.store, project, claudeHome: s.claudeHome };
  const ghost = { session_id: '99999999-0000-0000-0000-000000000000', cwd: project,
    transcript_path: path.join(s.directory, '99999999-0000-0000-0000-000000000000.jsonl') };
  assert.equal(await handle({ ...ghost, hook_event_name: 'UserPromptSubmit', prompt_id: 'q1', prompt: 'x' }, options), 'UserPromptSubmit');
  await assert.rejects(handle({ ...ghost, hook_event_name: 'Stop' }, options), (error) => error.reason === 'transcript-missing');
});

test('C06b: a Stop whose transcript path went stale finds the relocated transcript by its session id', async (t) => {
  const s = session(t);
  const options = { store: s.store, project, claudeHome: s.claudeHome };
  const stale = path.join(path.dirname(s.directory), 'moved-away', s.id + '.jsonl');
  const result = await handle({ session_id: s.id, cwd: project, transcript_path: stale, hook_event_name: 'Stop', prompt_id: 'p1' }, options);
  assert.ok(result.prompts > 0, 'the session is indexed from its relocated transcript');
  // Two transcripts with the session's name are ambiguous: the loss is still counted.
  const twin = path.join(s.claudeHome, 'projects', 'twin');
  fs.mkdirSync(twin, { recursive: true });
  fs.copyFileSync(s.transcriptPath, path.join(twin, s.id + '.jsonl'));
  await assert.rejects(handle({ session_id: s.id, cwd: project, transcript_path: stale, hook_event_name: 'Stop' }, options),
    (error) => error.reason === 'transcript-missing');
});

test('C07b: capture health reads Claude worktree transcripts, so their folded harness turns are not losses', (t) => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'factory-health-worktrees-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const claudeHome = path.join(root, 'claude');
  const checkout = path.join(root, 'repo');
  const slug = (value) => value.replace(/[^A-Za-z0-9]/g, '-');
  const worktree = path.join(claudeHome, 'projects', slug(path.join(checkout, '.claude', 'worktrees', 'feature-x')));
  for (const dir of [worktree, path.join(claudeHome, 'projects', slug(checkout)), path.join(claudeHome, 'projects', slug(checkout) + '-other')]) {
    fs.mkdirSync(dir, { recursive: true });
  }
  assert.deepEqual(claudeProjectDirs(claudeHome, checkout).map((dir) => path.basename(dir)).sort(),
    [slug(checkout), path.basename(worktree)].sort(), 'a sibling with the same prefix is not this checkout');
  const id = '44444444-5555-6666-7777-888888888888';
  const row = (uuid, parent, promptId, content, extra = {}) => ({ type: 'user', uuid, parentUuid: parent, promptId, sessionId: id,
    timestamp: '2026-01-01T10:00:00.000Z', message: { role: 'user', content }, ...extra });
  fs.writeFileSync(path.join(worktree, id + '.jsonl'), [row('u1', null, 'p1', 'owner', { origin: { kind: 'human' } }),
    row('u2', 'u1', 'p2', '<task-notification>done</task-notification>', { origin: { kind: 'task-notification' } })]
    .map((value) => JSON.stringify(value)).join('\n') + '\n');
  const receiptFile = createHash('sha256').update(id).digest('hex') + '.jsonl';
  assert.deepEqual([...claudeFolded({ claudeHome, project: checkout, receiptFile })], [claudePromptId(id, 'p2')]);
});

test('C07: capture health reports each provider and fails for an unindexed receipt', async (t) => {
  const s = session(t);
  const options = { store: s.store, project, claudeHome: s.claudeHome };
  const base = { session_id: s.id, transcript_path: s.transcriptPath, cwd: project };
  await handle({ ...base, hook_event_name: 'UserPromptSubmit', prompt_id: 'p9', prompt: 'never answered' }, options);
  await handle({ ...base, hook_event_name: 'UserPromptSubmit', prompt_id: 'p10', prompt: 'still running' }, options);
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath, sweep: false });
  const check = () => captureHealth({ store: s.store, codexHome: path.join(s.root, 'none'), claudeHome: s.claudeHome,
    project: '/synthetic', since: Date.parse('2026-12-19T09:00:00Z'), now: Date.now() + 120_000 });
  const report = check();
  assert.equal(report.providers.anthropic.automaticRows, 4);
  assert.equal(report.providers.anthropic.receiptsInFlight, 1, "the session's newest submit may still be running");
  assert.equal(report.providers.anthropic.receiptsWithoutPrompt, 1);
  assert.equal(report.providers.anthropic.newReceiptsWithoutPrompt, 1);
  assert.equal(report.providers.anthropic.agedStopObserved, 1, 'the final prompt is aged and unswept');
  assert.equal(report.providers.codex.automaticRows, 0);
  assert.ok(report.failures.includes('prompt receipts since the watermark without an indexed prompt'));
  assert.ok(report.failures.includes('aged stop_observed roots not yet swept into history'));
  fs.mkdirSync(path.join(s.store, 'links', 'a'.repeat(64)), { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(s.store, 'links', 'a'.repeat(64), 'b'.repeat(64) + '.json'), '{"source":"SubagentStop"}');
  assert.equal(check().providers.codex.emptyLinkPayloads, 1, 'a legacy marker-only link is reported as empty');
});

test('C08: the v3 migration writes the single-model form exactly as new records do', (t) => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'factory-v3-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const directory = path.join(root, 'evolution');
  fs.mkdirSync(directory, { mode: 0o700 });
  const file = path.join(directory, 'evolution.sqlite');
  fs.closeSync(fs.openSync(file, 'wx', 0o600));
  const legacy = new DatabaseSync(file);
  initializeLedgerV1(legacy);
  legacy.exec(migrations[0].sql);
  legacy.prepare('INSERT INTO ledger_migrations VALUES (?, ?, ?)').run(2, migrations[0].checksum, '2026-12-19T00:00:00.000Z');
  legacy.exec('PRAGMA user_version = 2');
  const record = { id: 'c'.repeat(64), workflow: 'd'.repeat(64), started: '2026-12-01T00:00:00.000Z', finished: '2026-12-01T00:01:00.000Z',
    cutoff: '2026-12-01T00:01:00.000Z', outcome: 'completed', provider: 'codex', reportedModel: 'gpt-6-luna', requests: 2,
    usage: { input_tokens: 100, cached_input_tokens: 40, cache_write_input_tokens: 0, output_tokens: 10, reasoning_output_tokens: 2, total_tokens: 110 } };
  const unmeasured = { ...record, id: 'e'.repeat(64), usage: {} };
  // Write v2-shaped documents: what promptDocument produced before modelUsage existed.
  const v2 = (value) => {
    const rest = JSON.parse(JSON.stringify(value));
    delete rest.modelUsage;
    return rest;
  };
  for (const value of [record, unmeasured]) {
    const document = v2(promptDocument(value));
    legacy.prepare('INSERT INTO prompts (id, workflow, started, outcome, history) VALUES (?, ?, ?, ?, ?)')
      .run(document.id, document.workflow, document.started, document.outcome, JSON.stringify(document));
  }
  legacy.close();
  const db = openLedger(directory);
  try {
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, migrations.at(-1).version);
    const migrated = getPrompt(db, record.id);
    const document = { ...migrated };
    delete document.manifest;
    delete document.source;
    assert.equal(JSON.stringify(document), JSON.stringify(promptDocument(record)), 'SQL backfill and JavaScript default agree byte for byte');
    assert.deepEqual(Object.keys(migrated.modelUsage), ['gpt-6-luna']);
    assert.equal(getPrompt(db, unmeasured.id).modelUsage, null);
  } finally { db.close(); }
});

test('C09: Codex per-model usage comes from trace requests with an exact unattributed remainder', () => {
  const span = (id, model) => ({ id, kind: 'model_request', runtime: { provider: 'codex', served_model: null, reported_model: model } });
  const event = (id, input, output) => ({ owner_span_id: 'root', request_span_id: id,
    usage: { input_tokens: input, cached_input_tokens: 0, cache_write_input_tokens: 0, output_tokens: output,
      reasoning_output_tokens: 0, total_tokens: input + output } });
  const evidence = { trace: { spans: [span('r1', 'gpt-6.2-sol'), span('r2', 'gpt-6-luna')],
    usage_events: [event('r1', 100, 10), event('r2', 50, 5)] } };
  const exact = { input_tokens: 150, cached_input_tokens: 0, cache_write_input_tokens: 0, uncached_input_tokens: 150,
    output_tokens: 15, reasoning_output_tokens: 0, total_tokens: 165 };
  const split = codexModelUsage(evidence, 'root', exact, 2);
  assert.deepEqual(Object.keys(split), ['gpt-6-luna', 'gpt-6.2-sol']);
  assertExact(exact, split);
  const larger = { ...exact, input_tokens: 170, uncached_input_tokens: 170, total_tokens: 185 };
  const remainder = codexModelUsage(evidence, 'root', larger, 3);
  assert.equal(remainder.unattributed.usage.input_tokens, 20);
  assert.equal(remainder.unattributed.requests, 1);
  assertExact(larger, remainder);
  const smaller = { ...exact, input_tokens: 10, uncached_input_tokens: 10, total_tokens: 25 };
  assert.deepEqual(Object.keys(withRemainder(smaller, split, 2)), ['unattributed'], 'nothing is attributed when the split exceeds the total');
  assert.equal(codexModelUsage(null, 'root', exact, 2), undefined, 'without a trace the single-model default applies');
});

test('C10: analytics count each prompt once and split its tokens across models', () => {
  const rows = [
    { id: 'a', provider: 'anthropic', usage: { total_tokens: 1_000 }, modelUsage: {
      [HAIKU]: { requests: 1, usage: { total_tokens: 200 } }, [OPUS]: { requests: 2, usage: { total_tokens: 800 } } } },
    { id: 'b', provider: 'anthropic', usage: { total_tokens: 100 }, modelUsage: { [OPUS]: { requests: 1, usage: { total_tokens: 100 } } } },
    { id: 'c', provider: 'codex', usage: { total_tokens: 50 }, reportedModel: 'gpt-6-luna', modelUsage: null },
    { id: 'd', provider: 'codex', usage: { total_tokens: 70 }, reportedModel: OPUS, modelUsage: null },
  ];
  const cohorts = modelCohorts(rows, new Set([OPUS, HAIKU, 'gpt-6-luna']));
  const tokens = (id) => cohorts.get(id).reduce((sum, row) => sum + row.usage.total_tokens, 0);
  const prompts = (id) => cohorts.get(id).filter(row => row.countsPrompt !== false).length;
  assert.equal(prompts('anthropic:' + OPUS), 2);
  assert.equal(tokens('anthropic:' + OPUS), 900);
  assert.equal(prompts('anthropic:' + HAIKU), 0, 'the helper model gets tokens, not the prompt');
  assert.equal(tokens('anthropic:' + HAIKU), 200);
  assert.equal(prompts('codex:gpt-6-luna'), 1);
  assert.equal(prompts('unknown'), 1, 'a Claude label never names a Codex row');
  const all = [...cohorts.values()].flat();
  assert.equal(all.reduce((sum, row) => sum + row.usage.total_tokens, 0), 1_220, 'no double counting');
  assert.equal(all.filter(row => row.countsPrompt !== false).length, rows.length);
  assert.equal(modelCohorts(rows, new Set(['gpt-6-luna'])).has('anthropic:' + OPUS), false, 'unapproved Claude labels stay unavailable');
});

test('C11: the registry is provider scoped and Anthropic cost needs an approved card with write rates', (t) => {
  assert.ok(isRegistered('anthropic', OPUS) && !isRegistered('codex', OPUS));
  assert.ok(providerModels('codex').has('gpt-6.2-sol') && !providerModels('codex').has(OPUS));
  assert.ok(belongsToProvider('codex', 'example-a') && !belongsToProvider('codex', HAIKU));
  const store = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-pricing-'));
  t.after(() => fs.rmSync(store, { recursive: true, force: true }));
  fs.chmodSync(store, 0o700);
  const usage = { input_tokens: 1_210, cached_input_tokens: 1_000, cache_write_input_tokens: 200, uncached_input_tokens: 10,
    output_tokens: 60, total_tokens: 1_270 };
  const request = { provider: 'anthropic', served_model: OPUS, tier: 'standard', observed_at: '2026-12-19T10:00:00.000Z', usage };
  assert.equal(estimateRequest(request, loadRateCards(store)), null, 'no card, no estimate');
  const card = { provider: 'anthropic', served_model: OPUS, tier: 'standard', effective_at: '2026-01-01T00:00:00.000Z',
    observed_at: '2026-01-01T00:00:00.000Z', currency: 'USD', unit: 1_000_000, uncached_input: 1, cached_input: 0.1, output: 5,
    multiplier: 1, source_url: 'https://example.com/synthetic', synthetic: true };
  registerRateCard(store, card);
  assert.equal(estimateRequest(request, loadRateCards(store), { synthetic: true }), null, 'cache writes need a write rate');
  registerRateCard(store, { ...card, effective_at: '2026-02-01T00:00:00.000Z', observed_at: '2026-02-01T00:00:00.000Z', cache_write_input: 1.25 });
  const priced = estimateRequest(request, loadRateCards(store), { synthetic: true });
  assert.equal(priced.amount, (10 * 1 + 1_000 * 0.1 + 200 * 1.25 + 60 * 5) / 1_000_000);
  assert.equal(estimateRequest({ ...request, cache_write_1h_input_tokens: 50 }, loadRateCards(store), { synthetic: true }), null,
    'one-hour writes need their own rate');
});

test('C11b: a long-context level prices every token class of a request over its prompt threshold', (t) => {
  const store = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-pricing-'));
  t.after(() => fs.rmSync(store, { recursive: true, force: true }));
  fs.chmodSync(store, 0o700);
  const card = { provider: 'anthropic', served_model: HAIKU, tier: 'standard', effective_at: '2026-01-01T00:00:00.000Z',
    observed_at: '2026-01-01T00:00:00.000Z', currency: 'USD', unit: 1_000_000, uncached_input: 1, cached_input: 0.1, output: 5,
    cache_write_input: 1.25, cache_write_1h_input: 2, multiplier: 1, source_url: 'https://example.com/synthetic', synthetic: true,
    long_context: { above_input_tokens: 1_000, uncached_input: 10, cached_input: 1, output: 50, cache_write_input: 12.5, cache_write_1h_input: 20 } };
  registerRateCard(store, card);
  const cards = loadRateCards(store);
  const price = (uncached, cached, written, longWrites, output) => estimateRequest({ provider: 'anthropic', served_model: HAIKU, tier: 'standard',
    observed_at: '2026-12-19T10:00:00.000Z', cache_write_1h_input_tokens: longWrites,
    usage: { uncached_input_tokens: uncached, cached_input_tokens: cached, cache_write_input_tokens: written, output_tokens: output } }, cards, { synthetic: true });
  // Prompt length counts uncached input, cache reads and cache writes; at the threshold the base level still applies.
  const base = price(100, 800, 100, 40, 10);
  assert.equal(base.amount, (100 * 1 + 800 * 0.1 + 60 * 1.25 + 40 * 2 + 10 * 5) / 1_000_000);
  assert.equal(base.level, undefined);
  const long = price(101, 800, 100, 40, 10);
  assert.equal(long.amount, (101 * 10 + 800 * 1 + 60 * 12.5 + 40 * 20 + 10 * 50) / 1_000_000);
  assert.equal(long.level, 'long_context');
  assert.throws(() => registerRateCard(store, { ...card, observed_at: '2026-01-02T00:00:00.000Z', long_context: { above_input_tokens: 0, uncached_input: 1, cached_input: 1, output: 1 } }));
  assert.throws(() => registerRateCard(store, { ...card, observed_at: '2026-01-02T00:00:00.000Z', long_context: { ...card.long_context, batch: 1 } }));
});

test('C11c: the tracked rate cards are valid, cover every registered Anthropic model and register idempotently', (t) => {
  const store = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-pricing-'));
  t.after(() => fs.rmSync(store, { recursive: true, force: true }));
  fs.chmodSync(store, 0o700);
  const first = registerTrackedCards(store);
  assert.deepEqual(registerTrackedCards(store), first, 'registering again changes nothing');
  const cards = loadRateCards(store);
  assert.deepEqual(new Set(cards.map((card) => card.served_model)), providerModels('anthropic'));
  for (const card of cards) {
    assert.equal(card.synthetic, false);
    assert.equal(card.currency, 'USD');
    assert.ok(card.cache_write_input !== undefined && card.cache_write_1h_input !== undefined, card.served_model);
  }
});

test('C12: claudeRecords prices nothing without approved cards', (t) => {
  const s = session(t);
  const records = claudeRecords({ transcriptPath: s.transcriptPath });
  for (const { document } of records) {
    for (const entry of Object.values(document.modelUsage ?? {})) {
      assert.equal(entry.estimatedCost, null);
      assert.equal(entry.costReason, NO_RATE_EVIDENCE);
    }
  }
});

test('C13: an agent that finishes after its prompt is still updated, with a new trace version', (t) => {
  const s = session(t);
  const meta = path.join(s.directory, s.id, 'subagents', 'agent-bg1.meta.json');
  fs.writeFileSync(meta, JSON.stringify({ agentType: 'Explore', toolUseId: 't-agent' }));
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  const id = claudePromptId(s.id, 'p1');
  const agentOutcome = () => {
    const db = openLedger(path.join(s.store, 'evolution'), true);
    try { return pageInvocations(db, id, 0).invocations.find(row => row.kind === 'agent').outcome; } finally { db.close(); }
  };
  assert.equal(agentOutcome(), 'open');
  fs.writeFileSync(meta, JSON.stringify({ agentType: 'Explore', toolUseId: 't-agent', finished: true }));
  const result = indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  assert.equal(result.written, 0, 'the prompt document is unchanged');
  assert.equal(agentOutcome(), 'completed');
  assert.equal(fs.readdirSync(path.join(s.store, 'agent-traces', id)).length, 2);
});

test('C14: a prompt the hook observed live stays automatic even when a backfill indexed it first', async (t) => {
  const s = session(t);
  const options = { store: s.store, project, claudeHome: s.claudeHome, now: () => '2026-12-19T10:01:00.500Z' };
  const base = { session_id: s.id, transcript_path: s.transcriptPath, cwd: project };
  await handle({ ...base, hook_event_name: 'UserPromptSubmit', prompt_id: 'p2', prompt: 'PRIVATE TWO' }, options);
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath, capture: 'backfill' });
  await handle({ ...base, hook_event_name: 'Stop', prompt_id: 'p2' }, options);
  const db = openLedger(path.join(s.store, 'evolution'), true);
  try {
    assert.equal(getPrompt(db, claudePromptId(s.id, 'p2')).capture, 'automatic');
    assert.equal(getPrompt(db, claudePromptId(s.id, 'p1')).capture, 'backfill', 'an unobserved prompt keeps its backfill provenance');
  } finally { db.close(); }
});

test('C16: an agent that adds a second model later loses its stale single model', (t) => {
  const s = session(t);
  const file = path.join(s.directory, s.id, 'subagents', 'agent-bg1.jsonl');
  const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
  fs.writeFileSync(file, lines.slice(0, 4).join('\n') + '\n');
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  const agent = () => {
    const db = openLedger(path.join(s.store, 'evolution'), true);
    try { return pageInvocations(db, claudePromptId(s.id, 'p1'), 0).invocations.find(row => row.kind === 'agent'); } finally { db.close(); }
  };
  assert.equal(agent().model, SONNET);
  fs.writeFileSync(file, lines.join('\n') + '\n');
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  assert.equal(agent().model, null, 'two models now served the agent');
  assert.deepEqual(Object.keys(agent().modelUsage), [HAIKU, SONNET]);
});

test('C17: a message or tool copied into a subagent transcript is owned once', (t) => {
  const s = session(t);
  const file = path.join(s.directory, s.id, 'subagents', 'agent-bg1.jsonl');
  const main = fs.readFileSync(s.transcriptPath, 'utf8').split('\n');
  // The subagent transcript starts with a copy of the parent's streamed response m1 and its tool calls.
  const copied = main.slice(1, 4).map(line => JSON.stringify({ ...JSON.parse(line), isSidechain: true, agentId: 'bg1' }));
  const sub = fs.readFileSync(file, 'utf8').trim().split('\n');
  fs.writeFileSync(file, [sub[0], ...copied.map(line => line.replace('"parentUuid":"a1"', '"parentUuid":"s0"')
    .replace('"parentUuid":"u1"', '"parentUuid":"s0"')), ...sub.slice(1)].join('\n') + '\n');
  const result = indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  assert.equal(result.traces, 4, 'every trace still validates');
  const db = openLedger(path.join(s.store, 'evolution'), true);
  try {
    const p1 = getPrompt(db, claudePromptId(s.id, 'p1'));
    assert.equal(p1.modelUsage[OPUS].requests, 2);
    const agent = pageInvocations(db, p1.id, 0).invocations.find(row => row.kind === 'agent');
    assert.equal(agent.modelUsage[OPUS], undefined, 'the parent message is not counted again in the agent');
    assert.equal(agent.modelUsage[SONNET].requests, 2);
  } finally { db.close(); }
});

test('C18: hooks label earlier unobserved prompts reconciled and the Stop prompt automatic', async (t) => {
  const s = session(t);
  const options = { store: s.store, project, claudeHome: s.claudeHome };
  const base = { session_id: s.id, transcript_path: s.transcriptPath, cwd: project };
  await handle({ ...base, hook_event_name: 'Stop', prompt_id: 'p2' }, options);
  const db = openLedger(path.join(s.store, 'evolution'), true);
  try {
    assert.equal(getPrompt(db, claudePromptId(s.id, 'p1')).capture, 'reconciled', 'no live submit was observed');
    assert.equal(getPrompt(db, claudePromptId(s.id, 'p2')).capture, 'automatic', 'this Stop names the prompt');
  } finally { db.close(); }
});

test('C19: a context-window suffix keeps the configured model, and a single-model row keeps its reported cohort', (t) => {
  const s = session(t);
  const text = fs.readFileSync(s.transcriptPath, 'utf8').replaceAll('"requestedModel":"claude-opus-5-5"', '"requestedModel":"claude-opus-5-5[1m]"');
  fs.writeFileSync(s.transcriptPath, text);
  const [first] = claudeRecords({ transcriptPath: s.transcriptPath });
  assert.equal(first.document.configuredModel, OPUS);
  const row = { provider: 'codex', servedModel: 'unlisted-model', reportedModel: 'gpt-6-luna', usage: { total_tokens: 10 },
    modelUsage: { 'unlisted-model': { requests: 1, usage: { total_tokens: 10 } } } };
  assert.ok(modelCohorts([row], new Set(['gpt-6-luna'])).has('codex:gpt-6-luna'));
});

test('C20: a fork that sorts first by ID does not claim its parent agent messages or timing', (t) => {
  const s = session(t);
  const parentFile = path.join(s.directory, s.id, 'subagents', 'agent-bg1.jsonl');
  // bg1 spawns the fork with its own Agent tool call.
  const parent = fs.readFileSync(parentFile, 'utf8').trim().split('\n').map((line, index) => index !== 3 ? line
    : line.replace('"content":[]', '"content":[{"type":"tool_use","id":"t-fork","name":"Agent","input":{}}]'));
  fs.writeFileSync(parentFile, parent.join('\n') + '\n');
  // The fork starts later from a copy of bg1's history, then makes one request of its own.
  const fork = parent.slice(0, 4).map(line => line.replaceAll('"agentId":"bg1"', '"agentId":"a0fork"'));
  fork.push(JSON.stringify({ ...JSON.parse(parent[1]), agentId: 'a0fork', uuid: 'f9', parentUuid: 's3', timestamp: '2026-12-19T10:02:00.000Z',
    message: { id: 'mf1', model: SONNET, usage: { input_tokens: 7, output_tokens: 2 }, stop_reason: 'end_turn', content: [] } }));
  fs.writeFileSync(path.join(s.directory, s.id, 'subagents', 'agent-a0fork.jsonl'), fork.join('\n') + '\n');
  fs.writeFileSync(path.join(s.directory, s.id, 'subagents', 'agent-a0fork.meta.json'),
    JSON.stringify({ agentType: 'fork', toolUseId: 't-fork', finished: true }));
  const [first] = claudeRecords({ transcriptPath: s.transcriptPath });
  const agents = first.invocations.filter(row => row.kind === 'agent');
  const forkAgent = agents.find(row => row.capability === 'agents/fork');
  const parentAgent = agents.find(row => row.capability === 'agents/explore');
  assert.equal(parentAgent.modelUsage[SONNET].requests, 2, 'the parent keeps its own requests');
  assert.equal(forkAgent.modelUsage[SONNET].requests, 1, 'the fork owns only its own request');
  assert.equal(forkAgent.started, '2026-12-19T10:02:00.000Z', 'the fork starts at its own work');
});
