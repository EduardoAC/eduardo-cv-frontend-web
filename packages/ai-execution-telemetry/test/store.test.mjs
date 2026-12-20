import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { databasePath, listMigrations, migrate, openStore, rowCounts, schemaState } from '../src/store/store.mjs';

const tempHome = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-store-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'home');
};

test('migrations are numbered, additive and locked', () => {
  const files = listMigrations();
  assert.equal(files[0].name, '0001_initial.sql');
  files.forEach((file, i) => assert.equal(file.version, i + 1));
  const lock = JSON.parse(fs.readFileSync(new URL('../contract/migrations.lock.json', import.meta.url), 'utf8'));
  for (const file of files) assert.equal(lock[file.name], file.sha256, `${file.name} matches its lock`);
});

test('openStore creates an owner-only WAL store with every table, idempotently', (t) => {
  const home = tempHome(t);
  assert.equal(openStore(home, { readOnly: true }), null, 'a read-only open creates nothing');
  assert.ok(!fs.existsSync(home));
  const db = openStore(home);
  try {
    assert.deepEqual(Object.keys(rowCounts(db)).sort(), ['context_segments', 'facts', 'index_checkpoints', 'instruction_snapshots', 'node_aggregates', 'nodes',
      'prompt_node_aggregates', 'request_splits', 'schema_migrations', 'segments', 'self_cost', 'self_cost_facts']);
    assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode, 'wal');
    assert.deepEqual(migrate(db), [], 'a second migrate applies nothing');
    assert.equal(schemaState(db).version, listMigrations().length);
  } finally { db.close(); }
  assert.equal(fs.statSync(home).mode & 0o077, 0);
  assert.equal(fs.statSync(databasePath(home)).mode & 0o077, 0);
});

test('facts enforce the contract: methods, null iff coverage none, reason iff not full', (t) => {
  const db = openStore(tempHome(t));
  try {
    db.prepare("INSERT INTO nodes (id, kind) VALUES ('r1', 'request')").run();
    const insert = db.prepare('INSERT INTO facts (node_id, measure, unit, value, method, coverage, reason) VALUES (?, ?, ?, ?, ?, ?, ?)');
    insert.run('r1', 'tokens.output', 'token', 30, 'native', 'full', null);
    insert.run('r1', 'tokens.reasoning', 'token', null, 'native', 'none', 'reasoning_not_reported');
    assert.throws(() => insert.run('r1', 'tokens.uncached', 'token', 1, 'guess', 'full', null));
    assert.throws(() => insert.run('r1', 'tokens.cache_read', 'token', null, 'native', 'full', null));
    assert.throws(() => insert.run('r1', 'tokens.cache_write.5m', 'token', 5, 'estimate', 'partial', null));
    assert.throws(() => insert.run('missing', 'tokens.output', 'token', 1, 'native', 'full', null), 'foreign keys are on');
  } finally { db.close(); }
});

test('0002 stores segments once per (stream, content_key) and requests only as split offsets', (t) => {
  const db = openStore(tempHome(t));
  try {
    db.exec("INSERT INTO nodes (id, kind) VALUES ('p', 'prompt'), ('r1', 'request')");
    const segment = db.prepare(`INSERT INTO context_segments (stream, content_key, kind, origin, added_request, added_seq, position, est_size)
      VALUES ('main', ?, 'user', 'p', 'r1', 1, ?, 10)`);
    segment.run('s:u1', 0);
    assert.throws(() => segment.run('s:u1', 1), 'one row per (stream, content_key)');
    const split = db.prepare(`INSERT INTO request_splits (request_id, prompt_id, stream, seq, retained_end, read_end, write_1h_end,
      write_5m_end, input_end, output, ttl_reported) VALUES ('r1', 'p', 'main', 1, 0, ?, ?, ?, ?, 5, 1)`);
    assert.throws(() => split.run(10, 5, 5, 10), 'offsets are ordered');
    split.run(0, 0, 10, 10);
    assert.equal(db.prepare('SELECT count(*) AS n FROM index_checkpoints WHERE state IS NULL').get().n, 0);
  } finally { db.close(); }
});

test('a changed applied migration blocks migrate', (t) => {
  const db = openStore(tempHome(t));
  try {
    db.prepare("UPDATE schema_migrations SET sha256 = 'x' WHERE version = 1").run();
    assert.deepEqual(schemaState(db).changed, ['0001_initial.sql']);
    assert.throws(() => migrate(db), /changed/);
  } finally { db.close(); }
});
