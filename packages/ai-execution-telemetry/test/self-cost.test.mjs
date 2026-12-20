import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { claudeSelfCost, instructionSelfCost, instructionShare, isTelemetryTool, isTelemetryWork, readSelfCost, recordSelfCost,
  selfCostMeasures } from '../src/self-cost.mjs';
import { openStore } from '../src/store/store.mjs';
import { rules, transcript } from './helpers/synthetic.mjs';

const weights = rules.weights.anthropic;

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

test('self-cost charges output share, result writes and carried reads per token class', () => {
  const text = transcript();
  const first = claudeSelfCost({ text, nativePrompt: 'p1', rules, instructionTokens: 10 });
  // msg-1: a fresh context writes the instruction share; 60 output × 36/52 visible bytes are telemetry.
  // msg-2: the 300-byte result (100 tokens) is written; the instruction share is read.
  assert.deepEqual({ ...first.telemetry }, { uncached: 0, cache_write: 110, cache_read: 10, output: 42, weighted: 431 });
  assert.deepEqual([first.estimator, first.method, first.requests, first.telemetryCalls, first.telemetryResults, first.telemetryWork],
    ['self-cost/1', 'estimate', 2, 1, 1, false]);
  assert.equal(first.started, '2026-01-01T10:00:00.000Z');
  assert.deepEqual(first.parts.instructions, { uncached: 0, cache_write: 10, cache_read: 10, output: 0 });
  assert.deepEqual(first.parts.tools, { uncached: 0, cache_write: 100, cache_read: 0, output: 42 });
  assert.deepEqual(first.writes1h, { instructions: 10, tools: 100 });
  const second = claudeSelfCost({ text, nativePrompt: 'p2', rules, instructionTokens: 10 });
  assert.deepEqual({ ...second.telemetry }, { uncached: 0, cache_write: 0, cache_read: 110, output: 0, weighted: 11 });
  assert.equal(second.parts.tools.cache_read, 100, 'carried result reads are kept apart from the instruction share');
  assert.deepEqual(instructionSelfCost({ requests: 4, instructionTokens: 20 }).telemetry,
    { uncached: 0, cache_write: 0, cache_read: 80, output: 0, weighted: null });
});

test('measures split cache writes by TTL and parts sum to the total', () => {
  const cost = claudeSelfCost({ text: transcript(), nativePrompt: 'p1', rules, instructionTokens: 10 });
  const measures = selfCostMeasures(cost, weights);
  assert.deepEqual(measures.total, { 'tokens.uncached': 0, 'tokens.cache_read': 10, 'tokens.output': 42, 'tokens.cache_write.5m': 0,
    'tokens.cache_write.1h': 110, 'tokens.input_equivalent': 431 });
  for (const [measure, value] of Object.entries(measures.total)) {
    assert.equal(measures.instructions[measure] + measures.tools[measure], value, measure);
  }
  const codex = selfCostMeasures(instructionSelfCost({ requests: 3, instructionTokens: 20 }), null);
  assert.equal(codex.total['tokens.cache_read'], 60);
  assert.equal(codex.tools['tokens.cache_read'], null, 'tool calls are unattributable when arguments are encrypted');
});

test('recordSelfCost upserts per part and measure; the latest record moves last', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-self-cost-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const db = openStore(home);
  try {
    const text = transcript();
    const p1 = claudeSelfCost({ text, nativePrompt: 'p1', rules, instructionTokens: 10 });
    const p2 = claudeSelfCost({ text, nativePrompt: 'p2', rules, instructionTokens: 10 });
    recordSelfCost(db, { id: 'prompt-1', client: 'claude-code', provider: 'anthropic', cost: p1, weights });
    recordSelfCost(db, { id: 'prompt-2', client: 'claude-code', provider: 'anthropic', cost: p2, weights });
    recordSelfCost(db, { id: 'prompt-1', client: 'claude-code', provider: 'anthropic', cost: p1, weights });
    const rows = readSelfCost(db);
    assert.deepEqual(rows.map((row) => row.id), ['prompt-2', 'prompt-1']);
    const [, first] = rows;
    assert.deepEqual([first.coverage, first.reason, first.estimator, first.telemetryCalls, first.telemetryWork],
      ['partial', 'main_stream_only', 'self-cost/1', 1, false]);
    assert.equal(first.measures.total['tokens.input_equivalent'], 431);
    assert.equal(first.measures.tools['tokens.cache_write.1h'], 100);
    assert.equal(db.prepare("SELECT count(*) AS n FROM self_cost_facts WHERE prompt_id = 'prompt-1'").get().n, 4 * 6 - 5,
      'three full parts plus the prompt share, no duplicates after the upsert');
    recordSelfCost(db, { id: 'prompt-3', client: 'claude-code', cost: { method: 'estimate', reason: 'self-cost-failed' } });
    assert.deepEqual(readSelfCost(db, { idPrefix: 'prompt-3' }).map((row) => [row.coverage, row.reason]), [['none', 'estimator_failed']]);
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
