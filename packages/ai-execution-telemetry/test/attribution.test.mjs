import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { apportion, layoutShares, splitOffsets } from '../src/attribution/apportion.mjs';
import { newStream } from '../src/attribution/context.mjs';
import { isBase } from '../src/contract/measures.mjs';
import { requestShares } from '../src/attribution/drilldown.mjs';
import { createIndexer } from '../src/attribution/index.mjs';
import { openStore, transaction } from '../src/store/store.mjs';
import { fixtureStreams, loadFixtures } from './helpers/fixtures.mjs';

const tempStore = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-attr-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return openStore(dir);
};

export function indexFixture(db, doc) {
  const { nodes, streams } = fixtureStreams(doc);
  transaction(db, () => {
    const indexer = createIndexer(db);
    indexer.nodes(nodes);
    // Requests run in time order across chains, each chain with its own context state.
    const states = new Map([...streams.keys()].map((chain) => [chain, newStream(chain)]));
    const all = [...streams.entries()].flatMap(([chain, list]) => list.map((r) => [chain, r])).sort((a, b) => a[1].at.localeCompare(b[1].at));
    for (const [chain, request] of all) indexer.request(states.get(chain), request);
    indexer.flush();
  });
}

test('apportion gives exact integer shares, remainders to the largest fractions, ties to the earlier entry', () => {
  assert.deepEqual(apportion(10, [1, 1, 1]), [4, 3, 3]);
  assert.deepEqual(apportion(7, [0, 2, 5]), [0, 2, 5]);
  assert.deepEqual(apportion(5, [0, 0]), [0, 0]);
  const offsets = splitOffsets({ read: 5, write1h: 3, write5m: 0, uncached: 2 }, true);
  assert.deepEqual(layoutShares([{ size: 6 }, { size: 4 }], offsets, true),
    [{ 'tokens.cache_read': 5, 'tokens.cache_write.1h': 1, 'tokens.cache_write': 1 },
      { 'tokens.cache_write.1h': 2, 'tokens.cache_write': 2, 'tokens.uncached': 2 }]);
  // Segments larger than the native input are scaled down; base shares still sum to the input.
  const scaled = layoutShares([{ size: 6 }, { size: 6 }], offsets, true);
  assert.equal(scaled.flatMap((s) => Object.entries(s)).filter(([m]) => isBase(m)).reduce((a, [, b]) => a + b, 0), 10);
});

for (const doc of loadFixtures()) {
  test(`fixture ${doc.fixture}: facts, drill-down shares, rebuilds, scope and origin match the contract`, (t) => {
    const db = tempStore(t);
    try {
      indexFixture(db, doc);
      const facts = db.prepare('SELECT node_id, measure, value, method, coverage, reason FROM facts ORDER BY node_id, measure').all()
        .map((f) => [f.node_id, f.measure, f.value, f.method, f.coverage, f.reason]);
      const sort = (rows) => [...rows].sort((a, b) => `${a[0]}|${a[1]}`.localeCompare(`${b[0]}|${b[1]}`));
      assert.deepEqual(sort(facts), sort(doc.expected.facts), 'facts');
      const shares = [];
      const rebuilds = [];
      for (const r of doc.input.requests) {
        const drill = requestShares(db, r.id);
        for (const s of drill.shares) {
          const segment = s.segment.startsWith(`${r.id}/`) ? s.segment.slice(r.id.length + 1) : s.segment;
          shares.push([r.id, segment, s.measure, s.value, s.method, s.coverage, s.reason]);
        }
        for (const s of drill.rebuilds) rebuilds.push({ request: r.id, segment: s.segment, cause: s.cause, measure: s.measure, value: s.value });
      }
      const key = (row) => `${row[0]}|${row[1]}|${row[2]}`;
      assert.deepEqual([...shares].sort((a, b) => key(a).localeCompare(key(b))),
        [...doc.expected.shares].sort((a, b) => key(a).localeCompare(key(b))), 'drill-down shares');
      assert.deepEqual(rebuilds, doc.expected.rebuilds, 'rebuilds');
      const view = (name, node) => {
        const rows = db.prepare(`SELECT measure, sum(value) AS value, max(value IS NULL) AS nulls FROM prompt_node_aggregates
          WHERE view = ? AND node_id = ? GROUP BY measure`).all(name, node);
        return Object.fromEntries(rows.filter((r) => r.nulls || r.value).map((r) => [r.measure, r.nulls ? null : r.value]));
      };
      for (const [node, expected] of Object.entries(doc.expected.scope)) assert.deepEqual(view('scope', node), expected, `scope ${node}`);
      for (const [node, expected] of Object.entries(doc.expected.origin)) assert.deepEqual(view('origin', node), expected, `origin ${node}`);
      // Linear storage: one split per request, segments once per (stream, content_key), no per-request segment nodes.
      assert.equal(db.prepare('SELECT count(*) AS n FROM request_splits').get().n, doc.input.requests.length);
      assert.equal(db.prepare("SELECT count(*) AS n FROM nodes WHERE kind = 'segment'").get().n, 0);
      assert.equal(db.prepare('SELECT count(*) AS n FROM segments').get().n, 0, '0001 segments stay unused');
      const distinct = new Set(doc.input.requests.flatMap((r) => [...r.context.map((s) => `${r.chain}|${s.id}`), ...r.output.map((s) => `${r.chain}|${r.id}/${s.id}`)]));
      assert.equal(db.prepare('SELECT count(*) AS n FROM context_segments').get().n, distinct.size);
    } finally { db.close(); }
  });
}

test('shared share sums base measures only: TTL subsets of cache writes never count twice', async (t) => {
  const { promptMetrics } = await import('../src/attribution/views.mjs');
  const db = tempStore(t);
  db.prepare("INSERT INTO nodes (id, kind) VALUES ('w', 'workflow'), ('w:p', 'prompt')").run();
  db.prepare("UPDATE nodes SET parent_id = 'w' WHERE id = 'w:p'").run();
  const put = db.prepare(`INSERT INTO prompt_node_aggregates (prompt_id, node_id, view, measure, unit, value, method, coverage, facts, computed_at)
    VALUES ('w:p', ?, 'origin', ?, 'token', ?, 'apportioned', 'full', 1, '2026-01-01T00:00:00Z')`);
  put.run('w:p/main', 'tokens.cache_read', 500);
  put.run('w:p/main', 'tokens.cache_write', 400);
  put.run('w:p/main', 'tokens.cache_write.1h', 400);
  put.run('w:p/main/@shared', 'tokens.cache_read', 100);
  assert.equal(promptMetrics(db, 'w:p').sharedShare, 0.1);
  assert.equal(promptMetrics(db, 'w:p').sharedTokens, 100);
});

test('the shared-share ceiling is enforced for Claude Code and report only for a client without calibration within 30%', async (t) => {
  const { calibrate } = await import('../src/attribution/views.mjs');
  const db = tempStore(t);
  const put = db.prepare(`INSERT INTO prompt_node_aggregates (prompt_id, node_id, view, measure, unit, value, method, coverage, facts, computed_at)
    VALUES (?, ?, 'origin', 'tokens.cache_read', 'token', ?, 'apportioned', 'full', 1, '2026-01-01T00:00:00Z')`);
  for (const client of ['claude-code', 'codex']) {
    db.prepare("INSERT INTO nodes (id, kind, started_at) VALUES (?, 'prompt', '2026-01-01T00:00:00Z')").run(`${client}:s:p`);
    put.run(`${client}:s:p`, `${client}:s:p/main`, 600);
    put.run(`${client}:s:p`, `${client}:s:p/main/@shared`, 400);
  }
  const { shared, sharedPass } = calibrate(db);
  assert.deepEqual(shared.clients.map((c) => [c.client, c.over, c.enforced, c.pass]), [['claude-code', 1, true, false], ['codex', 1, false, true]]);
  assert.equal(sharedPass, false);
});

test('calibrate is report only: an enforced shared-share ceiling exits 0, and 1 only with --strict', async (t) => {
  const { run } = await import('../src/cli.mjs');
  const { openStore } = await import('../src/store/store.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-calibrate-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const db = openStore(home);
  db.prepare("INSERT INTO nodes (id, kind, started_at) VALUES ('claude-code:s:p', 'prompt', '2026-01-01T00:00:00Z')").run();
  const put = db.prepare(`INSERT INTO prompt_node_aggregates (prompt_id, node_id, view, measure, unit, value, method, coverage, facts, computed_at)
    VALUES ('claude-code:s:p', ?, 'origin', 'tokens.cache_read', 'token', ?, 'apportioned', 'full', 1, '2026-01-01T00:00:00Z')`);
  put.run('claude-code:s:p/main', 600);
  put.run('claude-code:s:p/main/@shared', 400);
  db.close();
  const quiet = { write() {} };
  const stderr = process.stderr.write;
  process.stderr.write = () => true;
  try {
    assert.equal(await run(['calibrate', '--home', home, '--json'], { stdout: quiet, env: {} }), 0);
    assert.equal(await run(['calibrate', '--home', home, '--strict', '--json'], { stdout: quiet, env: {} }), 1);
  } finally { process.stderr.write = stderr; }
});
