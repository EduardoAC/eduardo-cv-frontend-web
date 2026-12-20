import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadSchema, validate, validateDef } from '../src/contract/validate.mjs';
import { transcript } from './helpers/synthetic.mjs';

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
  assert.deepEqual(status0.result.pending, ['0001_initial.sql', '0002_linear_context.sql']);
  assert.ok(!fs.existsSync(home), 'status creates nothing');
  const init = envelope(aiet(['init', '--home', home, '--json'], { cwd: dir }), 'migrate');
  assert.deepEqual(init.result.applied, ['0001_initial.sql', '0002_linear_context.sql']);
  const again = envelope(aiet(['migrate', '--json'], { cwd: dir, env: { AIET_HOME: home } }), 'migrate');
  assert.deepEqual(again.result.applied, [], 'AIET_HOME selects the same home; migrate is idempotent');
  const status = envelope(aiet(['status', '--json', '--home', home], { cwd: os.tmpdir() }), 'status');
  assert.equal(status.result.schemaVersion, 2);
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

test('hook commands print nothing, on success and on failure', (t) => {
  const dir = sandbox(t);
  const home = path.join(dir, 'home');
  const file = path.join(dir, 'session.jsonl');
  fs.writeFileSync(file, transcript());
  const hook = aiet(['self-cost', 'record', '--home', home, '--transcript', file, '--prompt', 'p1', '--id', 'prompt-1'], { cwd: dir });
  assert.deepEqual([hook.status, hook.stdout, hook.stderr], [0, '', '']);
  const codex = aiet(['self-cost', 'record-instructions', '--home', home, '--client', 'codex', '--requests', '3', '--id', 'prompt-2'], { cwd: dir });
  assert.deepEqual([codex.status, codex.stdout, codex.stderr], [0, '', '']);
  const broken = aiet(['self-cost', 'record', '--home', home, '--transcript', path.join(dir, 'missing.jsonl'), '--prompt', 'p1', '--id', 'x'],
    { cwd: dir });
  assert.deepEqual([broken.status, broken.stdout, broken.stderr], [0, '', ''], 'a failing hook stays silent');
  const errors = JSON.parse(fs.readFileSync(path.join(home, 'hook-errors.json'), 'utf8'));
  assert.equal(errors['self-cost record'].count, 1);
  assert.doesNotMatch(fs.readFileSync(path.join(home, 'telemetry.sqlite')).toString('latin1'), /PRIVATE PROMPT/);
  const show = envelope(aiet(['self-cost', 'show', '--home', home, '--json'], { cwd: dir }), 'selfCost');
  assert.deepEqual(show.result.prompts.map((p) => [p.id, p.client]), [['prompt-1', 'claude-code'], ['prompt-2', 'codex']]);
  const gate = aiet(['gate', '--home', home, '--prompts', '1', '--exclude', 'prompt-2', '--json'], { cwd: dir });
  assert.equal(gate.status, 1, 'a failed gate exits 1');
  assert.ok(envelope(gate, 'gate').result.over.includes('prompt-1:telemetryCalls'));
});
