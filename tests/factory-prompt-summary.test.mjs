import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { handle } from '../scripts/factory/capture-claude.mjs';
import { claudePromptId } from '../scripts/factory/claude-capture.mjs';
import { getPrompt, openLedger } from '../scripts/factory/evolution-ledger.mjs';
import { formatSummary, promptSummary } from '../scripts/factory/prompt-summary.mjs';
import { claudeSelfCost, gate, instructionSelfCost, instructionShare, isTelemetryTool, isTelemetryWork, loadTelemetryRules,
  persistSelfCost } from '../scripts/factory/self-cost.mjs';

const project = fs.realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const rules = loadTelemetryRules(project);
const id = '22222222-3333-4444-5555-666666666666';

// Prompt p1: one request runs a telemetry command and an ordinary one, the next ends the turn.
// Prompt p2 carries the telemetry result in its context. Writes are 1h cache writes.
function transcript() {
  const base = { sessionId: id, cwd: project };
  const usage = (write, read, output) => ({ input_tokens: 5, cache_creation_input_tokens: write, cache_read_input_tokens: read,
    output_tokens: output, cache_creation: { ephemeral_1h_input_tokens: write, ephemeral_5m_input_tokens: 0 } });
  const assistant = (uuid, parentUuid, message, at, content, use, stop) => ({ ...base, type: 'assistant', uuid, parentUuid,
    timestamp: at, message: { id: message, model: 'claude-opus-5-5', usage: use, stop_reason: stop, content } });
  return [
    { ...base, type: 'user', uuid: 'u1', parentUuid: null, promptId: 'p1', timestamp: '2026-12-20T10:00:00.000Z',
      message: { role: 'user', content: 'SUMMARY PRIVATE PROMPT' } },
    assistant('a1', 'u1', 'msg-1', '2026-12-20T10:00:01.000Z', [
      { type: 'tool_use', id: 'tel', name: 'Bash', input: { command: 'npm run factory:report' } },
      { type: 'tool_use', id: 'ord', name: 'Bash', input: { command: 'ls' } }], usage(1_000, 0, 60), 'tool_use'),
    { ...base, type: 'user', uuid: 'r1', parentUuid: 'a1', promptId: 'p1', timestamp: '2026-12-20T10:00:02.000Z',
      message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tel', content: 'x'.repeat(300) },
        { type: 'tool_result', tool_use_id: 'ord', content: 'y'.repeat(90) }] } },
    assistant('a2', 'r1', 'msg-2', '2026-12-20T10:00:03.000Z', [{ type: 'text', text: 'done' }], usage(200, 1_000, 10), 'end_turn'),
    { ...base, type: 'user', uuid: 'u2', parentUuid: 'a2', promptId: 'p2', timestamp: '2026-12-20T10:01:00.000Z',
      message: { role: 'user', content: 'SECOND SUMMARY PROMPT' } },
    assistant('a3', 'u2', 'msg-3', '2026-12-20T10:01:01.000Z', [{ type: 'text', text: 'ok' }], usage(50, 1_200, 5), 'end_turn'),
  ].map((line) => JSON.stringify(line)).join('\n') + '\n';
}

test('telemetry rules tag telemetry operations, not telemetry development', () => {
  assert.ok(isTelemetryWork(rules, 'Edit', { file_path: '/repo/scripts/factory/self-cost.mjs' }));
  assert.ok(isTelemetryWork(rules, 'Write', { file_path: 'tests/factory-prompt-summary.test.mjs' }));
  assert.ok(!isTelemetryWork(rules, 'Edit', { file_path: 'app/page.tsx' }));
  assert.ok(!isTelemetryWork(rules, 'Read', { file_path: 'scripts/factory/self-cost.mjs' }));
  assert.ok(isTelemetryTool(rules, 'Bash', { command: 'npm run -s factory:usage -- 2026' }));
  assert.ok(isTelemetryTool(rules, 'Bash', { command: 'du -sh ~/.software-factory/reports' }));
  assert.ok(isTelemetryTool(rules, 'Read', { file_path: '~/.claude/projects/-p/abc.jsonl' }));
  assert.ok(!isTelemetryTool(rules, 'Read', { file_path: 'scripts/factory/self-cost.mjs' }));
  assert.ok(!isTelemetryTool(rules, 'Edit', { file_path: '~/.software-factory/note' }));
  assert.ok(!isTelemetryTool(rules, 'Bash', { command: 'node --test tests/factory-prompt-summary.test.mjs' }));
});

test('self-cost charges output share, result writes and carried reads per token class', () => {
  const text = transcript();
  const first = claudeSelfCost({ text, nativePrompt: 'p1', rules, instructionTokens: 10 });
  // msg-1: fresh context writes the instruction share; 60 output × 36/52 visible bytes are telemetry.
  // msg-2: the 300-byte result (100 tokens) is written; the instruction share is read.
  assert.deepEqual({ ...first.telemetry }, { uncached: 0, cache_write: 110, cache_read: 10, output: 42, weighted: 431 });
  assert.equal(first.method, 'estimate');
  assert.equal(first.requests, 2);
  assert.equal(first.telemetryResults, 1);
  assert.equal(first.telemetryCalls, 1);
  assert.equal(first.telemetryWork, false);
  assert.deepEqual(first.parts.instructions, { uncached: 0, cache_write: 10, cache_read: 10, output: 0 });
  assert.deepEqual(first.parts.tools, { uncached: 0, cache_write: 100, cache_read: 0, output: 42 });
  const second = claudeSelfCost({ text, nativePrompt: 'p2', rules, instructionTokens: 10 });
  assert.deepEqual({ ...second.telemetry }, { uncached: 0, cache_write: 0, cache_read: 110, output: 0, weighted: 11 },
    'a later prompt pays the carried result and the instruction share as cache reads');
  assert.equal(second.telemetryCalls, 0);
  assert.equal(second.parts.tools.cache_read, 100, 'carried result reads are kept apart from the instruction share');
  assert.deepEqual(instructionSelfCost({ requests: 4, instructionTokens: 20 }).telemetry,
    { uncached: 0, cache_write: 0, cache_read: 80, output: 0, weighted: null });
});

test('always-loaded telemetry instructions stay within their per-request budget', () => {
  const limit = rules.gate.cacheReadPerRequest;
  assert.ok(instructionShare(rules, 'claude-code', project).tokens <= limit, 'Claude telemetry instructions exceed the gate');
  assert.ok(instructionShare(rules, 'codex', project).tokens <= limit, 'Codex telemetry instructions exceed the gate');
});

test('Stop writes a private summary equal to the ledger row, once per revision, without prompt text', async (t) => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'factory-summary-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const claudeHome = path.join(root, 'claude');
  const store = path.join(root, 'store');
  const directory = path.join(claudeHome, 'projects', '-synthetic');
  fs.mkdirSync(directory, { recursive: true });
  const transcriptPath = path.join(directory, id + '.jsonl');
  fs.writeFileSync(transcriptPath, transcript());
  const options = { store, project, claudeHome, now: () => '2026-12-20T10:00:04.000Z' };
  const event = { session_id: id, transcript_path: transcriptPath, cwd: project, hook_event_name: 'Stop', prompt_id: 'p1' };
  const result = await handle(event, options);
  assert.equal(result.summary, true);
  await handle(event, options);
  const lines = fs.readFileSync(path.join(store, 'prompt-summaries.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(lines.length, 1, 'a replayed Stop appends no duplicate');
  const db = openLedger(path.join(store, 'evolution'), true);
  let ledger;
  try { ledger = getPrompt(db, claudePromptId(id, 'p1')); } finally { db.close(); }
  assert.equal(lines[0].id, ledger.id);
  for (const [name, value] of Object.entries(lines[0].usage)) assert.equal(value, ledger.usage[name] ?? null, name);
  assert.equal(lines[0].selfCost.telemetry.output, 42);
  const text = fs.readFileSync(path.join(store, 'last-prompt.txt'), 'utf8');
  assert.ok(text.trim().split('\n').length <= 5);
  for (const file of ['prompt-summaries.jsonl', 'last-prompt.txt']) {
    assert.doesNotMatch(fs.readFileSync(path.join(store, file), 'utf8'), /PRIVATE PROMPT|SUMMARY PROMPT/);
    assert.equal(fs.statSync(path.join(store, file)).mode & 0o077, 0, 'summary files are owner-only');
  }
  // The gate compares the summary with the ledger and holds the prompt to zero telemetry calls.
  const failing = gate(store, rules, { prompts: 1 });
  assert.equal(failing.pass, false);
  assert.deepEqual(failing.mismatches, []);
  assert.ok(failing.over.some((entry) => entry.endsWith(':telemetryCalls')));
  // The gate reads self-cost from telemetry.sqlite; Stop persisted it there.
  assert.ok(fs.existsSync(path.join(store, 'telemetry.sqlite')));
  assert.equal(result.selfCostStored, true);
  const promptId = lines[0].id;
  const record = (cost) => persistSelfCost(store, { id: promptId, client: 'claude-code', provider: 'anthropic', cost, rules });
  // The instruction share scales with requests: 30 requests at 41 tokens pass although they read 1,189.
  const quiet = (requests, instructionTokens, extra = {}) => {
    const instructions = { uncached: 0, cache_write: instructionTokens, cache_read: instructionTokens * (requests - 1), output: 0 };
    return { estimator: 'self-cost/1', method: 'estimate', requests, instructionTokens, telemetryCalls: 0, telemetryWork: false,
      writes1h: { instructions: 0, tools: 0 }, parts: { instructions, tools: { uncached: 0, cache_write: 0, cache_read: 0, output: 0 } },
      telemetry: { ...instructions, weighted: 0 }, prompt: { weighted: 0 }, ...extra };
  };
  record(quiet(30, 41));
  assert.equal(gate(store, rules, { prompts: 1 }).pass, true);
  record(quiet(30, 51));
  assert.ok(gate(store, rules, { prompts: 1 }).over.some((entry) => entry.endsWith(':instructionShare')));
  // Telemetry work and excluded prompts are skipped, so the sample comes up short.
  record(quiet(3, 41, { telemetryWork: true }));
  const work = gate(store, rules, { prompts: 1 });
  assert.deepEqual([work.pass, work.prompts, work.skipped.telemetryWork], [false, 0, 1]);
  record(quiet(30, 41));
  const excluded = gate(store, rules, { prompts: 1, exclude: [promptId.slice(0, 12)] });
  assert.deepEqual([excluded.prompts, excluded.skipped.excluded], [0, 1]);
  fs.appendFileSync(path.join(store, 'prompt-summaries.jsonl'),
    JSON.stringify({ ...lines[0], usage: { ...lines[0].usage, total_tokens: lines[0].usage.total_tokens + 1 } }) + '\n');
  assert.equal(gate(store, rules, { prompts: 1 }).mismatches.length, 1, 'a summary that differs from the ledger fails the gate');
});

test('summaries need a terminal prompt with a total and fit in five lines', () => {
  assert.equal(promptSummary({ id: 'a', outcome: 'stop_observed', usage: { total_tokens: 5 } }), null);
  assert.equal(promptSummary({ id: 'a', outcome: 'completed', usage: { total_tokens: null } }), null);
  const summary = promptSummary({ id: 'a', workflow: 'w', outcome: 'completed', requests: 2, duration: 61_000,
    usage: { input_tokens: 100, cached_input_tokens: 90, cache_write_input_tokens: 5, uncached_input_tokens: 5,
      output_tokens: 7, reasoning_output_tokens: null, total_tokens: 107 } });
  assert.equal(summary.cacheHitRatio, 0.9);
  const lines = formatSummary(summary).trim().split('\n');
  assert.ok(lines.length <= 5);
  assert.match(lines.at(-1), /unavailable/);
});
