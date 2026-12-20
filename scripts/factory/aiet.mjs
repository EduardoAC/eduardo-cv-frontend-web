// The ai-execution-telemetry CLI, run as its own process. Repo code calls the CLI only: it never imports the
// package's src/ or opens telemetry.sqlite. The bin comes from the package manifest; every call passes the
// home and the project explicitly, so the CLI's lookup order never falls through to a default.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const packageDir = new URL('../../packages/ai-execution-telemetry/', import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL('package.json', packageDir), 'utf8'));
export const aietBin = fileURLToPath(new URL(manifest.bin.aiet, packageDir));
export const projectRoot = fileURLToPath(new URL('../../', import.meta.url));

const scoped = (args, { home, project = projectRoot }) => [aietBin, ...args, '--home', home, '--project', project];

// Run a command with --json and return its envelope. A missing or unparsable envelope is a runtime error.
export function aiet(args, { home, project, timeout = 60_000 } = {}) {
  const run = spawnSync(process.execPath, [...scoped(args, { home, project }), '--json'], { encoding: 'utf8', timeout });
  try { return { status: run.status, ...JSON.parse(run.stdout) }; }
  catch { return { status: run.status ?? 3, ok: false, error: { code: 'runtime', message: 'No CLI envelope' } }; }
}

// Pure trace-contract transforms (aiet trace <op>), synchronous for the shims that replaced the moved modules.
// Maps and Sets travel tagged; a failed op throws its own message, so callers see the package's error.
const tagged = (_key, value) => {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0] === '$map' && Array.isArray(value.$map)) return new Map(value.$map);
    if (keys.length === 1 && keys[0] === '$set' && Array.isArray(value.$set)) return new Set(value.$set);
  }
  return value;
};
const plain = (_key, value) => (value instanceof Map ? { $map: [...value] } : value instanceof Set ? { $set: [...value] } : value);
const traceHome = () => process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');

export function aietTrace(op, input = {}) {
  const run = spawnSync(process.execPath, [...scoped(['trace', op, '--input', '-'], { home: traceHome() }), '--json'],
    { encoding: 'utf8', input: JSON.stringify(input, plain), maxBuffer: 256 * 1024 * 1024, timeout: 60_000 });
  let envelope;
  try { envelope = JSON.parse(run.stdout, tagged); } catch { throw Error(`aiet trace ${op}: no CLI envelope`); }
  if (!envelope.ok) throw Error(envelope.error?.message ?? `aiet trace ${op} failed`);
  return envelope.result;
}

// Per-item results of a batched op: each value, or the item's own error thrown where the caller reads it.
export const batchItem = (item) => { if (!item.ok) throw Error(item.message); return item.value; };
