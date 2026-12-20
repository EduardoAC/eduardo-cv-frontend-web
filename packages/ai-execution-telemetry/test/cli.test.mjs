import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadSchema, validate, validateDef } from '../src/contract/validate.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const schema = loadSchema('cli');
const aiet = (args, { cwd, env = {} } = {}) => spawnSync(process.execPath, [cli, ...args],
  { cwd, encoding: 'utf8', env: { ...process.env, AIET_HOME: '', ...env } });

export function sandbox(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-cli-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const envelope = (run, def) => {
  const doc = JSON.parse(run.stdout);
  assert.deepEqual(validate(schema, doc), []);
  if (def && doc.ok) assert.deepEqual(validateDef(schema, def, doc.result), []);
  return doc;
};

test('init, migrate and status follow the CLI contract from any directory', (t) => {
  const dir = sandbox(t);
  const home = path.join(dir, 'home');
  const status0 = envelope(aiet(['status', '--home', home, '--json'], { cwd: dir }), 'status');
  assert.equal(status0.result.exists, false);
  assert.deepEqual(status0.result.pending, ['0001_initial.sql']);
  assert.ok(!fs.existsSync(home), 'status creates nothing');
  const init = envelope(aiet(['init', '--home', home, '--json'], { cwd: dir }), 'migrate');
  assert.deepEqual(init.result.applied, ['0001_initial.sql']);
  const again = envelope(aiet(['migrate', '--json'], { cwd: dir, env: { AIET_HOME: home } }), 'migrate');
  assert.deepEqual(again.result.applied, [], 'AIET_HOME selects the same home; migrate is idempotent');
  const status = envelope(aiet(['status', '--json', '--home', home], { cwd: os.tmpdir() }), 'status');
  assert.equal(status.result.schemaVersion, 1);
  assert.equal(status.result.rows.self_cost, 0);
});

test('the project file sets the home after --home and AIET_HOME', (t) => {
  const dir = sandbox(t);
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 0, home: 'store' }));
  fs.mkdirSync(path.join(dir, 'nested'));
  const status = envelope(aiet(['status', '--json'], { cwd: path.join(dir, 'nested') }), 'status');
  assert.equal(status.result.home, path.join(dir, 'store'));
  assert.equal(status.result.project, path.join(dir, '.ai-execution-telemetry.json'));
  const flagged = envelope(aiet(['status', '--json', '--home', path.join(dir, 'other')], { cwd: dir }), 'status');
  assert.equal(flagged.result.home, path.join(dir, 'other'));
});

test('usage and config errors exit 2 and 3 with an error envelope', (t) => {
  const dir = sandbox(t);
  const usage = aiet(['nope', '--json'], { cwd: dir });
  assert.equal(usage.status, 2);
  assert.equal(envelope(usage).error.code, 'usage');
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 0, unknown: true }));
  const config = aiet(['status', '--json'], { cwd: dir });
  assert.equal(config.status, 3);
  assert.equal(envelope(config).error.code, 'config');
});
