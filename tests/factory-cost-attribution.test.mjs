import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { publicationRows } from '../scripts/factory/analytics-projection.mjs';
import { openLedger } from '../scripts/factory/evolution-ledger.mjs';

const project = fs.realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const attribution = /\b(?:request_facts|context_segments|request_splits|prompt_node_aggregates|node_aggregates|index_checkpoints)\b|\b(?:FROM|JOIN|INTO)\s+"?segments\b|telemetry\.sqlite|\baiet\b|aiet\.mjs|telemetry-reconcile/i;
const projections = ['analytics-projection.mjs', 'analytics-publication.mjs', 'execution-breakdown-projection.mjs', 'archive-projection.mjs'];

// A8: public projections never read cost attribution: no import, no SQL, no store path.
test('public factory-analytics projections never reference cost-attribution tables or the telemetry store', () => {
  for (const file of projections) {
    const text = fs.readFileSync(path.join(project, 'scripts', 'factory', file), 'utf8');
    assert.doesNotMatch(text, attribution, `${file} references cost attribution`);
  }
});

test('the publication projection runs on a ledger without attribution tables and queries none', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-a8-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  openLedger(path.join(root, 'evolution')).close();
  const db = openLedger(path.join(root, 'evolution'), true);
  const queries = [];
  const spy = new Proxy(db, { get: (target, key) => key === 'prepare'
    ? (sql) => { queries.push(sql); return target.prepare(sql); }
    : typeof target[key] === 'function' ? target[key].bind(target) : target[key] });
  try {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
    assert.ok(!tables.some((name) => attribution.test(name)), 'the ledger holds no attribution tables');
    assert.doesNotThrow(() => publicationRows(spy, '2026-12-31T23:59:59.000Z', new Map()));
    assert.ok(queries.length > 0);
    for (const sql of queries) assert.doesNotMatch(sql, attribution);
  } finally { db.close(); }
});

test('reconciliation reports a class a legacy ledger row does not record as not recorded, never as a mismatch', async () => {
  const { compareUsage } = await import('../scripts/factory/telemetry-reconcile.mjs');
  const group = { cache_read: 7, cache_write: 0, uncached: 3, output: 4, total: 14, reasoning: 1 };
  const legacy = { cached_input_tokens: 7, uncached_input_tokens: 3, output_tokens: 4, total_tokens: 14, reasoning_output_tokens: 1 };
  assert.deepEqual(compareUsage(group, legacy), { matched: true, classesMatched: 5, classChecks: 5, notRecorded: ['cache_write'] });
  assert.deepEqual(compareUsage(group, { ...legacy, cache_write_input_tokens: 0 }), { matched: true, classesMatched: 6, classChecks: 6, notRecorded: [] });
  assert.equal(compareUsage(group, { ...legacy, cache_write_input_tokens: 2 }).matched, false);
});
