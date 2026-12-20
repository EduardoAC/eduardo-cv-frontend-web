// The ai-execution-telemetry CLI, run as its own process. Repo code calls the CLI only: it never imports the
// package's src/ or opens telemetry.sqlite. The bin comes from the package manifest; every call passes the
// home and the project explicitly, so the CLI's lookup order never falls through to a default.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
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
