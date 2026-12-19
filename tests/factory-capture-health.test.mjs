import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { captureHealth } from '../scripts/factory/capture-health.mjs';
import { openLedger, recordLive } from '../scripts/factory/evolution-ledger.mjs';

const launcher = fileURLToPath(new URL('../scripts/factory/run-node.sh', import.meta.url));
const temp = (t) => {
  const directory = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'factory-health-')));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
};

// An isolated checkout layout: the launcher resolves the repository root from its own location.
function checkout(t, nvmrc = '24.12.0') {
  const root = temp(t);
  fs.mkdirSync(path.join(root, 'scripts', 'factory'), { recursive: true });
  fs.copyFileSync(launcher, path.join(root, 'scripts', 'factory', 'run-node.sh'));
  fs.writeFileSync(path.join(root, '.nvmrc'), nvmrc + '\n');
  fs.writeFileSync(path.join(root, 'scripts', 'factory', 'target.mjs'), 'process.stdout.write("ran:" + process.argv.slice(2).join(","));\n');
  const home = path.join(root, 'home');
  const state = path.join(root, 'state');
  const bin = path.join(root, 'bin');
  fs.mkdirSync(home);
  fs.mkdirSync(bin);
  return { root, home, state, bin, log: path.join(root, 'calls.log') };
}

// A logging wrapper standing in for a Node binary: real Node 24, or a stub that fails the probe like Node 18.
function fakeNode(file, log, real = true) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, real
    ? `#!/bin/sh\necho "$1" >> "${log}"\nexec "${process.execPath}" "$@"\n`
    : `#!/bin/sh\necho "old $1" >> "${log}"\nexit 1\n`, { mode: 0o755 });
  return file;
}

function run(layout, env = {}) {
  return spawnSync('/bin/sh', [path.join(layout.root, 'scripts', 'factory', 'run-node.sh'), 'scripts/factory/target.mjs', 'a'], {
    env: { PATH: layout.bin + ':/usr/bin:/bin', HOME: layout.home, FACTORY_TELEMETRY_ROOT: layout.state, ...env },
    encoding: 'utf8',
  });
}
const probes = (layout) => fs.existsSync(layout.log)
  ? fs.readFileSync(layout.log, 'utf8').split('\n').filter(line => line === '-e').length : 0;

test('launcher: only an old Node is available, so it counts the failure privately and exits 0', (t) => {
  const layout = checkout(t);
  fakeNode(path.join(layout.bin, 'node'), layout.log, false);
  const result = run(layout);
  assert.equal(result.status, 0);
  assert.equal(result.stdout, '');
  const errors = fs.readFileSync(path.join(layout.state, 'capture-errors.log'), 'utf8');
  assert.match(errors, /node-unavailable launcher\n$/);
  assert.equal(fs.statSync(path.join(layout.state, 'capture-errors.log')).mode & 0o077, 0);
});

test('launcher: FACTORY_NODE, then the .nvmrc version, then PATH', (t) => {
  const layout = checkout(t);
  const pathNode = fakeNode(path.join(layout.bin, 'node'), layout.log);
  const nvmNode = fakeNode(path.join(layout.home, '.nvm', 'versions', 'node', 'v24.12.0', 'bin', 'node'), layout.log);
  const explicit = fakeNode(path.join(layout.root, 'explicit', 'node'), layout.log);
  const cached = () => fs.readFileSync(path.join(layout.state, 'node-resolution'), 'utf8').split('\t')[1];
  assert.equal(run(layout, { FACTORY_NODE: explicit }).stdout, 'ran:a');
  assert.equal(cached(), explicit);
  assert.equal(run(layout).stdout, 'ran:a');
  assert.equal(cached(), nvmNode);
  fs.rmSync(path.join(layout.home, '.nvm'), { recursive: true });
  assert.equal(run(layout).stdout, 'ran:a');
  assert.equal(cached(), pathNode);
  assert.equal(fs.statSync(path.join(layout.state, 'node-resolution')).mode & 0o077, 0);
});

test('launcher: a cache hit starts no probe; a changed .nvmrc or binary mtime re-probes', (t) => {
  const layout = checkout(t);
  const node = fakeNode(path.join(layout.home, '.nvm', 'versions', 'node', 'v24.12.0', 'bin', 'node'), layout.log);
  assert.equal(run(layout).stdout, 'ran:a');
  assert.equal(probes(layout), 1);
  for (let i = 0; i < 3; i++) assert.equal(run(layout).stdout, 'ran:a');
  assert.equal(probes(layout), 1, 'cache hits must not start a probe');
  const later = new Date(Date.now() + 60_000);
  fs.utimesSync(node, later, later);
  assert.equal(run(layout).stdout, 'ran:a');
  assert.equal(probes(layout), 2, 'a changed binary mtime re-probes');
  fakeNode(path.join(layout.home, '.nvm', 'versions', 'node', 'v24.13.0', 'bin', 'node'), layout.log);
  fs.writeFileSync(path.join(layout.root, '.nvmrc'), '24.13.0\n');
  assert.equal(run(layout).stdout, 'ran:a');
  assert.equal(probes(layout), 3, 'a changed .nvmrc version re-probes');
  fs.rmSync(path.join(layout.home, '.nvm', 'versions', 'node', 'v24.13.0'), { recursive: true });
  fakeNode(path.join(layout.bin, 'node'), layout.log);
  assert.equal(run(layout).stdout, 'ran:a', 'a missing cached binary re-resolves');
  assert.equal(probes(layout), 4);
});

// Health: hooks exit 0, so the health check must refuse silent loss.
const promptId = (session, turn) => createHash('sha256').update(JSON.stringify([session, turn])).digest('hex');

function health(t) {
  const root = temp(t);
  const project = path.join(root, 'project');
  const store = path.join(root, 'store');
  const codexHome = path.join(root, 'codex');
  fs.mkdirSync(project);
  fs.mkdirSync(path.join(codexHome, 'sessions', '2026', '12', '19'), { recursive: true });
  openLedger(path.join(store, 'evolution')).close();
  const session = '00000000-1234-1234-1234-123456789abc';
  const rollout = (turns) => {
    const rows = [{ type: 'session_meta', timestamp: '2026-12-19T10:00:00.000Z', payload: { id: session, cwd: project } }];
    for (const { turn, started, finished } of turns) {
      rows.push({ type: 'event_msg', timestamp: started, payload: { type: 'task_started', turn_id: turn } });
      if (finished) rows.push({ type: 'event_msg', timestamp: finished, payload: { type: 'task_complete', turn_id: turn } });
    }
    fs.writeFileSync(path.join(codexHome, 'sessions', '2026', '12', '19', `rollout-2026-12-19T10-00-00-${session}.jsonl`),
      rows.map(row => JSON.stringify(row)).join('\n') + '\n');
  };
  const capture = (turn, outcome) => {
    const db = openLedger(path.join(store, 'evolution'));
    try {
      recordLive(db, { id: promptId(session, turn), workflow: promptId('workflow', session), started: '2026-12-19T10:01:00.000Z',
        cutoff: '2026-12-19T10:01:05.000Z', finished: outcome === 'completed' ? '2026-12-19T10:01:05.000Z' : null,
        outcome, provider: 'codex', usage: {} });
    } finally { db.close(); }
  };
  const check = (options = {}) => captureHealth({ store, codexHome, project, since: Date.parse('2026-12-19T09:00:00Z'),
    now: Date.parse('2026-12-19T12:00:00Z'), ...options });
  return { store, rollout, capture, check };
}

test('health: a native turn without a captured prompt fails even though every hook exited 0', (t) => {
  const h = health(t);
  h.rollout([{ turn: 'turn-1', started: '2026-12-19T10:01:00.000Z', finished: '2026-12-19T10:01:05.000Z' },
    { turn: 'turn-2', started: '2026-12-19T10:02:00.000Z', finished: '2026-12-19T10:02:05.000Z' }]);
  h.capture('turn-1', 'completed');
  const result = h.check();
  assert.equal(result.healthy, false);
  assert.equal(result.nativeTurns, 2);
  assert.equal(result.missingCaptures, 1);
  h.capture('turn-2', 'completed');
  assert.equal(h.check().healthy, true);
});

test('health: a rising private failure counter fails until the owner accepts a new watermark', (t) => {
  const h = health(t);
  h.rollout([]);
  assert.equal(h.check().healthy, true);
  fs.appendFileSync(path.join(h.store, 'capture-errors.log'), '2026-12-19T10:00:00Z node-unavailable launcher\n');
  const result = h.check();
  assert.equal(result.healthy, false);
  assert.equal(result.newCaptureErrors, 1);
  assert.equal(h.check({ acceptedErrors: 1 }).healthy, true);
});

test('health: a completed turn left at stop_observed fails until it is reconciled once', (t) => {
  const h = health(t);
  h.rollout([{ turn: 'turn-1', started: '2026-12-19T10:01:00.000Z', finished: '2026-12-19T10:01:05.000Z' }]);
  h.capture('turn-1', 'stop_observed');
  assert.equal(h.check().awaitingReconciliation, 1);
  let calls = 0;
  const result = h.check({ reconcile: () => { calls++; h.capture('turn-1', 'completed'); } });
  assert.equal(calls, 1);
  assert.equal(result.reconciled, 1);
  assert.equal(result.healthy, true);
});

test('health: a turn still inside the grace window is not yet judged', (t) => {
  const h = health(t);
  h.rollout([{ turn: 'turn-1', started: '2026-12-19T11:59:30.000Z', finished: null }]);
  assert.equal(h.check().nativeTurns, 0);
});

test('capture failure exits 0 and is counted, so the agent is never blocked', (t) => {
  const store = temp(t);
  const collector = fileURLToPath(new URL('../scripts/factory/capture-prompt.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [collector], { input: 'not json', encoding: 'utf8',
    env: { ...process.env, FACTORY_TELEMETRY_ROOT: store } });
  assert.equal(result.status, 0);
  assert.match(fs.readFileSync(path.join(store, 'capture-errors.log'), 'utf8'), /capture-failed codex\n$/);
});
