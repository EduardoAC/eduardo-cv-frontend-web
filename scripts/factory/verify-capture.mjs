import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolloutRows, snapshot } from './capture-prompt.mjs';
import { canonicalFiles, privateFile } from './execution-store.mjs';

const project = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)));

export function completedCapture(rows, expectedWorkspace, turn) {
  const session = rows.find((row) => row.type === 'session_meta')?.payload;
  assert.ok(typeof session?.cwd === 'string' && typeof session.id === 'string',
    'Native rollout has no session identity or workspace.');
  assert.equal(fs.realpathSync(session.cwd), fs.realpathSync(expectedWorkspace),
    'Native rollout workspace differs from the collector checkout.');
  const completed = rows.findLast((row) => row.type === 'event_msg'
    && row.payload.type === 'task_complete' && (!turn || turn === row.payload.turn_id));
  assert.ok(completed?.payload.turn_id, 'No completed native turn at the requested boundary.');
  const value = snapshot(rows, session.id, completed.payload.turn_id, null);
  assert.ok(value?.own_usage && value.coverage.responses === 'reconciled',
    'Native responses do not reconcile at the recorded cutoff.');
  return { value, session: session.id, turn: completed.payload.turn_id };
}

export function findCapture(store, id) {
  const matches = [...canonicalFiles(path.join(store, 'prompts'))]
    .filter((file) => path.basename(path.dirname(file)).endsWith('-' + id));
  assert.ok(matches.length === 1, `Expected one canonical snapshot, found ${matches.length}.`);
  const record = privateFile(matches[0]);
  assert.ok(record.id === id, 'Canonical snapshot identity differs from the native execution.');
  return record;
}

function verify(manifestFile, mode) {
  const manifest = privateFile(manifestFile);
  const { rollout, initial_turn } = manifest;
  if (mode === '--initial-native-only') assert.ok(initial_turn, 'Missing registered initial turn.');
  const { value, session, turn } = completedCapture(rolloutRows(fs.readFileSync(rollout, 'utf8')),
    project, mode === '--initial-native-only' ? initial_turn : null);
  if (mode !== '--initial-native-only') {
    const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
    let canonical = findCapture(store, value.id);
    if (mode === '--reconcile' && canonical.outcome === 'stop_observed') {
      const result = spawnSync(process.execPath, [fileURLToPath(new URL('./capture-prompt.mjs', import.meta.url))], {
        input: JSON.stringify({ hook_event_name: 'Stop', cwd: project, session_id: session,
          turn_id: turn, transcript_path: rollout }),
        encoding: 'utf8', env: { ...process.env, FACTORY_CAPTURE_SOURCE: 'reconciled' },
      });
      assert.ok(result.status === 0, 'The existing collector could not reconcile the observed Stop snapshot.');
      canonical = findCapture(store, value.id);
    }
    assert.ok(canonical.outcome === 'completed' && canonical.finished_at === value.finished_at,
      'Canonical snapshot has no matching terminal boundary.');
    assert.ok(canonical.coverage.responses === 'reconciled' && canonical.coverage.cutoff === value.coverage.cutoff,
      'Canonical coverage differs from the reconciled native cutoff.');
    assert.deepEqual(canonical.own_usage, value.own_usage);
    assert.deepEqual(canonical.requests.map(({ id }) => id), value.requests.map(({ id }) => id));
  }
  return { feature_id: manifest.feature_id, evidence: mode === '--initial-native-only' ? 'native_rollout' : 'canonical',
    finished_at: value.finished_at, cutoff: value.coverage.cutoff, usage: value.own_usage,
    response_count: value.requests.length, trailing_usage: 'unobservable beyond the recorded native cutoff' };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [manifest, mode] = process.argv.slice(2);
    assert.ok(manifest && [undefined, '--reconcile', '--initial-native-only'].includes(mode),
      'Usage: verify-capture.mjs <private manifest> [--reconcile|--initial-native-only]');
    console.log(JSON.stringify(verify(manifest, mode), null, 2));
  } catch (error) {
    console.error(error.code === 'ERR_ASSERTION' ? error.message : 'Capture verification unavailable.');
    process.exitCode = 1;
  }
}
