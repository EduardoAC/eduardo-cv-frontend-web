import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { anthropicUsage, cacheRatio, openaiUsage, sumUsage } from '../scripts/factory/provider-usage.mjs';
import { claudePromptId, indexClaudeSession, parseTranscript } from '../scripts/factory/claude-capture.mjs';
import { handle } from '../scripts/factory/capture-claude.mjs';
import { readReceipts } from '../scripts/factory/claude-receipts.mjs';
import { getPrompt, openLedger, pageInvocations } from '../scripts/factory/evolution-ledger.mjs';

const project = fs.realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const sha = (value) => createHash('sha256').update(value).digest('hex');

test('O23: OpenAI cached input and reasoning are subsets; the reconciliation example totals exactly', () => {
  const usage = openaiUsage({ input_tokens: 243_977, cached_input_tokens: 243_567, output_tokens: 501,
    reasoning_output_tokens: 29, total_tokens: 244_478 });
  assert.deepEqual(usage, { input_tokens: 243_977, cached_input_tokens: 243_567, cache_write_input_tokens: 0,
    uncached_input_tokens: 410, output_tokens: 501, reasoning_output_tokens: 29, total_tokens: 244_478 });
  assert.equal(openaiUsage({ input_tokens: 10, cached_input_tokens: 2, output_tokens: 3, total_tokens: 99 }), null);
  assert.equal(cacheRatio(usage), 243_567 / 243_977);
});

test('O23: Anthropic input adds cache reads and writes; reasoning is known only when reported', () => {
  const raw = { input_tokens: 12, cache_creation_input_tokens: 2_000, cache_read_input_tokens: 30_000, output_tokens: 400 };
  const unknown = anthropicUsage(raw);
  assert.deepEqual(unknown, { input_tokens: 32_012, cached_input_tokens: 30_000, cache_write_input_tokens: 2_000,
    uncached_input_tokens: 12, output_tokens: 400, reasoning_output_tokens: null, total_tokens: 32_412 });
  assert.equal(anthropicUsage({ ...raw, output_tokens_details: { thinking_tokens: 120 } }).reasoning_output_tokens, 120);
  assert.equal(anthropicUsage({ ...raw, output_tokens_details: { thinking_tokens: 401 } }), null, 'reasoning cannot exceed output');
  assert.equal(cacheRatio(unknown), 30_000 / 32_012);
  assert.equal(sumUsage([unknown, anthropicUsage({ ...raw, output_tokens_details: { thinking_tokens: 1 } })]).reasoning_output_tokens, null);
});

// A synthetic Claude Code session: a prompt that streams one response over three lines, uses a shell
// tool, a skill and a subagent, followed by a second prompt.
function session(t) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'factory-claude-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const claudeHome = path.join(root, 'claude');
  const store = path.join(root, 'store');
  const id = '11111111-2222-3333-4444-555555555555';
  const directory = path.join(claudeHome, 'projects', '-synthetic');
  fs.mkdirSync(path.join(directory, id, 'subagents'), { recursive: true });
  const usage = { input_tokens: 5, cache_creation_input_tokens: 100, cache_read_input_tokens: 1_000, output_tokens: 50,
    output_tokens_details: { thinking_tokens: 10 } };
  const base = { sessionId: id, cwd: project };
  const lines = [
    { ...base, type: 'user', uuid: 'u1', parentUuid: null, promptId: 'p1', timestamp: '2026-12-19T10:00:00.000Z',
      message: { role: 'user', content: 'SYNTHETIC PRIVATE PROMPT' } },
    ...[0, 1, 2].map(n => ({ ...base, type: 'assistant', uuid: 'a' + n, parentUuid: n ? 'a' + (n - 1) : 'u1',
      requestId: 'req-1', timestamp: '2026-12-19T10:00:0' + (n + 1) + '.000Z', requestedModel: 'claude-opus-5-5', effort: 'high',
      message: { id: 'msg-1', model: 'claude-opus-5-5', usage, stop_reason: n === 2 ? 'tool_use' : null,
        content: n === 2 ? [{ type: 'tool_use', id: 'tool-bash', name: 'Bash', input: { command: 'pwd' } },
          { type: 'tool_use', id: 'tool-skill', name: 'Skill', input: { skill: 'software-factory' } },
          { type: 'tool_use', id: 'tool-agent', name: 'Agent', input: { subagent_type: 'Explore' } }] : [] } })),
    { ...base, type: 'user', uuid: 'r1', parentUuid: 'a2', promptId: 'p1', timestamp: '2026-12-19T10:00:05.000Z',
      message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tool-bash' }, { type: 'tool_result', tool_use_id: 'tool-skill' }] } },
    { ...base, type: 'assistant', uuid: 'e1', parentUuid: 'r1', isApiErrorMessage: true, timestamp: '2026-12-19T10:00:06.000Z',
      message: { id: 'msg-error', model: '<synthetic>', usage: { input_tokens: 0, output_tokens: 0 }, content: [] } },
    { ...base, type: 'assistant', uuid: 'a3', parentUuid: 'r1', requestId: 'req-2', timestamp: '2026-12-19T10:00:09.000Z',
      message: { id: 'msg-2', model: 'claude-opus-5-5', usage: { ...usage, output_tokens: 20 }, stop_reason: 'end_turn', content: [] } },
    { ...base, type: 'user', uuid: 'u2', parentUuid: 'a3', promptId: 'p2', timestamp: '2026-12-19T10:01:00.000Z',
      message: { role: 'user', content: 'SECOND PRIVATE PROMPT' } },
  ];
  const transcriptPath = path.join(directory, id + '.jsonl');
  fs.writeFileSync(transcriptPath, lines.map(line => JSON.stringify(line)).join('\n') + '\n');
  fs.writeFileSync(path.join(directory, id, 'subagents', 'agent-sub1.jsonl'), [
    { ...base, type: 'user', uuid: 's0', parentUuid: null, promptId: 'p1', isSidechain: true, agentId: 'sub1',
      timestamp: '2026-12-19T10:00:04.000Z', message: { role: 'user', content: [{ type: 'text', text: 'brief' }] } },
    { ...base, type: 'assistant', uuid: 's1', parentUuid: 's0', isSidechain: true, agentId: 'sub1', requestId: 'req-s',
      timestamp: '2026-12-19T10:00:06.000Z', message: { id: 'msg-s', model: 'claude-haiku-5-5', stop_reason: 'end_turn',
        usage: { input_tokens: 7, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 3 }, content: [] } },
    { ...base, type: 'user', uuid: 's1b', parentUuid: 's1', promptId: 'p2', isSidechain: true, agentId: 'sub1',
      timestamp: '2026-12-19T10:01:01.000Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x' }] } },
    { ...base, type: 'assistant', uuid: 's2', parentUuid: 's1b', isSidechain: true, agentId: 'sub1', requestId: 'req-s2',
      timestamp: '2026-12-19T10:01:02.000Z', message: { id: 'msg-s2', model: 'claude-haiku-5-5', stop_reason: 'end_turn',
        usage: { input_tokens: 4, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 1 }, content: [] } },
  ].map(line => JSON.stringify(line)).join('\n') + '\n');
  fs.writeFileSync(path.join(directory, id, 'subagents', 'agent-sub1.meta.json'), JSON.stringify({ agentType: 'Explore', toolUseId: 'tool-agent', finished: true }));
  return { root, claudeHome, store, id, transcriptPath };
}

test('O21/O22: one native prompt is indexed once, with deduplicated usage and an exclusive subagent', (t) => {
  const s = session(t);
  const { prompts } = parseTranscript(fs.readFileSync(s.transcriptPath, 'utf8'));
  assert.equal(prompts.get('p1').responses.size, 2, 'three streamed lines are one response');
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  const db = openLedger(path.join(s.store, 'evolution'), true);
  try {
    const first = getPrompt(db, claudePromptId(s.id, 'p1'));
    assert.equal(first.provider, 'anthropic');
    assert.equal(first.client, 'claude-code');
    assert.equal(first.outcome, 'completed');
    assert.equal(first.servedModel, 'claude-opus-5-5');
    assert.equal(first.requests, 2);
    assert.deepEqual(first.usage, { input_tokens: 2_210, cached_input_tokens: 2_000, cache_write_input_tokens: 200,
      uncached_input_tokens: 10, output_tokens: 70, reasoning_output_tokens: 20, total_tokens: 2_280 });
    assert.equal(first.delegates, 1);
    assert.deepEqual(first.capabilities, ['agents/explore', 'skills/software-factory', 'tools/shell']);
    const { invocations } = pageInvocations(db, first.id, 0);
    const agent = invocations.find(row => row.kind === 'agent');
    assert.equal(agent.model, 'claude-haiku-5-5');
    assert.equal(agent.outcome, 'completed', 'the subagent metadata reports it finished');
    assert.equal(agent.exclusiveUsage.total_tokens, 15, 'subagent usage is exclusive and not added to the parent');
    assert.equal(pageInvocations(db, claudePromptId(s.id, 'p2'), 0).invocations.length, 0,
      'a background subagent stays with the prompt that spawned it');
    assert.equal(invocations.find(row => row.capability === 'tools/shell').duration, 2_000);
    const second = getPrompt(db, claudePromptId(s.id, 'p2'));
    assert.equal(second.outcome, 'stop_observed');
    assert.equal(second.usage.total_tokens, null);
  } finally { db.close(); }
});

test('O21/O24: replaying the transcript or a duplicate receipt leaves totals unchanged', (t) => {
  const s = session(t);
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  const total = () => {
    const db = openLedger(path.join(s.store, 'evolution'), true);
    try { return db.prepare("SELECT count(*) AS n, sum(json_extract(live, '$.usage.total_tokens')) AS tokens FROM prompts").get(); }
    finally { db.close(); }
  };
  const before = total();
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath, capture: 'backfill' });
  assert.deepEqual(total(), before);
});

test('O21/O24: hooks store only a digest, write nothing to stdout, and index at Stop', async (t) => {
  const s = session(t);
  // The submit is receipted as it happens, so the prompt is observed live.
  const options = { store: s.store, project, claudeHome: s.claudeHome, now: () => '2026-12-19T10:00:00.300Z' };
  const base = { session_id: s.id, transcript_path: s.transcriptPath, cwd: project };
  assert.equal(await handle({ ...base, hook_event_name: 'UserPromptSubmit', prompt_id: 'p1', prompt: 'SYNTHETIC PRIVATE PROMPT' }, options),
    'UserPromptSubmit');
  const stored = fs.readdirSync(s.store, { recursive: true }).filter(name => !name.includes('evolution'))
    .map(name => path.join(s.store, name)).filter(file => fs.statSync(file).isFile());
  assert.ok(stored.every(file => !fs.readFileSync(file, 'utf8').includes('SYNTHETIC PRIVATE PROMPT')));
  const result = await handle({ ...base, hook_event_name: 'Stop', prompt_id: 'p2' }, options);
  assert.equal(result.prompts, 2);
  const db = openLedger(path.join(s.store, 'evolution'), true);
  try {
    assert.equal(getPrompt(db, claudePromptId(s.id, 'p2')).outcome, 'completed');
    assert.equal(getPrompt(db, claudePromptId(s.id, 'p1')).capture, 'automatic');
    assert.equal(db.prepare('SELECT sha256 FROM prompt_originals WHERE prompt = ?').get(claudePromptId(s.id, 'p1')).sha256,
      sha('SYNTHETIC PRIVATE PROMPT'));
    assert.ok(db.prepare('SELECT manifest FROM prompts WHERE id = ?').get(claudePromptId(s.id, 'p1')).manifest);
  } finally { db.close(); }
  assert.equal(await handle({ ...base, cwd: os.tmpdir(), hook_event_name: 'Stop' }, options), null, 'other checkouts are ignored');
});

test('O24: a failing Claude hook exits 0 silently and is counted', (t) => {
  const store = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-claude-fail-'));
  t.after(() => fs.rmSync(store, { recursive: true, force: true }));
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/factory/capture-claude.mjs', import.meta.url))],
    { input: '{"hook_event_name":"Stop","session_id":"x","cwd":"' + project + '","transcript_path":"/nonexistent"}',
      encoding: 'utf8', env: { ...process.env, FACTORY_TELEMETRY_ROOT: store } });
  assert.equal(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(fs.readFileSync(path.join(store, 'capture-errors.log'), 'utf8'), /capture-failed:transcript-missing claude-code\n$/);
});

test('the Claude hook entry runs submit and Stop to completion as its own process', (t) => {
  // Modules the entry loads lazily must not import the entry itself: its top-level await would never settle.
  const s = session(t);
  const run = (event) => spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/factory/capture-claude.mjs', import.meta.url))],
    { input: JSON.stringify({ session_id: s.id, cwd: project, transcript_path: s.transcriptPath, ...event }), encoding: 'utf8',
      env: { ...process.env, FACTORY_TELEMETRY_ROOT: s.store, CLAUDE_CONFIG_DIR: path.join(path.dirname(s.store), 'claude') } });
  for (const event of [{ hook_event_name: 'UserPromptSubmit', prompt_id: 'p1', prompt: 'SYNTHETIC PRIVATE PROMPT' },
    { hook_event_name: 'Stop', prompt_id: 'p1' }]) {
    const result = run(event);
    assert.equal(result.status, 0, event.hook_event_name + ': ' + result.stderr);
    assert.equal(result.stdout, '');
    assert.equal(fs.existsSync(path.join(s.store, 'capture-errors.log')), false, event.hook_event_name);
  }
  assert.deepEqual(readReceipts(s.store, s.id).map(row => row.event), ['UserPromptSubmit']);
  assert.equal(JSON.parse(fs.readFileSync(path.join(s.store, 'claude', 'last-index.json'), 'utf8')).event, 'Stop');
  const db = openLedger(path.join(s.store, 'evolution'), true);
  try {
    const row = getPrompt(db, claudePromptId(s.id, 'p1'));
    assert.equal(row.capture, 'automatic');
    assert.match(row.repositoryCommit, /^[0-9a-f]{40}$/);
  } finally { db.close(); }
});

test('O24: registered Claude hooks are asynchronous, use the launcher and discard stdout', () => {
  const settings = JSON.parse(fs.readFileSync(path.join(project, '.claude', 'settings.json'), 'utf8'));
  assert.deepEqual(Object.keys(settings.hooks).sort(), ['PreCompact', 'SessionEnd', 'Stop', 'SubagentStop', 'UserPromptSubmit']);
  for (const hook of Object.values(settings.hooks).flatMap(groups => groups.flatMap(group => group.hooks))) {
    assert.equal(hook.async, true);
    assert.match(hook.command, /run-node\.sh" scripts\/factory\/capture-claude\.mjs >\/dev\/null 2>&1$/);
  }
});

test('O21/O24: capture health fails for an uncaptured Claude prompt and reconciles a pending one', async (t) => {
  const { captureHealth } = await import('../scripts/factory/capture-health.mjs');
  const s = session(t);
  openLedger(path.join(s.store, 'evolution')).close();
  // The synthetic transcripts live under the projects folder named after '/synthetic'.
  const check = (options = {}) => captureHealth({ store: s.store, codexHome: path.join(s.root, 'none'), claudeHome: s.claudeHome,
    project: '/synthetic', since: Date.parse('2026-12-19T09:00:00Z'), now: Date.parse('2026-12-19T12:00:00Z'), ...options });
  const missing = check();
  assert.equal(missing.healthy, false);
  assert.equal(missing.missingCaptures, 2);
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  assert.equal(check().healthy, true, 'the final prompt has no terminal response yet, so it is not awaiting reconciliation');
});

test('O21: the first capture provenance is kept and a manifest attaches only to its own prompt', async (t) => {
  const s = session(t);
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath, capture: 'backfill' });
  const options = { store: s.store, project, claudeHome: s.claudeHome };
  const base = { session_id: s.id, transcript_path: s.transcriptPath, cwd: project };
  await handle({ ...base, hook_event_name: 'UserPromptSubmit', prompt_id: 'p2', prompt: 'SECOND PRIVATE PROMPT' }, options);
  await handle({ ...base, hook_event_name: 'Stop', prompt_id: 'p2' }, options);
  const db = openLedger(path.join(s.store, 'evolution'), true);
  try {
    for (const prompt of ['p1', 'p2']) assert.equal(getPrompt(db, claudePromptId(s.id, prompt)).capture, 'backfill');
    const manifest = (prompt) => db.prepare('SELECT manifest FROM prompts WHERE id = ?').get(claudePromptId(s.id, prompt)).manifest;
    assert.equal(manifest('p1'), null, 'a later submit does not stamp an earlier prompt');
    assert.ok(manifest('p2'));
  } finally { db.close(); }
});

test('O22: an unfinished subagent stays open', (t) => {
  const s = session(t);
  const meta = path.join(path.dirname(s.transcriptPath), s.id, 'subagents', 'agent-sub1.meta.json');
  fs.writeFileSync(meta, JSON.stringify({ agentType: 'Explore', toolUseId: 'tool-agent' }));
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  const db = openLedger(path.join(s.store, 'evolution'), true);
  try {
    const agent = pageInvocations(db, claudePromptId(s.id, 'p1'), 0).invocations.find(row => row.kind === 'agent');
    assert.equal(agent.outcome, 'open');
  } finally { db.close(); }
});

// The synthetic session, then the owner's second prompt answers, and a background task notification wakes the model
// under its own promptId h1. The notification's work belongs to p2.
function harnessSession(t) {
  const s = session(t);
  const base = { sessionId: s.id, cwd: project };
  const usage = (output) => ({ input_tokens: 1, cache_creation_input_tokens: 10, cache_read_input_tokens: 100, output_tokens: output });
  fs.appendFileSync(s.transcriptPath, [
    { ...base, type: 'assistant', uuid: 'a4', parentUuid: 'u2', requestId: 'req-3', timestamp: '2026-12-19T10:01:02.000Z',
      message: { id: 'msg-3', model: 'claude-opus-5-5', usage: usage(5), stop_reason: 'end_turn', content: [] } },
    { ...base, type: 'user', uuid: 'n1', parentUuid: 'a4', promptId: 'h1', timestamp: '2026-12-19T10:02:00.000Z',
      origin: { kind: 'task-notification' }, message: { role: 'user', content: '<task-notification> HARNESS TEXT </task-notification>' } },
    { ...base, type: 'assistant', uuid: 'a5', parentUuid: 'n1', requestId: 'req-4', timestamp: '2026-12-19T10:02:01.000Z',
      message: { id: 'msg-4', model: 'claude-opus-5-5', usage: usage(7), stop_reason: 'end_turn', content: [] } },
  ].map(line => JSON.stringify(line)).join('\n') + '\n');
  return s;
}

test('a harness turn folds into the owner prompt, and an earlier row for it is retired with its trace and links', async (t) => {
  const s = harnessSession(t);
  const owner = claudePromptId(s.id, 'p2');
  const harness = claudePromptId(s.id, 'h1');
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  // Stand in for an earlier adapter that indexed the notification as its own prompt, with a trace and an agent link.
  const db = openLedger(path.join(s.store, 'evolution'));
  try {
    const { recordInvocations, recordLive } = await import('../scripts/factory/evolution-ledger.mjs');
    recordLive(db, { ...getPrompt(db, owner), id: harness, capture: 'automatic' });
    recordInvocations(db, harness, [{ id: sha('tool'), parent: harness, kind: 'tool', capability: 'tools/shell' }]);
  } finally { db.close(); }
  fs.mkdirSync(path.join(s.store, 'agent-traces', harness), { recursive: true });
  fs.writeFileSync(path.join(s.store, 'agent-traces', harness, 'old.json'), '{}');
  fs.mkdirSync(path.join(s.store, 'links', harness), { recursive: true });
  fs.writeFileSync(path.join(s.store, 'links', harness, sha('agent') + '.json'),
    JSON.stringify({ source: 'SubagentStop', provider: 'anthropic', parentPrompt: harness, agent: sha('agent') }));
  const result = indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  assert.deepEqual([result.prompts, result.retired, result.relinked], [2, 1, 1]);
  const after = openLedger(path.join(s.store, 'evolution'), true);
  try {
    assert.equal(getPrompt(after, harness), null);
    assert.equal(after.prepare('SELECT count(*) AS n FROM prompt_invocations WHERE prompt = ?').get(harness).n, 0);
    const prompt = getPrompt(after, owner);
    assert.equal(prompt.requests, 2, "the notification's response is the owner's second request");
    assert.equal(prompt.usage.total_tokens, 116 + 118);
    assert.equal(prompt.cutoff, '2026-12-19T10:02:01.000Z');
  } finally { after.close(); }
  assert.equal(fs.existsSync(path.join(s.store, 'agent-traces', harness)), false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(s.store, 'links', owner, sha('agent') + '.json'), 'utf8')).parentPrompt, owner);
  assert.equal(fs.existsSync(path.join(s.store, 'links', harness)), false);
  assert.equal(indexClaudeSession(s.store, { transcriptPath: s.transcriptPath }).retired, 0, 'retirement is idempotent');
});

test('a Stop that ends a harness turn completes the owner prompt, and each prompt records its checkout commit', async (t) => {
  const s = harnessSession(t);
  const options = { store: s.store, project, claudeHome: s.claudeHome, now: () => '2026-12-19T10:01:00.200Z' };
  const base = { session_id: s.id, transcript_path: s.transcriptPath, cwd: project };
  await handle({ ...base, hook_event_name: 'UserPromptSubmit', prompt_id: 'p2', prompt: 'SECOND PRIVATE PROMPT' }, options);
  // The harness also sends a submit for the notification; it names no prompt row of its own.
  await handle({ ...base, hook_event_name: 'UserPromptSubmit', prompt_id: 'h1', prompt: 'HARNESS TEXT' }, options);
  await handle({ ...base, hook_event_name: 'Stop', prompt_id: 'h1' }, options);
  const head = spawnSync('git', ['-C', project, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  const read = () => {
    const db = openLedger(path.join(s.store, 'evolution'), true);
    try { return { p1: getPrompt(db, claudePromptId(s.id, 'p1')), p2: getPrompt(db, claudePromptId(s.id, 'p2')),
      h1: getPrompt(db, claudePromptId(s.id, 'h1')) }; } finally { db.close(); }
  };
  const { p1, p2, h1 } = read();
  assert.equal(h1, null);
  assert.deepEqual([p2.outcome, p2.capture, p2.repositoryCommit], ['completed', 'automatic', head]);
  assert.equal(p1.repositoryCommit, null, 'a prompt with no submit receipt has no recorded commit');
  // A backfill reads the session's receipts for the manifest, so the commit survives a reindex.
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath, capture: 'backfill' });
  assert.equal(read().p2.repositoryCommit, head);
  const { captureHealth } = await import('../scripts/factory/capture-health.mjs');
  const health = captureHealth({ store: s.store, codexHome: path.join(s.root, 'none'), claudeHome: s.claudeHome,
    project: '/synthetic', since: Date.parse('2026-12-19T09:00:00Z'), now: Date.parse('2026-12-19T12:00:00Z') });
  assert.deepEqual([health.healthy, health.providers.anthropic.receiptsFolded, health.providers.anthropic.receiptsWithoutPrompt],
    [true, 1, 0]);
});

test('a folded row is kept, with its trace, when the owner row refuses the absorbed work', async (t) => {
  const s = harnessSession(t);
  const owner = claudePromptId(s.id, 'p2');
  const harness = claudePromptId(s.id, 'h1');
  indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  const db = openLedger(path.join(s.store, 'evolution'));
  try {
    const { recordLive } = await import('../scripts/factory/evolution-ledger.mjs');
    recordLive(db, { ...getPrompt(db, owner), id: harness, capture: 'automatic' });
    // A stored terminal outcome that the new document cannot replace: the ledger keeps the owner row as it was.
    db.prepare("UPDATE prompts SET live = json_set(live, '$.outcome', 'interrupted') WHERE id = ?").run(owner);
  } finally { db.close(); }
  fs.mkdirSync(path.join(s.store, 'agent-traces', harness), { recursive: true });
  const result = indexClaudeSession(s.store, { transcriptPath: s.transcriptPath });
  assert.deepEqual([result.retired, result.relinked], [0, 0]);
  const after = openLedger(path.join(s.store, 'evolution'), true);
  try { assert.ok(getPrompt(after, harness), 'the folded turn keeps its usage until the owner row holds it'); }
  finally { after.close(); }
  assert.equal(fs.existsSync(path.join(s.store, 'agent-traces', harness)), true);
});
