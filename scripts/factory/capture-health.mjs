// Capture health: hooks always exit 0, so this check is what refuses a silent capture loss.
// It fails when the private failure counter has risen since the last accepted watermark, when a
// native turn in this checkout has no captured prompt, or when a completed turn is still waiting
// for late reconciliation. Per provider it also reports the last automatic capture, receipts with no
// indexed prompt, backfill-only rows, links with an empty payload and aged stop_observed roots the sweep
// has not frozen. Receipts since the watermark without a prompt, and unswept aged roots, fail the check.
// Output contains counts only.
//
// Usage: capture-health.mjs [--since <UTC>] [--reconcile] [--accept | --accept-errors]
// --accept-errors records reviewed failure lines in the watermark. It is refused unless the failure counter is the
// only failure: every native turn captured, none awaiting reconciliation, no receipt without a prompt.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolloutRows } from './capture-prompt.mjs';
import { atomicWrite, canonicalFiles, privateFile } from './execution-store.mjs';
import { openLedger, STOP_OBSERVED_MAX_AGE_MS } from './evolution-ledger.mjs';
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

// The Claude Code project folders of this checkout: its own and those of its Claude worktrees (.claude/worktrees/*),
// whose sessions the hooks capture too. Claude Code names a folder after its path with every other character as '-'.
export function claudeProjectDirs(claudeHome, project) {
  const root = path.join(claudeHome ?? '', 'projects');
  const own = project.replace(/[^A-Za-z0-9]/g, '-');
  if (!claudeHome || !fs.existsSync(root)) return [];
  return fs.readdirSync(root).filter((name) => name === own || name.startsWith(own + '--claude-worktrees-'))
    .map((name) => path.join(root, name));
}

// Claude Code owner prompts in this checkout's transcripts, its worktrees' included, since the watermark.
export function claudeTurns({ claudeHome, project, since }) {
  const turns = [];
  for (const directory of claudeProjectDirs(claudeHome, project)) for (const name of fs.readdirSync(directory)) {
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

// Ledger IDs of Claude Code harness turns (task notifications, subagent and peer messages, system reminders) that
// fold into the owner's prompt, in the one transcript whose session a receipt file names (receipts are filed under
// the session's digest). Their submit receipts name no prompt row. A transcript that cannot be read folds nothing.
export function claudeFolded({ claudeHome, project, receiptFile }) {
  const ids = new Set();
  let directory = null;
  let name = null;
  for (const dir of claudeProjectDirs(claudeHome, project)) {
    name = fs.readdirSync(dir).find((file) => file.endsWith('.jsonl')
      && createHash('sha256').update(file.slice(0, -6)).digest('hex') + '.jsonl' === receiptFile) ?? null;
    if (name) { directory = dir; break; }
  }
  if (!name) return ids;
  try {
    const { session, folded = new Map() } = parseTranscript(fs.readFileSync(path.join(directory, name), 'utf8'));
    for (const native of folded.keys()) ids.add(claudePromptId(session, native));
  } catch { /* Unreadable: its receipts stay counted as receipts without a prompt. */ }
  return ids;
}

const providers = ['codex', 'anthropic'];

function readLines(file) {
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((line) => {
    try { return [JSON.parse(line)]; } catch { return []; }
  });
}

// Receipts that should have become ledger prompts: Claude submit receipts and Codex canonical receipts.
function receipts(store) {
  const rows = [];
  const claude = path.join(store, 'claude', 'receipts');
  if (fs.existsSync(claude)) {
    for (const name of fs.readdirSync(claude).filter((file) => file.endsWith('.jsonl'))) {
      const submits = readLines(path.join(claude, name)).filter((row) => row.event === 'UserPromptSubmit');
      // A session's newest submit may still be running: it is indexed at Stop, so it is not yet missing.
      // A completed turn that was never indexed is still caught by the native transcript comparison.
      submits.forEach((row, index) => rows.push({ provider: 'anthropic',
        id: /^[a-f0-9]{64}$/.test(row.ledgerId ?? '') ? row.ledgerId : null, at: Date.parse(row.at),
        inFlight: index === submits.length - 1, file: name }));
    }
  }
  for (const file of canonicalFiles(path.join(store, 'prompts'))) {
    const value = privateFile(file);
    rows.push({ provider: 'codex', id: value.id, at: Date.parse(value.started_at) });
  }
  return rows;
}

// Links are directories of per-agent files. A file with only a source marker names no parent, agent or model.
function links(store) {
  const counts = Object.fromEntries(providers.map((name) => [name, { links: 0, emptyPayload: 0 }]));
  const directory = path.join(store, 'links');
  if (!fs.existsSync(directory)) return counts;
  for (const parent of fs.readdirSync(directory)) {
    const folder = path.join(directory, parent);
    if (!fs.statSync(folder).isDirectory()) continue;
    for (const name of fs.readdirSync(folder).filter((file) => file.endsWith('.json'))) {
      let value = null;
      try { value = JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8')); } catch { /* Counted as empty. */ }
      const provider = value?.provider === 'anthropic' ? 'anthropic' : 'codex';
      counts[provider].links++;
      if (!value?.parentPrompt || !value.agent) counts[provider].emptyPayload++;
    }
  }
  return counts;
}

export function providerHealth({ store, since, now = Date.now(), graceMs = 60_000, db, folded = () => new Set() }) {
  // folded(receiptFile) returns the folded ledger IDs of that receipt file's session.
  const report = Object.fromEntries(providers.map((name) => [name, { lastAutomaticCapture: null, automaticRows: 0,
    backfillOnlyRows: 0, receipts: 0, receiptsInFlight: 0, receiptsWithoutPrompt: 0, newReceiptsWithoutPrompt: 0,
    receiptsWithoutLedgerId: 0, receiptsFolded: 0,
    links: 0, emptyLinkPayloads: 0, agedStopObserved: 0 }]));
  const rows = db.prepare(`SELECT id, history IS NOT NULL AS frozen, json_extract(coalesce(live, history), '$.provider') AS provider,
    json_extract(coalesce(live, history), '$.capture') AS capture, json_extract(coalesce(live, history), '$.outcome') AS outcome,
    coalesce(json_extract(live, '$.cutoff'), json_extract(live, '$.started')) AS observed, live IS NOT NULL AS live
    FROM prompts`).all();
  const known = new Set(rows.map((row) => row.id));
  const aged = new Date(now - STOP_OBSERVED_MAX_AGE_MS).toISOString();
  for (const row of rows) {
    const entry = report[row.provider];
    if (!entry) continue;
    // Codex live rows written before capture provenance was recorded are automatic hook captures.
    const automatic = row.capture === 'automatic' || (row.provider === 'codex' && row.live && row.capture === null);
    if (automatic) {
      entry.automaticRows++;
      if (row.observed && (!entry.lastAutomaticCapture || row.observed > entry.lastAutomaticCapture)) entry.lastAutomaticCapture = row.observed;
    }
    if (row.capture === 'backfill') entry.backfillOnlyRows++;
    if (row.outcome === 'stop_observed' && !row.frozen && row.observed && row.observed < aged) entry.agedStopObserved++;
  }
  for (const receipt of receipts(store)) {
    const entry = report[receipt.provider];
    entry.receipts++;
    if (!receipt.id) { entry.receiptsWithoutLedgerId++; continue; }
    if (known.has(receipt.id) || now - receipt.at < graceMs) continue;
    // A harness turn's submit: its work is in the owner's prompt, so it is not a lost capture.
    if (receipt.provider === 'anthropic' && folded(receipt.file).has(receipt.id)) { entry.receiptsFolded++; continue; }
    if (receipt.inFlight) { entry.receiptsInFlight++; continue; }
    entry.receiptsWithoutPrompt++;
    if (receipt.at >= since) entry.newReceiptsWithoutPrompt++;
  }
  for (const [provider, value] of Object.entries(links(store))) {
    report[provider].links = value.links;
    report[provider].emptyLinkPayloads = value.emptyPayload;
  }
  return report;
}

export function captureHealth({ store, codexHome, claudeHome = null, project, since, now = Date.now(), graceMs = 60_000,
  acceptedErrors = 0, reconcile = null }) {
  const turns = [...nativeTurns({ codexHome, project, since }), ...claudeTurns({ claudeHome, project, since })]
    .filter(turn => now - turn.started >= graceMs);
  const db = openLedger(path.join(store, 'evolution'), true);
  const outcome = db.prepare('SELECT outcome FROM prompts WHERE id = ?');
  const missing = [];
  let pending = [];
  let byProvider;
  const foldedBySession = new Map();
  const folded = (receiptFile) => {
    if (!foldedBySession.has(receiptFile)) foldedBySession.set(receiptFile, claudeFolded({ claudeHome, project, receiptFile }));
    return foldedBySession.get(receiptFile);
  };
  try {
    byProvider = providerHealth({ store, since, now, graceMs, db, folded });
    for (const turn of turns) {
      turn.id ??= promptId(turn.session, turn.turn);
      const row = outcome.get(turn.id);
      if (!row) missing.push(turn);
      else if (['open', 'stop_observed'].includes(row.outcome) && turn.terminal === 'task_complete'
        && now - turn.finished >= graceMs) pending.push(turn);
    }
  } finally { db.close(); }
  let reconciled = 0;
  let reconcileTraceFailures = 0;
  if (reconcile && pending.length) {
    for (const turn of pending) reconcileTraceFailures += reconcile(turn)?.traceFailures ?? 0;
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
  const values = Object.values(byProvider);
  if (values.some((entry) => entry.newReceiptsWithoutPrompt)) failures.push('prompt receipts since the watermark without an indexed prompt');
  if (values.some((entry) => entry.agedStopObserved)) failures.push('aged stop_observed roots not yet swept into history');
  if (reconcileTraceFailures) failures.push('agent traces that failed validation during reconciliation');
  return { healthy: failures.length === 0, failures, nativeTurns: turns.length, missingCaptures: missing.length,
    awaitingReconciliation: pending.length, reconciled, newCaptureErrors: Math.max(0, errors - acceptedErrors),
    providers: byProvider };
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
      transcript_path: turn.file }), encoding: 'utf8', env: { ...process.env, FACTORY_CAPTURE_SOURCE: 'reconciled' } }) : null;
  const claudeHome = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude');
  const result = captureHealth({ store, codexHome, claudeHome, project, since: Date.parse(sinceText),
    acceptedErrors: watermark?.errorLines ?? 0, reconcile });
  console.log(JSON.stringify({ since: new Date(Date.parse(sinceText)).toISOString(), ...result }, null, 2));
  const counterOnly = result.failures.length === 1 && result.failures[0] === 'capture failures recorded since the accepted watermark';
  if ((result.healthy && args.includes('--accept')) || (counterOnly && args.includes('--accept-errors'))) {
    atomicWrite(watermarkFile, { acceptedAt: new Date().toISOString(), errorLines: errorCount(store) }, true);
    if (!result.healthy) console.error(`Accepted ${result.newCaptureErrors} reviewed capture failure lines; nothing was lost.`);
  } else if (!result.healthy) process.exitCode = 1;
  if (args.includes('--accept-errors') && !counterOnly && !result.healthy) console.error('Not accepted: other health failures remain.');
}
