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
  assert.deepEqual(status0.result.pending, ['0001_initial.sql', '0002_linear_context.sql', '0003_instruction_snapshots.sql']);
  assert.ok(!fs.existsSync(home), 'status creates nothing');
  const init = envelope(aiet(['init', '--home', home, '--json'], { cwd: dir }), 'migrate');
  assert.deepEqual(init.result.applied, ['0001_initial.sql', '0002_linear_context.sql', '0003_instruction_snapshots.sql']);
  const again = envelope(aiet(['migrate', '--json'], { cwd: dir, env: { AIET_HOME: home } }), 'migrate');
  assert.deepEqual(again.result.applied, [], 'AIET_HOME selects the same home; migrate is idempotent');
  const status = envelope(aiet(['status', '--json', '--home', home], { cwd: os.tmpdir() }), 'status');
  assert.equal(status.result.schemaVersion, 3);
  assert.equal(status.result.rows.self_cost, 0);
});

test('the project file sets the home after --home and AIET_HOME', (t) => {
  const dir = sandbox(t);
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 1, home: 'store' }));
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
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 1, unknown: true }));
  const config = aiet(['status', '--json'], { cwd: dir });
  assert.equal(config.status, 3);
  assert.equal(envelope(config).error.code, 'config');
});

test('hook commands print nothing, on success and on failure; self-cost and the gate read the engine', (t) => {
  const dir = sandbox(t);
  const home = path.join(dir, 'home');
  const file = path.join(dir, 'session.jsonl');
  fs.writeFileSync(file, transcript());
  const hook = aiet(['capture', '--home', home, '--transcript', file], { cwd: dir });
  assert.deepEqual([hook.status, hook.stdout, hook.stderr], [0, '', '']);
  const broken = aiet(['capture', '--home', home, '--transcript', path.join(dir, 'missing.jsonl')], { cwd: dir });
  assert.deepEqual([broken.status, broken.stdout, broken.stderr], [0, '', ''], 'a failing hook stays silent');
  const retired = aiet(['self-cost', 'record', '--home', home, '--transcript', file, '--prompt', 'p1', '--id', 'x'], { cwd: dir });
  assert.deepEqual([retired.status, retired.stdout, retired.stderr], [0, '', ''], 'the retired recorder is a silent no-op');
  const errors = JSON.parse(fs.readFileSync(path.join(home, 'hook-errors.json'), 'utf8'));
  assert.deepEqual([errors['capture --home'].count, /retired/.test(errors['self-cost record'].message)], [1, true]);
  assert.doesNotMatch(fs.readFileSync(path.join(home, 'telemetry.sqlite')).toString('latin1'), /PRIVATE PROMPT/);
  const cost = envelope(aiet(['self-cost', 'prompt', '--prompt', 'p1', '--home', home, '--json'], { cwd: dir }), 'selfCost');
  assert.deepEqual([cost.result.cost.telemetryCalls, cost.result.cost.estimator], [1, 'context/1']);
  const unconfigured = aiet(['gate', '--home', home, '--json'], { cwd: dir });
  assert.equal(envelope(unconfigured).error.code, 'config', 'gate limits are project-only');
  assert.equal(unconfigured.status, 2, 'no gate limits is a usage error');
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 1,
    gate: { prompts: 5, telemetryCalls: 0, cacheReadPerRequest: 50, cache_write: 200, output: 0, uncached: 0 } }));
  const gate = aiet(['gate', '--home', home, '--prompts', '1', '--exclude', 'p2', '--json'], { cwd: dir });
  assert.equal(gate.status, 1, 'a failed gate exits 1');
  assert.ok(envelope(gate, 'gate').result.over.includes('p1:telemetryCalls'));
});

test('a host script gets the capture stats with --json; hook errors land in the resolved home', (t) => {
  const dir = sandbox(t);
  const file = path.join(dir, 'session.jsonl');
  fs.writeFileSync(file, transcript());
  const home = path.join(dir, 'home');
  const captured = aiet(['capture', '--home', home, '--transcript', file, '--json'], { cwd: dir });
  assert.equal(captured.status, 0);
  assert.ok(JSON.parse(captured.stdout).result.requests > 0);
  // The project file's home is used when neither --home nor AIET_HOME is set, also when the hook fails.
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 1, home: 'project-home' }));
  const env = { ...process.env };
  delete env.AIET_HOME;
  const failed = aiet(['capture', '--transcript', path.join(dir, 'missing.jsonl'), '--json'], { cwd: dir, env });
  assert.equal(failed.status, 0);
  assert.equal(envelope(failed).error.code, 'hook');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'project-home', 'hook-errors.json'), 'utf8'))['capture --transcript'].count, 1);
});

test('rollup --view native groups by agent only: other --by values exit 2, prompts are counted', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-native-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const home = path.join(dir, 'store');
  envelope(aiet(['init', '--home', home, '--json'], { cwd: dir }), 'migrate');
  const refused = aiet(['rollup', '--view', 'native', '--by', 'tool', '--home', home, '--json'], { cwd: dir });
  assert.equal(refused.status, 2);
  assert.equal(JSON.parse(refused.stdout).error.code, 'usage');
  const native = envelope(aiet(['rollup', '--view', 'native', '--home', home, '--json'], { cwd: dir }));
  assert.equal(native.result.by, 'agent');
  assert.equal(native.result.prompts, 0);
  const text = aiet(['rollup', '--view', 'native', '--home', home], { cwd: dir });
  assert.doesNotMatch(text.stdout, /null prompts/);
});
