import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { instructionShare, isTelemetryTool, isTelemetryWork, readSelfCost, retiredEstimator } from '../src/self-cost.mjs';
import { openStore } from '../src/store/store.mjs';
import { rules } from './helpers/synthetic.mjs';

test('rules tag telemetry operations and transcript reads, not telemetry development', () => {
  assert.ok(isTelemetryTool(rules, 'Bash', { command: 'aiet status' }));
  assert.ok(isTelemetryTool(rules, 'Bash', { command: 'npx ai-execution-telemetry gate' }));
  assert.ok(isTelemetryTool(rules, 'Read', { file_path: '~/.claude/projects/-p/abc.jsonl' }));
  assert.ok(isTelemetryTool(rules, 'Grep', { path: '~/.codex/sessions/2026' }));
  assert.ok(!isTelemetryTool(rules, 'Bash', { command: 'npm run ai-execution-telemetry:check' }));
  assert.ok(!isTelemetryTool(rules, 'Edit', { file_path: '~/.claude/projects/-p/abc.jsonl' }));
  assert.ok(isTelemetryWork(rules, 'Edit', { file_path: '/repo/telemetry-src/a.mjs' }));
  assert.ok(!isTelemetryWork(rules, 'Read', { file_path: '/repo/telemetry-src/a.mjs' }));
});

test('stored estimator v1 rows stay readable, labelled with their estimator', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-self-cost-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const db = openStore(home);
  try {
    const row = db.prepare(`INSERT INTO self_cost (prompt_id, seq, client, provider, started_at, recorded_at, estimator, method, coverage, reason,
      requests, telemetry_calls, telemetry_results, telemetry_work, instruction_tokens) VALUES (?, ?, 'claude-code', 'anthropic', ?, ?, ?, 'estimate',
      'partial', 'main_stream_only', 3, 1, 1, 0, 10)`);
    row.run('prompt-1', 1, '2026-01-01T00:00:00Z', '2026-01-01T00:01:00Z', retiredEstimator);
    db.prepare("INSERT INTO self_cost_facts (prompt_id, part, measure, unit, value) VALUES ('prompt-1', 'total', 'tokens.input_equivalent', 'input_token_equivalent', 431)").run();
    const [first] = readSelfCost(db);
    assert.deepEqual([first.id, first.estimator, first.telemetryCalls, first.telemetryWork, first.measures.total['tokens.input_equivalent']],
      ['prompt-1', 'self-cost/1', 1, false, 431]);
  } finally { db.close(); }
});

test('the instruction share counts only tagged lines of the files for that client', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-share-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'AGENTS.md'), 'intro\nthe telemetry hook writes a summary\nother\n');
  const share = instructionShare(rules, 'claude-code', root);
  assert.deepEqual([share.bytes, share.tokens, share.files[0].lines], [36, 9, 1]);
  assert.equal(instructionShare(rules, 'codex', root).tokens, 0);
});
