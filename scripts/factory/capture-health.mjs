// Capture health: hooks always exit 0, so this check is what refuses a silent capture loss.
// It fails when the private failure counter has risen since the last accepted watermark, when a
// native turn in this checkout has no captured prompt, or when a completed turn is still waiting
// for late reconciliation. Output contains counts only.
//
// Usage: capture-health.mjs [--since <UTC>] [--reconcile] [--accept]
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolloutRows } from './capture-prompt.mjs';
import { atomicWrite } from './execution-store.mjs';
import { openLedger } from './evolution-ledger.mjs';
import { claudePromptId, indexClaudeSession, parseTranscript } from './claude-capture.mjs';

const promptId = (session, turn) => createHash('sha256').update(JSON.stringify([session, turn])).digest('hex');

export function errorCount(store) {
  const file = path.join(store, 'capture-errors.log');
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).length : 0;
}

function* rollouts(directory, since) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/^rollout-.*\.jsonl$/.test(entry.name)) continue;
    const file = path.join(entry.parentPath, entry.name);
    if (fs.statSync(file).mtimeMs >= since) yield file;
  }
}

// Root turns started in this checkout after the watermark, with their native terminal state.
export function nativeTurns({ codexHome, project, since }) {
  const turns = [];
  for (const file of rollouts(path.join(codexHome, 'sessions'), since)) {
    const rows = rolloutRows(fs.readFileSync(file, 'utf8'));
    const meta = rows.find(row => row.type === 'session_meta')?.payload;
    if (typeof meta?.cwd !== 'string' || meta.parent_thread_id || meta.source?.subagent) continue;
    let cwd;
    try { cwd = fs.realpathSync(meta.cwd); } catch { continue; }
    if (cwd !== project) continue;
    const state = new Map();
    for (const row of rows) {
      const { type, turn_id: turn } = row.payload ?? {};
      if (row.type !== 'event_msg' || !turn) continue;
      if (type === 'task_started') state.set(turn, { started: Date.parse(row.timestamp), finished: null, terminal: null });
      else if (state.has(turn) && ['task_complete', 'turn_aborted'].includes(type)) {
        Object.assign(state.get(turn), { finished: Date.parse(row.timestamp), terminal: type });
      }
    }
    for (const [turn, value] of state) {
      if (value.started >= since) turns.push({ file, session: meta.id, turn, ...value });
    }
  }
  return turns;
}

// Claude Code owner prompts in this checkout's transcripts since the watermark.
export function claudeTurns({ claudeHome, project, since }) {
  const directory = path.join(claudeHome ?? '', 'projects', project.replace(/[^A-Za-z0-9]/g, '-'));
  if (!claudeHome || !fs.existsSync(directory)) return [];
  const turns = [];
  for (const name of fs.readdirSync(directory)) {
    const file = path.join(directory, name);
    if (!name.endsWith('.jsonl') || fs.statSync(file).mtimeMs < since) continue;
    const { session, prompts } = parseTranscript(fs.readFileSync(file, 'utf8'));
    const ordered = [...prompts.values()].filter(prompt => prompt.started && prompt.digests.size)
      .sort((a, b) => a.started.localeCompare(b.started));
    ordered.forEach((prompt, index) => {
      const started = Date.parse(prompt.started);
      if (started < since) return;
      const done = index < ordered.length - 1 || [...prompt.responses.values()].at(-1)?.stop === 'end_turn';
      turns.push({ provider: 'claude', file, session, id: claudePromptId(session, prompt.id), started,
        finished: done ? Date.parse(prompt.last) : null, terminal: done ? 'task_complete' : null });
    });
  }
  return turns;
}

export function captureHealth({ store, codexHome, claudeHome = null, project, since, now = Date.now(), graceMs = 60_000,
  acceptedErrors = 0, reconcile = null }) {
  const turns = [...nativeTurns({ codexHome, project, since }), ...claudeTurns({ claudeHome, project, since })]
    .filter(turn => now - turn.started >= graceMs);
  const db = openLedger(path.join(store, 'evolution'), true);
  const outcome = db.prepare('SELECT outcome FROM prompts WHERE id = ?');
  const missing = [];
  let pending = [];
  try {
    for (const turn of turns) {
      turn.id ??= promptId(turn.session, turn.turn);
      const row = outcome.get(turn.id);
      if (!row) missing.push(turn);
      else if (['open', 'stop_observed'].includes(row.outcome) && turn.terminal === 'task_complete'
        && now - turn.finished >= graceMs) pending.push(turn);
    }
  } finally { db.close(); }
  let reconciled = 0;
  if (reconcile && pending.length) {
    for (const turn of pending) reconcile(turn);
    const again = openLedger(path.join(store, 'evolution'), true);
    try {
      const check = again.prepare('SELECT outcome FROM prompts WHERE id = ?');
      const still = pending.filter(turn => check.get(turn.id)?.outcome !== 'completed');
      reconciled = pending.length - still.length;
      pending = still;
    } finally { again.close(); }
  }
  const errors = errorCount(store);
  const failures = [];
  if (errors > acceptedErrors) failures.push('capture failures recorded since the accepted watermark');
  if (missing.length) failures.push('native turns without a captured prompt');
  if (pending.length) failures.push('completed native turns awaiting late reconciliation');
  return { healthy: failures.length === 0, failures, nativeTurns: turns.length, missingCaptures: missing.length,
    awaitingReconciliation: pending.length, reconciled, newCaptureErrors: Math.max(0, errors - acceptedErrors) };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const option = name => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  const codexHome = process.env.CODEX_HOME ?? path.join(os.homedir(), '.codex');
  const project = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
  const watermarkFile = path.join(store, 'capture-health.json');
  const watermark = fs.existsSync(watermarkFile) ? JSON.parse(fs.readFileSync(watermarkFile, 'utf8')) : null;
  const sinceText = option('--since') ?? watermark?.acceptedAt;
  if (!sinceText || !Number.isFinite(Date.parse(sinceText))) {
    console.error('No accepted watermark. Pass --since <UTC> for the first check.');
    process.exit(2);
  }
  const collector = fileURLToPath(new URL('./capture-prompt.mjs', import.meta.url));
  const reconcile = args.includes('--reconcile') ? turn => turn.provider === 'claude'
    ? indexClaudeSession(store, { transcriptPath: turn.file, capture: 'reconciled' }) : spawnSync(process.execPath, [collector], {
    input: JSON.stringify({ hook_event_name: 'Stop', cwd: project, session_id: turn.session, turn_id: turn.turn,
      transcript_path: turn.file }), encoding: 'utf8' }) : null;
  const claudeHome = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude');
  const result = captureHealth({ store, codexHome, claudeHome, project, since: Date.parse(sinceText),
    acceptedErrors: watermark?.errorLines ?? 0, reconcile });
  console.log(JSON.stringify({ since: new Date(Date.parse(sinceText)).toISOString(), ...result }, null, 2));
  if (result.healthy && args.includes('--accept')) {
    atomicWrite(watermarkFile, { acceptedAt: new Date().toISOString(), errorLines: errorCount(store) }, true);
  }
  if (!result.healthy) process.exitCode = 1;
}
