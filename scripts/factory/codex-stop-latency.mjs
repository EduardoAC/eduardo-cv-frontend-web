// Owner-run check: Codex Stop hook latency. Replays the real hook command (run-node.sh capture-prompt.mjs) on a
// rollout in a temporary CODEX_HOME and telemetry root, and times each hook process to exit. The closeout
// (aiet capture --client codex, summary) is detached, so it is not part of the hook time; the script waits for
// it and reports whether it indexed the rollout. Target: p95 <= 150 ms. Nothing touches the real store.
// Usage: codex-stop-latency.mjs [--runs 20] [--rollout <file>]   (default rollout: the package's synthetic fixture)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const runs = Number(flag('--runs') ?? 20);
const project = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
const fixtures = path.join(project, 'packages/ai-execution-telemetry/contract/fixtures/codex');
const source = flag('--rollout') ?? path.join(fixtures, fs.readdirSync(fixtures).find((f) => f.includes('11111111-')));
const session = /([0-9a-f-]{36})\.jsonl$/.exec(source)?.[1];
if (!session || !Number.isSafeInteger(runs) || runs < 1) {
  console.error('Usage: codex-stop-latency.mjs [--runs N] [--rollout rollout-...-<session>.jsonl]');
  process.exit(2);
}
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'codex-stop-latency-')));
try {
  const dir = path.join(temp, 'codex', 'sessions', '2026', '01', '01');
  fs.mkdirSync(dir, { recursive: true });
  const rollout = path.join(dir, path.basename(source));
  // The hook only captures rollouts of this checkout: the copy's workspace is set to it.
  const rows = fs.readFileSync(source, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  for (const row of rows) if (row.type === 'session_meta') row.payload.cwd = project;
  fs.writeFileSync(rollout, rows.map((row) => JSON.stringify(row)).join('\n') + '\n');
  const turn = rows.find((r) => r.type === 'event_msg' && r.payload?.type === 'task_started')?.payload.turn_id ?? 'turn-1';
  const store = path.join(temp, 'telemetry');
  const env = { ...process.env, CODEX_HOME: path.join(temp, 'codex'), FACTORY_TELEMETRY_ROOT: store };
  const event = JSON.stringify({ session_id: session, turn_id: turn, cwd: project, hook_event_name: 'Stop', transcript_path: rollout });
  const times = [];
  for (let i = 0; i < runs; i++) {
    const started = process.hrtime.bigint();
    const run = spawnSync('sh', [path.join(project, 'scripts/factory/run-node.sh'), 'scripts/factory/capture-prompt.mjs'],
      { cwd: project, env, input: event, encoding: 'utf8' });
    times.push(Number(process.hrtime.bigint() - started) / 1e6);
    if (run.stdout.trim() !== '{}') console.error(`run ${i + 1}: hook printed ${JSON.stringify(run.stdout.slice(0, 40))}`);
  }
  spawnSync('sleep', ['3']);
  const sorted = [...times].sort((a, b) => a - b);
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
  const closeout = fs.existsSync(path.join(store, 'telemetry.sqlite')) ? 'indexed' : 'missing';
  console.log(`Codex Stop hook: ${runs} runs · p50 ${q(0.5).toFixed(0)} ms · p95 ${q(0.95).toFixed(0)} ms · max ${sorted.at(-1).toFixed(0)} ms`
    + ` · target p95 <= 150 ms: ${q(0.95) <= 150 ? 'PASS' : 'FAIL'} · detached closeout ${closeout}`);
  process.exitCode = q(0.95) <= 150 ? 0 : 1;
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
