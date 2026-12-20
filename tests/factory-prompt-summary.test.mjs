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
import { aiet } from '../scripts/factory/aiet.mjs';
import { gate } from '../scripts/factory/self-cost.mjs';
import { reconcile } from '../scripts/factory/telemetry-reconcile.mjs';

const project = fs.realpathSync(fileURLToPath(new URL('../', import.meta.url)));
// The project's telemetry rules are data: this test reads them as the package does, without importing it.
const config = JSON.parse(fs.readFileSync(path.join(project, '.ai-execution-telemetry.json'), 'utf8'));
const matches = (name, input) => config.telemetryTools.some((rule) => rule.tools.includes(name)
  && new RegExp(rule.pattern).test(JSON.stringify(input)));
const work = (name, input) => ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(name)
  && config.workPaths.some((pattern) => new RegExp(pattern).test(String(input.file_path ?? '')));
const id = '22222222-3333-4444-5555-666666666666';
// The fixture runs just now: `aiet capture` is a subprocess on the real clock, and a prompt that recent reads the
// checkout's instruction files as they are. A fixed date would resolve them from Git history instead, which a
// shallow CI clone (whose only commit is newer than the fixture) cannot do.
const origin = Date.now() - 5 * 60_000;
const at = (seconds) => new Date(origin + seconds * 1000).toISOString();

// Prompt p1: one request runs a telemetry command and an ordinary one, the next ends the turn.
// Prompt p2 carries the telemetry result in its context. Writes are 1h cache writes.
function transcript() {
  const base = { sessionId: id, cwd: project };
  const usage = (write, read, output) => ({ input_tokens: 5, cache_creation_input_tokens: write, cache_read_input_tokens: read,
    output_tokens: output, cache_creation: { ephemeral_1h_input_tokens: write, ephemeral_5m_input_tokens: 0 } });
  const assistant = (uuid, parentUuid, message, at, content, use, stop) => ({ ...base, type: 'assistant', uuid, parentUuid,
    timestamp: at, message: { id: message, model: 'claude-opus-5-5', usage: use, stop_reason: stop, content } });
  return [
    { ...base, type: 'user', uuid: 'u1', parentUuid: null, promptId: 'p1', timestamp: at(0),
      message: { role: 'user', content: 'SUMMARY PRIVATE PROMPT' } },
    assistant('a1', 'u1', 'msg-1', at(1), [
      { type: 'tool_use', id: 'tel', name: 'Bash', input: { command: 'npm run factory:report' } },
      { type: 'tool_use', id: 'ord', name: 'Bash', input: { command: 'ls' } }], usage(1_000, 0, 60), 'tool_use'),
    { ...base, type: 'user', uuid: 'r1', parentUuid: 'a1', promptId: 'p1', timestamp: at(2),
      message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tel', content: 'x'.repeat(300) },
        { type: 'tool_result', tool_use_id: 'ord', content: 'y'.repeat(90) }] } },
    assistant('a2', 'r1', 'msg-2', at(3), [{ type: 'text', text: 'done' }], usage(200, 1_000, 10), 'end_turn'),
    { ...base, type: 'user', uuid: 'u2', parentUuid: 'a2', promptId: 'p2', timestamp: at(60),
      message: { role: 'user', content: 'SECOND SUMMARY PROMPT' } },
    assistant('a3', 'u2', 'msg-3', at(61), [{ type: 'text', text: 'ok' }], usage(50, 1_200, 5), 'end_turn'),
  ].map((line) => JSON.stringify(line)).join('\n') + '\n';
}

test('telemetry rules tag telemetry operations, not telemetry development', () => {
  assert.ok(work('Edit', { file_path: '/repo/scripts/factory/self-cost.mjs' }));
  assert.ok(work('Write', { file_path: 'tests/factory-prompt-summary.test.mjs' }));
  assert.ok(!work('Edit', { file_path: 'app/page.tsx' }));
  assert.ok(!work('Read', { file_path: 'scripts/factory/self-cost.mjs' }));
  assert.ok(matches('Bash', { command: 'npm run -s factory:usage -- 2026' }));
  assert.ok(matches('Bash', { command: 'du -sh ~/.software-factory/reports' }));
  assert.ok(!matches('Read', { file_path: 'scripts/factory/self-cost.mjs' }));
  assert.ok(!matches('Edit', { file_path: '~/.software-factory/note' }));
  assert.ok(!matches('Bash', { command: 'node --test tests/factory-prompt-summary.test.mjs' }));
});

test('repo code reaches the telemetry package through its CLI only', () => {
  for (const file of ['self-cost.mjs', 'capture-claude.mjs', 'capture-prompt.mjs', 'prompt-summary.mjs', 'aiet.mjs']) {
    const text = fs.readFileSync(path.join(project, 'scripts', 'factory', file), 'utf8');
    assert.doesNotMatch(text, /ai-execution-telemetry\/src\//, `${file} imports the package's src/`);
    assert.doesNotMatch(text, /DatabaseSync|openStore|telemetry\.sqlite'/, `${file} opens telemetry.sqlite`);
  }
});

test('always-loaded telemetry instructions stay within their per-request budget', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-share-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const run = aiet(['self-cost', 'instructions'], { home });
  assert.equal(run.ok, true);
  for (const share of run.result.shares) {
    assert.ok(share.tokens <= config.gate.cacheReadPerRequest, `${share.client} telemetry instructions exceed the gate`);
  }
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
  const options = { store, project, claudeHome, now: () => at(4) };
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
  // The summary's self-cost is the engine's telemetry view of the prompt (rollup --tag telemetry).
  const view = aiet(['rollup', '--by', 'prompt', '--tag', 'telemetry', '--prompt', `claude-code:${id}:p1`], { home: store }).result.total;
  for (const name of ['output', 'cache_write', 'cache_read', 'uncached']) assert.equal(lines[0].selfCost.telemetry[name], view[name], name);
  assert.ok(lines[0].selfCost.telemetry.output > 0);
  assert.deepEqual([lines[0].selfCost.telemetryCalls, lines[0].selfCost.estimator], [1, 'context/1']);
  const text = fs.readFileSync(path.join(store, 'last-prompt.txt'), 'utf8');
  assert.ok(text.trim().split('\n').length <= 5);
  for (const file of ['prompt-summaries.jsonl', 'last-prompt.txt']) {
    assert.doesNotMatch(fs.readFileSync(path.join(store, file), 'utf8'), /PRIVATE PROMPT|SUMMARY PROMPT/);
    assert.equal(fs.statSync(path.join(store, file)).mode & 0o077, 0, 'summary files are owner-only');
  }
  // The gate compares the summary with the ledger and holds the prompt to zero telemetry calls. It reads every
  // indexed prompt; p2 had no Stop here, so it has no summary and is excluded.
  const failing = gate(store, { prompts: 1, exclude: ['p2'] });
  assert.equal(failing.pass, false);
  assert.deepEqual(failing.mismatches, []);
  assert.ok(failing.over.some((entry) => entry.endsWith(':telemetryCalls')));
  // The gate reads the engine's attribution in telemetry.sqlite; Stop indexed the prompt before the summary.
  assert.ok(fs.existsSync(path.join(store, 'telemetry.sqlite')));
  assert.equal(result.selfCostIndexed, true);
  // Stop also indexed the session's cost attribution and wrote the prompt's tree view; every prompt reconciles.
  assert.equal(result.costIndexed, true);
  assert.ok(fs.readdirSync(path.join(root, 'cache', 'cost-trees')).some((name) => name.endsWith('.html')));
  const reconciled = reconcile(store);
  assert.deepEqual([reconciled.inLedger, reconciled.matched, reconciled.mismatches.length], [2, 2, 0]);
  const telemetry = aiet(['rollup', '--by', 'tool', '--tag', 'telemetry'], { home: store });
  assert.deepEqual(telemetry.result.groups.map((g) => g.key).sort(), ['@instructions:telemetry', 'Bash'], 'telemetry calls and instruction lines are tagged');
  fs.appendFileSync(path.join(store, 'prompt-summaries.jsonl'),
    JSON.stringify({ ...lines[0], usage: { ...lines[0].usage, total_tokens: lines[0].usage.total_tokens + 1 } }) + '\n');
  assert.equal(gate(store, { prompts: 1, exclude: ['p2'] }).mismatches.length, 1, 'a summary that differs from the ledger fails the gate');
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

// Every always-loaded line about telemetry is tagged by an instruction rule for each client that loads its
// file, so the instruction share and the self-cost gate see all of it.
test('every always-loaded telemetry instruction line matches an instruction rule', () => {
  const loaded = { 'AGENTS.md': ['claude-code', 'codex'], 'CLAUDE.md': ['claude-code'] };
  const telemetry = /telemetry|token usage|\.software-factory\//i;
  // Not telemetry instructions: a pointer to the review contracts, which name telemetry among other evidence.
  const pointers = ['for evidence, role and telemetry contracts'];
  let checked = 0;
  for (const [file, clients] of Object.entries(loaded)) {
    for (const line of fs.readFileSync(path.join(project, file), 'utf8').split('\n')) {
      if (!telemetry.test(line) || pointers.some((text) => line.includes(text))) continue;
      checked++;
      for (const client of clients) {
        assert.ok(config.instructions.some((rule) => rule.file === file && rule.clients.includes(client) && new RegExp(rule.pattern).test(line)),
          `${file} (${client}): ${line.slice(0, 60)}`);
      }
    }
  }
  assert.ok(checked >= 2);
});
