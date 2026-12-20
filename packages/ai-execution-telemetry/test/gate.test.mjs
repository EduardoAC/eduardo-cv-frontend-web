import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { gate } from '../src/gate.mjs';
import { claudeSelfCost, recordSelfCost } from '../src/self-cost.mjs';
import { openStore } from '../src/store/store.mjs';
import { quiet, rules, transcript } from './helpers/synthetic.mjs';

const weights = rules.weights.anthropic;

function store(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-gate-'));
  const db = openStore(home);
  t.after(() => { db.close(); fs.rmSync(home, { recursive: true, force: true }); });
  return db;
}
const record = (db, id, cost) => recordSelfCost(db, { id, client: 'claude-code', provider: 'anthropic', cost, weights });

test('the gate holds prompts to zero telemetry calls and needs enough of them', (t) => {
  const db = store(t);
  assert.equal(gate(null, rules).pass, false, 'a missing store fails');
  record(db, 'a'.repeat(64), claudeSelfCost({ text: transcript(), nativePrompt: 'p1', rules, instructionTokens: 10 }));
  const failing = gate(db, rules, { prompts: 1 });
  assert.equal(failing.pass, false);
  assert.ok(failing.over.includes(`${'a'.repeat(12)}:telemetryCalls`));
  assert.deepEqual(failing.ids, ['a'.repeat(64)]);
  record(db, 'b'.repeat(64), quiet(30, 41));
  const one = gate(db, rules, { prompts: 1 });
  assert.equal(one.pass, true, '30 requests at 41 tokens pass although they read 1,189');
  assert.equal(gate(db, rules, { prompts: 5 }).pass, false, 'too few prompts');
});

test('instruction share, cache write and unavailable estimates fail; work and exclusions are skipped', (t) => {
  const db = store(t);
  record(db, 'share', quiet(30, 51));
  assert.ok(gate(db, rules, { prompts: 1 }).over.includes('share:instructionShare'));
  record(db, 'write', quiet(2, 250, { instructionTokens: 41 }));
  assert.ok(gate(db, rules, { prompts: 1 }).over.includes('write:cache_write'));
  record(db, 'failed', { method: 'estimate', reason: 'self-cost-failed' });
  assert.ok(gate(db, rules, { prompts: 1 }).over.includes('failed:unavailable'));
  record(db, 'work', quiet(3, 41, { telemetryWork: true }));
  const work = gate(db, rules, { prompts: 1 });
  assert.equal(work.skipped.telemetryWork, 1);
  assert.deepEqual(work.ids, ['failed'], 'telemetry work never counts as a gated prompt');
  const excluded = gate(db, rules, { prompts: 1, exclude: ['fail'] });
  assert.deepEqual([excluded.skipped.excluded, excluded.ids], [1, ['write']]);
});

test('clients with encrypted arguments are unverified, not failed, on tool calls', (t) => {
  const db = store(t);
  recordSelfCost(db, { id: 'codex', client: 'codex', cost: { ...quiet(4, 20), telemetryCalls: null, telemetryWork: null,
    coverage: 'instructions_only', parts: { instructions: { uncached: 0, cache_write: 0, cache_read: 80, output: 0 }, tools: null },
    telemetry: { uncached: 0, cache_write: 0, cache_read: 80, output: 0, weighted: null } } });
  const result = gate(db, rules, { prompts: 1 });
  assert.deepEqual([result.pass, result.unverified], [true, ['codex']]);
});
