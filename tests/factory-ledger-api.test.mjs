import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { initializeLedgerV1 } from '../scripts/factory/ledger-migrations.mjs';
import { digest, openLedger, recordHistory, recordInvocations, recordLive } from '../scripts/factory/evolution-ledger.mjs';
import { cli, fixture } from './fixtures/factory-analytics-ledger.mjs';

async function listen(t, example, token) {
  const access = path.join(example.directory, 'access.json');
  fs.writeFileSync(access, JSON.stringify({ token }), { mode: 0o600 });
  const child = spawn(process.execPath, [cli, 'serve', '0', access], example.options);
  t.after(() => child.kill());
  const port = await new Promise((resolve, reject) => {
    child.once('exit', (code) => reject(Error('API exited before listening with code ' + code)));
    child.once('error', reject);
    child.stdout.once('data', (chunk) => {
      const match = /127\.0\.0\.1:(\d+)/.exec(chunk.toString());
      if (match) resolve(match[1]);
      else reject(Error('API did not announce its loopback port.'));
    });
  });
  return (route, authorized = true) => fetch('http://127.0.0.1:' + port + route,
    { headers: authorized ? { Authorization: 'Bearer ' + token } : {} });
}

test('O02: the authenticated prompt API filters by exact model and rejects ambiguous filters', async (t) => {
  const sample = fixture(t);
  const request = await listen(t, sample, randomBytes(32).toString('hex'));
  assert.equal((await request('/v1/prompts', false)).status, 403);
  const valid = await request('/v1/prompts?reportedModel=example-a&from=2026-06-01');
  assert.equal(valid.status, 200);
  assert.deepEqual((await valid.json()).prompts.map(row => row.id), [sample.rows[1].id, sample.rows[2].id]);
  const detail = await request('/v1/prompts/' + sample.rows[2].id);
  assert.equal((await detail.json()).usage.total_tokens, null);
  assert.equal((await request('/v1/prompts?reportedModel=example-a&reportedModel=example-b')).status, 400);
  assert.equal((await request('/v1/prompts?from=2026-06-02&through=2026-06-01')).status, 400);
  assert.equal((await request('/v1/prompts?from=2026-02-30')).status, 400);
});

test('O02: pagination keeps all prompt identities when page boundaries share a timestamp', async (t) => {
  const sample = fixture(t);
  const db = openLedger(sample.ledger);
  const source = sample.rows[1];
  const ids = Array.from({ length: 104 }, (_, i) => digest(['same-time', i]));
  try {
    for (const id of ids) recordHistory(db, { ...source, id });
  } finally {
    db.close();
  }
  const request = await listen(t, sample, randomBytes(32).toString('hex'));
  const route = '/v1/prompts?from=2026-06-01&through=2026-06-01&reportedModel=example-a';
  const first = await (await request(route)).json();
  const second = await (await request(route + '&offset=' + first.nextOffset)).json();
  assert.equal(first.count, 106);
  assert.equal(first.nextOffset, 100);
  assert.equal(second.nextOffset, null);
  const orderedIds = [...ids, source.id].sort().concat(sample.rows[2].id);
  assert.deepEqual([...first.prompts, ...second.prompts].map(({ id }) => id), orderedIds);
});

test('O13: the backup restores the owner ledger in a fresh location and rejects tampering', (t) => {
  const sample = fixture(t);
  const backup = path.join(sample.directory, 'backup');
  const fresh = path.join(sample.directory, 'fresh');
  const manifest = sample.command('backup', backup);
  assert.equal(manifest.promptCount, 5);
  const restored = sample.command('restore', backup, fresh);
  assert.equal(restored.promptCount, 5);
  const restoredDb = openLedger(fresh, true);
  try {
    assert.equal(restoredDb.prepare('SELECT count(history) AS count FROM prompts').get().count, 4);
    assert.equal(restoredDb.prepare('PRAGMA quick_check').get().quick_check, 'ok');
  } finally {
    restoredDb.close();
  }
  assert.equal(fs.statSync(path.join(fresh, 'evolution.sqlite')).mode & 0o077, 0);
  fs.appendFileSync(path.join(backup, 'evolution.sqlite'), 'fixture change');
  assert.throws(() => sample.command('restore', backup, path.join(sample.directory, 'untrusted')), /checksum/i);
  assert.equal(fs.existsSync(path.join(sample.directory, 'untrusted', 'evolution.sqlite')), false);
});

test('O02: the API exposes bounded recorded invocations and supports version filtering', async (t) => {
  const sample = fixture(t);
  const prompt = sample.rows[1].id;
  const invocations = [
    { id: digest('root-agent'), parent: prompt, kind: 'agent', capability: 'agents/engineering-quality-reviewer', version: 'version-a' },
    { id: digest('nested-tool'), parent: digest('root-agent'), kind: 'tool', capability: 'tools/shell', version: null,
      outcome: 'completed', elapsedMs: 20, estimatedCost: null },
  ];
  const db = openLedger(sample.ledger);
  try {
    const initial = { ...invocations[0], capability: 'agents/unknown', version: null };
    recordInvocations(db, prompt, [initial]);
    recordInvocations(db, prompt, invocations);
    recordInvocations(db, prompt, [initial]);
    assert.throws(() => recordInvocations(db, prompt, [{ ...initial, capability: 'agents/incompatible' }]), /Conflicting/);
  } finally { db.close(); }
  const request = await listen(t, sample, randomBytes(32).toString('hex'));
  const path = '/v1/prompts/' + prompt + '/invocations';
  assert.equal((await request(path, false)).status, 403);
  const body = await (await request(path)).json();
  assert.equal(body.count, 2);
  assert.deepEqual(body.invocations.toSorted((a, b) => a.id.localeCompare(b.id)),
    invocations.toSorted((a, b) => a.id.localeCompare(b.id)));
  assert.equal((await request(path + '?offset=-1')).status, 400);
  const found = await (await request('/v1/prompts?capability=agents%2Fengineering-quality-reviewer&capabilityVersion=version-a')).json();
  assert.deepEqual(found.prompts.map(row => row.id), [prompt]);
});

test('O13: failed v1 upgrade rolls back and an accepted upgrade replays idempotently', (t) => {
  const sample = fixture(t);
  const source = path.join(sample.directory, 'native-v1');
  fs.mkdirSync(source, { mode: 0o700 });
  const file = path.join(source, 'evolution.sqlite');
  fs.closeSync(fs.openSync(file, 'wx', 0o600));
  const legacy = new DatabaseSync(file);
  initializeLedgerV1(legacy);
  recordHistory(legacy, sample.rows[0]);
  recordHistory(legacy, sample.rows[1]);
  legacy.exec('CREATE INDEX prompt_repositoryCommit ON prompts(started)');
  legacy.close();
  const env = { ...sample.options.env, FACTORY_EVOLUTION_ROOT: source };
  const run = (args) => {
    return execFileSync(process.execPath, [cli, ...args], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  };
  assert.throws(() => run(['upgrade']), /prompt_repositoryCommit/);
  const afterFailure = new DatabaseSync(file);
  assert.equal(afterFailure.prepare('PRAGMA user_version').get().user_version, 1);
  assert.equal(afterFailure.prepare("SELECT name FROM sqlite_master WHERE name = 'ledger_migrations'").get(), undefined);
  assert.equal(afterFailure.prepare('SELECT count(*) AS count FROM prompts').get().count, 2);
  afterFailure.exec('DROP INDEX prompt_repositoryCommit');
  afterFailure.close();
  assert.deepEqual(JSON.parse(run(['upgrade'])), JSON.parse(run(['upgrade'])));
  const approved = openLedger(source, true);
  try {
    assert.equal(approved.prepare('PRAGMA quick_check').get().quick_check, 'ok');
    assert.equal(approved.prepare('SELECT count(*) AS count FROM prompts').get().count, 2);
    assert.equal(approved.prepare('SELECT count(*) AS count FROM ledger_migrations').get().count, 1);
  } finally { approved.close(); }
  const preserved = path.join(source, 'pre-migration');
  assert.equal(fs.statSync(preserved).mode & 0o077, 0);
  const copies = fs.readdirSync(preserved).filter(name => /^evolution-v1-.*\.sqlite$/.test(name)).sort();
  assert.ok(copies.length >= 1);
  const copy = path.join(preserved, copies.at(-1));
  assert.equal(fs.statSync(copy).mode & 0o077, 0);
  const restorable = new DatabaseSync(copy, { readOnly: true });
  try {
    assert.equal(restorable.prepare('PRAGMA user_version').get().user_version, 1);
    assert.equal(restorable.prepare('SELECT count(*) AS count FROM prompts').get().count, 2);
  } finally { restorable.close(); }
});

test('O02: terminal history controls both API views while newer live evidence is provisional', async (t) => {
  const sample = fixture(t);
  const source = sample.rows[1];
  const db = openLedger(sample.ledger);
  try {
    recordLive(db, { ...source, started: '2026-06-02T00:02:00.000Z', finished: null,
      cutoff: '2026-06-02T12:00:00.000Z', outcome: 'stop_observed' });
  } finally { db.close(); }
  const request = await listen(t, sample, randomBytes(32).toString('hex'));
  const list = await (await request('/v1/prompts?from=2026-06-01&through=2026-06-01')).json();
  const detail = await (await request('/v1/prompts/' + source.id)).json();
  const summary = list.prompts.find(row => row.id === source.id);
  assert.equal(summary.started, detail.started);
  assert.equal(summary.outcome, 'completed');
  assert.equal(summary.outcome, detail.outcome);
});
