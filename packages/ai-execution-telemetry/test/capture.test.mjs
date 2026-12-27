import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { estimateTokens, imageTokens } from '../src/adapters/claude-code.mjs';
import { captureSession, claudeIds } from '../src/attribution/capture.mjs';
import { requestShares } from '../src/attribution/drilldown.mjs';
import { retain, writeView } from '../src/attribution/retention.mjs';
import { calibrate, rollup, tree } from '../src/attribution/views.mjs';
import { isBase, isShared, measureRoles } from '../src/contract/measures.mjs';
import { loadSchema, validate } from '../src/contract/validate.mjs';
import { openStore } from '../src/store/store.mjs';
import { rules } from './helpers/synthetic.mjs';
import { appendRest, sessionId, writeSession } from './helpers/session.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const ids = claudeIds(sessionId);
const p1 = ids.prompt('p1');
const p2 = ids.prompt('p2');
const temp = (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-capture-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const capture = (home, transcript) => {
  const db = openStore(home);
  try { return captureSession(db, { transcript, rules, root: os.tmpdir() }); } finally { db.close(); }
};
const digest = (home) => {
  const db = openStore(home, { readOnly: true });
  try {
    return ['SELECT node_id, measure, value, method, coverage, reason FROM facts ORDER BY 1, 2',
      'SELECT prompt_id, node_id, view, measure, value, method, coverage, facts FROM prompt_node_aggregates ORDER BY 1, 2, 3, 4',
      'SELECT request_id, stream, seq, retained_end, read_end, write_1h_end, write_5m_end, input_end, rebuild, shrink, shared FROM request_splits ORDER BY 1',
      'SELECT stream, content_key, kind, origin, added_seq, removed_seq, position, est_size FROM context_segments ORDER BY 1, 2']
      .map((sql) => createHash('sha256').update(JSON.stringify(db.prepare(sql).all())).digest('hex'));
  } finally { db.close(); }
};

test('capture records when each node ran and the model that served each agent', (t) => {
  const dir = temp(t);
  const home = path.join(dir, 'home');
  capture(home, writeSession(dir));
  const db = openStore(home, { readOnly: true });
  try {
    const row = (id) => ({ ...db.prepare('SELECT started_at AS started, finished_at AS finished, model FROM nodes WHERE id = ?').get(id) });
    const at = (s) => `2026-01-01T10:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.000Z`;
    // A tool runs from its tool_use row to the row of its result; the Task tool also spans its subagent.
    assert.deepEqual(row(ids.tool('tel')), { started: at(1), finished: at(30), model: null });
    assert.deepEqual(row(ids.tool('task')), { started: at(1), finished: at(30), model: null });
    // The subagent starts at its first row and ends at its last request, served by its requests' model.
    assert.deepEqual(row(ids.subagent('sub1')), { started: at(2), finished: at(3), model: 'synthetic-model' });
    // The main agent, its prompt and the workflow end at their last request.
    assert.deepEqual(row(`${p1}/main`), { started: at(0), finished: at(31), model: 'synthetic-model' });
    assert.deepEqual([row(p1).started, row(p1).finished], [at(0), at(31)]);
    assert.deepEqual([row(p2).started, row(p2).finished], [at(121), at(123)]);
    assert.equal(row(ids.workflow).finished, at(123));
    const request = row(ids.request('msg-2'));
    assert.equal(request.started, request.finished, 'a request is a point in time');
    // Re-capturing is idempotent: spans never move.
    const before = db.prepare('SELECT id, started_at, finished_at, model FROM nodes ORDER BY id').all();
    db.close();
    capture(home, writeSession(dir));
    const again = openStore(home, { readOnly: true });
    try { assert.deepEqual(again.prepare('SELECT id, started_at, finished_at, model FROM nodes ORDER BY id').all(), before); }
    finally { again.close(); }
  } finally { if (db.isOpen) db.close(); }
});

test('capture reconciles each main agent with its native usage, nests the subagent and conserves every prompt', (t) => {
  const dir = temp(t);
  const home = path.join(dir, 'home');
  const stats = capture(home, writeSession(dir));
  assert.deepEqual([stats.sources, stats.requests], [2, 4]);
  const db = openStore(home, { readOnly: true });
  try {
    const native = Object.fromEntries(rollup(db, { view: 'native' }).groups.map((g) => [g.key, g]));
    // msg-1 streams three rows; the copy with the largest total counts once.
    assert.deepEqual(['uncached', 'cache_write', 'cache_read', 'output', 'reasoning'].map((k) => native[`${p1}/main`][k]), [8, 6_900, 6_005, 190, 40]);
    assert.equal(native[`${p2}/main`].reasoning, null, 'reasoning is null unless every request reports it');
    // The subagent nests under the Task tool that spawned it, inside prompt p1's scope.
    const agent = ids.subagent('sub1');
    assert.equal(db.prepare('SELECT parent_id FROM nodes WHERE id = ?').get(agent).parent_id, ids.tool('task'));
    const scope = (node) => Object.fromEntries(db.prepare("SELECT measure, value FROM prompt_node_aggregates WHERE prompt_id = ? AND node_id = ? AND view = 'scope'")
      .all(p1, node).map((r) => [r.measure, r.value]));
    assert.equal(scope(ids.tool('task'))['tokens.cache_write.1h'], 3_000);
    assert.equal(scope(p1)['tokens.cache_write.1h'], 9_900, 'the prompt includes its subagent');
    // Conservation: per prompt and measure, origin shares sum to the native totals of its requests.
    for (const prompt of [p1, p2]) {
      const sums = (view, node) => Object.fromEntries(db.prepare(`SELECT measure, sum(value) AS v FROM prompt_node_aggregates
        WHERE prompt_id = ? AND view = ? ${node ? 'AND node_id = ?' : ''} GROUP BY measure`)
        .all(...[prompt, view, node].filter(Boolean)).filter((r) => isBase(r.measure)).map((r) => [r.measure, r.v]));
      assert.deepEqual(sums('origin'), sums('scope', prompt), `conservation ${prompt}`);
    }
    // Every drill-down sums exactly to its request's native counters; nothing per request x segment is stored.
    for (const { request_id: id } of db.prepare('SELECT request_id FROM request_splits').all()) {
      const drill = requestShares(db, id);
      const facts = Object.fromEntries(db.prepare('SELECT measure, value FROM facts WHERE node_id = ?').all(id)
        .filter((r) => isShared(r.measure)).map((r) => [r.measure, r.value]));
      const totals = {};
      for (const s of drill.shares) totals[s.measure] = (totals[s.measure] ?? 0) + s.value;
      assert.deepEqual(totals, facts, `drill-down ${id}`);
    }
    // The compaction is detected and the summary is charged to the agent, not shared.
    assert.equal(db.prepare("SELECT count(*) AS n FROM request_splits WHERE shrink = 'compaction'").get().n, 1);
    const telemetry = rollup(db, { by: 'tool', tag: 'telemetry' });
    assert.deepEqual(telemetry.groups.map((g) => g.key), ['Bash']);
    assert.ok(telemetry.total.output > 0 && telemetry.total.cache_write > 0);
    const view = tree(db, 'p1');
    assert.equal(view.tree.scope.total, view.tree.children.find((c) => c.kind === 'agent').scope.total);
    assert.ok(calibrate(db).shared.max <= 0.15, 'shared ceiling');
  } finally { db.close(); }
});

test('a full rollup sums base measures only and never double counts a subset', (t) => {
  const dir = temp(t);
  const home = path.join(dir, 'home');
  capture(home, writeSession(dir));
  const db = openStore(home, { readOnly: true });
  try {
    const sum = (rows, keep) => rows.filter((r) => keep(r.measure) && measureRoles[r.measure].unit === 'token').reduce((t, r) => t + (r.value ?? 0), 0);
    const native = db.prepare("SELECT f.measure, f.value FROM facts f JOIN nodes n ON n.id = f.node_id AND n.kind = 'request'").all();
    const origin = db.prepare("SELECT measure, value FROM prompt_node_aggregates WHERE view = 'origin'").all();
    assert.ok(sum(native, (m) => !isBase(m)) > 0, 'the session stores subsets (TTL parts, reasoning)');
    assert.equal(rollup(db, { view: 'native' }).total.total, sum(native, isBase));
    assert.equal(rollup(db, { by: 'prompt' }).total.total, sum(origin, isBase));
    assert.equal(rollup(db, { by: 'kind' }).total.total, sum(native, isBase), 'origin conserves the native base totals');
    assert.ok(rollup(db, { by: 'prompt' }).total.total < sum(origin, () => true), 'subsets are excluded');
  } finally { db.close(); }
});

test('the native rollup counts requests under the same --since and --prompt filter as its facts', (t) => {
  const dir = temp(t);
  const home = path.join(dir, 'home');
  capture(home, writeSession(dir));
  const db = openStore(home, { readOnly: true });
  try {
    const count = (result) => result.groups.reduce((n, g) => n + g.requests, 0);
    const all = db.prepare("SELECT parent_id, started_at FROM nodes WHERE kind = 'request' ORDER BY started_at").all();
    assert.equal(count(rollup(db, { view: 'native' })), all.length);
    const since = all.at(-1).started_at;
    assert.equal(count(rollup(db, { view: 'native', since })), all.filter((r) => r.started_at >= since).length);
    assert.equal(count(rollup(db, { view: 'native', since: '9999-01-01' })), 0);
    assert.equal(count(rollup(db, { view: 'native', prompt: p2 })), all.filter((r) => r.parent_id === `${p2}/main`).length);
    assert.ok(count(rollup(db, { view: 'native', prompt: p2 })) < all.length);
  } finally { db.close(); }
});

test('incremental capture from a checkpoint equals a full capture', (t) => {
  const dir = temp(t);
  const partial = path.join(dir, 'a');
  fs.mkdirSync(partial);
  const main = writeSession(partial, { upTo: 6 });
  capture(path.join(dir, 'inc'), main);
  appendRest(main, 6);
  const again = capture(path.join(dir, 'inc'), main);
  assert.equal(again.requests, 2, 'only the new requests are indexed');
  assert.equal(capture(path.join(dir, 'inc'), main).skipped, 2, 'nothing new, nothing read');
  const full = path.join(dir, 'b');
  fs.mkdirSync(full);
  capture(path.join(dir, 'full'), writeSession(full));
  // Checkpoint paths differ between the two copies; everything indexed is identical.
  assert.deepEqual(digest(path.join(dir, 'inc')), digest(path.join(dir, 'full')));
});

test('the capture hook prints nothing; tree, rollup and calibrate follow the CLI contract', (t) => {
  const dir = temp(t);
  const home = path.join(dir, 'home');
  const main = writeSession(dir);
  const run = (args) => spawnSync(process.execPath, [cli, ...args, '--home', home], { cwd: dir, encoding: 'utf8', env: { ...process.env, AIET_HOME: '' } });
  const hook = run(['capture', '--transcript', main]);
  assert.deepEqual([hook.status, hook.stdout, hook.stderr], [0, '', '']);
  const schema = loadSchema('cli');
  for (const args of [['tree', '--prompt', 'p1'], ['rollup', '--by', 'skill'], ['rollup', '--view', 'native', '--by', 'agent'], ['calibrate']]) {
    const out = run([...args, '--json']);
    const doc = JSON.parse(out.stdout);
    assert.deepEqual(validate(schema, doc), [], args.join(' '));
    assert.ok(out.stdout.length < 200_000);
  }
  // Calibration is report only: over the target (or without steps) it warns and still exits 0.
  const calibration = JSON.parse(run(['calibrate', '--json']).stdout).result;
  const plain = run(['calibrate', '--since', '9999-01-01']);
  assert.deepEqual([plain.status, /Warning: calibration no_steps/.test(plain.stderr)], [0, true]);
  assert.equal(typeof calibration.withinTarget, 'boolean');
  assert.ok(Array.isArray(calibration.warnings) && !('pass' in calibration));
  // --strict exits 1 only for a prompt over an enforced shared-share ceiling; this session has none.
  assert.equal(run(['calibrate', '--strict']).status, calibration.sharedPass ? 0 : 1);
  const text = run(['rollup', '--by', 'tool']).stdout.trim().split('\n');
  assert.ok(text.length <= 50, 'rollup text stays within 50 lines');
  assert.doesNotMatch(fs.readFileSync(path.join(home, 'telemetry.sqlite')).toString('latin1'), /FIRST PROMPT|telemetry output|review result/);
});

test('token estimates follow the content: symbols and digits cost more than prose, images by size', () => {
  assert.ok(estimateTokens('{"a":[1,2,3]}') > estimateTokens('a word list'));
  const png = Buffer.alloc(32);
  png.writeUInt32BE(0x89504e47, 0);
  png.writeUInt32BE(1000, 16);
  png.writeUInt32BE(500, 20);
  assert.equal(imageTokens({ source: { data: png.toString('base64') } }, 1600), Math.ceil(1000 * 500 / 750));
  assert.equal(imageTokens({ source: { data: 'AAAA' } }, 1600), 1600, 'unknown formats fall back');
});

test('retention keeps whichever is larger: the newest 50 views or the last 14 days; other files stay', (t) => {
  const dir = temp(t);
  const day = 86_400_000;
  const now = 1_800_000_000_000;
  const make = (at) => { for (const ext of ['json', 'html']) fs.writeFileSync(path.join(dir, `p-${at}.${ext}`), '{}'); };
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'kept');
  // 60 views inside 14 days: all 60 kept (the age arm keeps more).
  for (let i = 0; i < 60; i++) make(now - i * 3_600_000);
  assert.equal(retain(dir, { now }), 0);
  // 10 more views older than 14 days: the count arm (50) is smaller than the age arm (60), so the old ones go.
  for (let i = 0; i < 10; i++) make(now - 20 * day - i);
  assert.equal(retain(dir, { now }), 10);
  // Few views spread over months: the count arm keeps all of them.
  const sparse = path.join(dir, 'sparse');
  fs.mkdirSync(sparse);
  for (let i = 0; i < 20; i++) for (const ext of ['json', 'html']) fs.writeFileSync(path.join(sparse, `p-${now - i * 10 * day}.${ext}`), '{}');
  assert.equal(retain(sparse, { now }), 0);
  assert.ok(fs.existsSync(path.join(dir, 'notes.txt')));
  const written = writeView(path.join(dir, 'views'), { prompt: 'x', metrics: {}, tree: { id: 'x', kind: 'prompt', scope: { total: 0, cache_read: 0, cache_write: 0, uncached: 0, output: 0 }, origin: {}, children: [] } }, { now });
  assert.ok(fs.existsSync(written.json) && fs.existsSync(written.html));
});

test('instruction snapshots: what applied when the prompt ran, from Git history on backfill and the files on a live capture', async (t) => {
  const { loadSnapshot } = await import('../src/attribution/instructions.mjs');
  const { promptSelfCost } = await import('../src/gate.mjs');
  const dir = temp(t);
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  const git = (args, date) => spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8',
    env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date, GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@example.invalid', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@example.invalid' } });
  git(['init', '-q']);
  const old = 'the telemetry hook writes a long summary of every request\n';
  fs.writeFileSync(path.join(repo, 'AGENTS.md'), `intro\n${old}`);
  git(['add', 'AGENTS.md']); git(['commit', '-qm', 'one'], '2025-12-31T00:00:00Z');
  fs.writeFileSync(path.join(repo, 'AGENTS.md'), 'intro\nthe telemetry hook logs\n');
  git(['add', 'AGENTS.md']); git(['commit', '-qm', 'two'], '2026-01-02T00:00:00Z');
  fs.mkdirSync(path.join(dir, 'transcripts'));
  const transcript = writeSession(path.join(dir, 'transcripts'));
  const run = (home, root, options) => { const db = openStore(home); try { captureSession(db, { transcript, rules, root, ...options }); return loadSnapshot(db, p1); } finally { db.close(); } };
  // Backfill: the prompt (2026-01-01) ran under the first commit's line, not today's file.
  const [history] = run(path.join(dir, 'h1'), repo, { history: true });
  assert.deepEqual([history.source, history.bytes, history.lines], ['git', Buffer.byteLength(old), 1]);
  // A live capture of a recent prompt reads the file as it is; a re-index keeps the first snapshot.
  const at = () => '2026-01-01T10:05:00.000Z';
  const [live] = run(path.join(dir, 'h2'), repo, { now: at });
  assert.deepEqual([live.source, live.bytes], ['capture', Buffer.byteLength('the telemetry hook logs\n')]);
  assert.deepEqual(run(path.join(dir, 'h2'), repo, { history: true, reset: true, now: at })[0].source, 'capture');
  // Outside Git: unresolved, and the self-cost view reports partial coverage with the reason.
  const plain = path.join(dir, 'plain');
  fs.mkdirSync(plain);
  const [none] = run(path.join(dir, 'h3'), plain, { history: true });
  assert.deepEqual([none.source, none.bytes, none.reason], ['unresolved', null, 'git_unavailable']);
  const db = openStore(path.join(dir, 'h3'), { readOnly: true });
  try { const cost = promptSelfCost(db, p1, rules, { root: plain }); assert.deepEqual([cost.coverage, cost.reason], ['partial', 'instructions_unresolved']); }
  finally { db.close(); }
});
