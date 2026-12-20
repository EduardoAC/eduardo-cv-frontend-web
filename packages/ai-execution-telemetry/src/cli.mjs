#!/usr/bin/env node
// ai-execution-telemetry (aiet): the package's sole interface. Contract: contract/cli-v1.md.
// Hook commands print nothing. node:sqlite's experimental warning is filtered before any store import.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const emitWarning = process.emitWarning;
process.emitWarning = function filtered(warning, ...rest) {
  const text = String(warning?.message ?? warning);
  const type = typeof rest[0] === 'string' ? rest[0] : rest[0]?.type;
  if (type === 'ExperimentalWarning' && /SQLite/i.test(text)) return;
  return emitWarning.call(process, warning, ...rest);
};

const booleans = new Set(['--json', '--reset', '--partial', '--leaves', '--strict']);
export const exitCodes = { ok: 0, gate: 1, usage: 2, runtime: 3 };
const usageError = (message) => Object.assign(Error(message), { code: 'usage' });

export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { positional.push(arg); continue; }
    const [name, inline] = arg.split(/=(.*)/s);
    if (booleans.has(name)) { flags[name.slice(2)] = true; continue; }
    const value = inline ?? argv[++i];
    if (value === undefined) throw usageError(`${name} needs a value`);
    flags[name.slice(2)] = value;
  }
  return { positional, flags };
}

const commands = {
  async init(context) { return commands.migrate(context); },
  async trace({ flags, positional }) {
    const { traceOp } = await import('./trace/ops.mjs');
    const result = traceOp(positional[0], flags.input);
    return { result, text: JSON.stringify(result) };
  },
  async migrate({ settings }) {
    const { openStore, databasePath, schemaState, migrate } = await import('./store/store.mjs');
    const db = openStore(settings.home, { migrate: false });
    try {
      const applied = migrate(db);
      return { result: { home: settings.home, database: databasePath(settings.home), schemaVersion: schemaState(db).version, applied },
        text: applied.length ? `Applied ${applied.join(', ')}` : 'Up to date' };
    } finally { db.close(); }
  },
  async status({ settings }) {
    const { openStore, databasePath, schemaState, rowCounts } = await import('./store/store.mjs');
    const db = openStore(settings.home, { readOnly: true });
    try {
      const state = schemaState(db);
      const result = { home: settings.home, project: settings.projectFile, database: databasePath(settings.home), exists: !!db,
        schemaVersion: state.version, pending: state.pending, rows: db ? rowCounts(db) : {} };
      return { result, text: [`Home: ${result.home}`, `Project: ${result.project ?? 'none'}`,
        `Store: ${result.exists ? `schema ${result.schemaVersion}` : 'missing (run init)'}${result.pending.length ? `, pending ${result.pending.join(', ')}` : ''}`,
        ...(db ? [`Rows: ${Object.entries(result.rows).map(([name, n]) => `${name} ${n}`).join(' · ')}`] : [])].join('\n') };
    } finally { db?.close(); }
  },
  // Self-cost is the engine's telemetry view of a prompt (rollup --tag telemetry). The estimator v1 recorder is
  // retired: `show` still lists its stored rows, labelled self-cost/1.
  async 'self-cost'({ settings, flags, positional }) {
    const selfCost = await import('./self-cost.mjs');
    const { openStore } = await import('./store/store.mjs');
    const [sub = 'show'] = positional;
    const { rules, root } = settings;
    if (sub === 'record' || sub === 'record-instructions') throw usageError(`self-cost ${sub} is retired: self-cost is the engine's rollup --tag telemetry (self-cost prompt)`);
    if (sub === 'instructions') {
      const clients = [...new Set(rules.instructions.flatMap((rule) => rule.clients))];
      const shares = clients.map((client) => selfCost.instructionShare(rules, client, root));
      return { result: { shares }, text: shares.length ? shares.map((share) => `${share.client}: ${share.bytes} B ≈ ${share.tokens} `
        + `tokens per request (estimate) · ${share.files.map((f) => `${f.file} ${f.lines} lines ${f.bytes} B`).join(' · ')}`).join('\n')
        : 'No telemetry instruction rules' };
    }
    const db = openStore(settings.home, { readOnly: true });
    try {
      if (sub === 'prompt') {
        if (!flags.prompt) throw usageError('self-cost prompt needs --prompt <id>');
        if (!db) throw Object.assign(Error('No store (run init)'), { code: 'store' });
        const { findPrompt } = await import('./attribution/views.mjs');
        const { promptSelfCost } = await import('./gate.mjs');
        const cost = promptSelfCost(db, findPrompt(db, flags.prompt), rules, { root });
        const t = cost.telemetry;
        return { result: { id: cost.id, client: cost.client, cost }, text: `${cost.id} · telemetry (engine ${cost.estimator}) ${t.weighted ?? 'n/a'} of `
          + `${cost.prompt.weighted ?? 'n/a'} input-equivalent · read ${t.cache_read} · write ${t.cache_write} · uncached ${t.uncached} · output ${t.output}`
          + ` · calls ${cost.telemetryCalls ?? 'n/a'} · requests ${cost.requests}` };
      }
      if (sub !== 'show') throw usageError('Usage: aiet self-cost <prompt|show|instructions>');
      const last = Number(flags.last ?? 5);
      const prompts = (db ? selfCost.readSelfCost(db, { idPrefix: flags.id ?? null }) : []).slice(-last);
      return { result: { prompts }, text: prompts.length ? prompts.map((p) => `${p.id.slice(0, 12)} ${p.client} ${p.estimator} (retired) · `
        + `telemetry ${p.measures.total?.['tokens.input_equivalent'] ?? 'n/a'} of ${p.measures.prompt?.['tokens.input_equivalent'] ?? 'n/a'} `
        + `input-equivalent · calls ${p.telemetryCalls ?? 'n/a'} · requests ${p.requests ?? 'n/a'}`).join('\n') : 'No estimator v1 self-cost stored' };
    } finally { db?.close(); }
  },
  async gate({ settings, flags }) {
    // No limits: the envelope says config, the exit code says usage (nothing to hold the prompts to).
    if (!settings.rules.gate) throw Object.assign(Error('No gate limits: set gate in the project config'), { code: 'config', exit: 'usage' });
    const { gate, formatGate } = await import('./gate.mjs');
    const { openStore } = await import('./store/store.mjs');
    const db = openStore(settings.home, { readOnly: true });
    try {
      const prompts = flags.prompts === undefined ? undefined : Number(flags.prompts);
      if (prompts !== undefined && (!Number.isSafeInteger(prompts) || prompts < 1)) throw usageError('--prompts must be a positive whole number');
      const result = gate(db, settings.rules, { prompts, since: flags.since ?? null, root: settings.root,
        exclude: String(flags.exclude ?? '').split(',').filter(Boolean) });
      return { ok: result.pass, result, text: formatGate(result, settings.rules.gate) };
    } finally { db?.close(); }
  },
  // Hook: index what is new in a session transcript (and its subagents). --partial: the session is still running.
  async capture({ settings, flags }) {
    if (!flags.transcript) throw usageError('capture needs --transcript');
    const client = flags.client ?? 'claude-code';
    if (!['claude-code', 'codex'].includes(client)) throw usageError('--client must be claude-code or codex');
    const { captureSession } = await import('./attribution/capture.mjs');
    const { captureRollout } = await import('./attribution/capture-codex.mjs');
    const { openStore } = await import('./store/store.mjs');
    const db = openStore(settings.home);
    const started = performance.now();
    try {
      const file = path.resolve(flags.transcript);
      const stats = client === 'codex' ? captureRollout(db, { rollout: file, rules: settings.rules, root: settings.root })
        : captureSession(db, { transcript: file, rules: settings.rules, root: settings.root, final: !flags.partial });
      return flags.json ? { result: { ...stats, ms: Math.round(performance.now() - started) } } : { silent: true };
    } finally { db.close(); }
  },
  // Re-index every transcript in a directory (one session per *.jsonl). --reset drops each session's rows first.
  async backfill({ settings, flags }) {
    if (!flags.transcripts) throw usageError('backfill needs --transcripts <dir>');
    const client = flags.client ?? 'claude-code';
    if (!['claude-code', 'codex'].includes(client)) throw usageError('--client must be claude-code or codex');
    const { captureSession } = await import('./attribution/capture.mjs');
    const { captureRollout, rolloutFiles, rolloutWorkspace } = await import('./attribution/capture-codex.mjs');
    const { openStore } = await import('./store/store.mjs');
    const dir = path.resolve(flags.transcripts);
    // Codex keeps every workspace's rollouts together: only those whose workspace is under the project root count.
    const workspace = path.resolve(flags.workspace ?? settings.root);
    const files = client === 'codex' ? rolloutFiles(dir).filter((file) => {
      const cwd = rolloutWorkspace(file);
      return cwd && (cwd === workspace || cwd.startsWith(workspace + path.sep));
    }) : fs.readdirSync(dir).filter((name) => name.endsWith('.jsonl')).map((name) => path.join(dir, name)).sort();
    const db = openStore(settings.home);
    const totals = { sessions: 0, sources: 0, rows: 0, requests: 0, skipped: 0, ms: 0 };
    try {
      for (const transcript of files) {
        const started = performance.now();
        const stats = client === 'codex' ? captureRollout(db, { rollout: transcript, rules: settings.rules, root: settings.root, reset: !!flags.reset })
          : captureSession(db, { transcript, rules: settings.rules, root: settings.root, final: true, reset: !!flags.reset, history: true });
        totals.sessions++; totals.ms += Math.round(performance.now() - started);
        for (const key of ['sources', 'rows', 'requests', 'skipped']) totals[key] += stats[key];
      }
    } finally { db.close(); }
    return { result: totals, text: `Backfill: ${totals.sessions} sessions · ${totals.sources} files · ${totals.requests} requests · ${totals.ms} ms` };
  },
  async tree({ settings, flags }) {
    if (!flags.prompt) throw usageError('tree needs --prompt <id>');
    const views = await import('./attribution/views.mjs');
    const { openStore } = await import('./store/store.mjs');
    const db = openStore(settings.home, { readOnly: true });
    if (!db) throw Object.assign(Error('No store (run init)'), { code: 'store' });
    try {
      const result = views.tree(db, flags.prompt, { depth: Number(flags.depth ?? 4), requests: !!flags.leaves });
      if (flags.out) {
        const { writeView } = await import('./attribution/retention.mjs');
        result.files = writeView(path.resolve(flags.out), result);
      }
      return { result, text: views.formatTree(result) };
    } finally { db.close(); }
  },
  async rollup({ settings, flags }) {
    const views = await import('./attribution/views.mjs');
    const { openStore } = await import('./store/store.mjs');
    const db = openStore(settings.home, { readOnly: true });
    if (!db) throw Object.assign(Error('No store (run init)'), { code: 'store' });
    try {
      const view = flags.view ?? 'origin';
      if (!['origin', 'scope', 'native'].includes(view)) throw usageError('--view must be origin, scope or native');
      // The native view groups each agent's own requests: other groupings are refused, never ignored.
      const by = flags.by ?? (view === 'native' ? 'agent' : 'tool');
      if (view === 'native' && !views.nativeBy.includes(by)) throw usageError(`--view native supports --by ${views.nativeBy.join(', ')} only`);
      if (!['workflow', 'prompt', 'phase', 'agent', 'skill', 'tool', 'kind'].includes(by)) throw usageError('--by must be workflow, prompt, phase, agent, skill, tool or kind');
      // Phases come only from the project's markers: without them there is nothing to group by (no fallback).
      if (by === 'phase' && !settings.rules.phases.length) throw Object.assign(Error('No phase markers: set phases in the project config'), { code: 'config', exit: 'usage' });
      const result = views.rollup(db, { by, since: flags.since ?? null, tag: flags.tag ?? null,
        prompt: flags.prompt ? views.findPrompt(db, flags.prompt) : null, view });
      return { result, text: views.formatRollup(result) };
    } finally { db.close(); }
  },
  // Versioned JSON views and manifest.json under --out (contract export/v1.2). The public profile has aggregates only.
  // The workflow hash key is created once under the home (owner-only) and kept, so hashes compare across exports.
  async export({ settings, flags }) {
    if (!flags.out || !flags.profile) throw usageError('export needs --out <dir> and --profile public|private');
    const { exportViews } = await import('./export.mjs');
    const { openStore } = await import('./store/store.mjs');
    const db = openStore(settings.home, { readOnly: true });
    if (!db) throw Object.assign(Error('No store (run init)'), { code: 'store' });
    try {
      const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
      const keyFile = path.join(settings.home, 'export-key');
      if (!fs.existsSync(keyFile)) fs.writeFileSync(keyFile, randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' });
      const manifest = exportViews(db, { profile: flags.profile, out: path.resolve(flags.out), ledger: settings.ledger, version: pkg.version,
        publicTools: settings.rules.publicTools, salt: fs.readFileSync(keyFile, 'utf8').trim() });
      return { result: manifest, text: `Export (${manifest.profile}): ${manifest.files.map((f) => `${f.path} ${f.rows}`).join(' · ')} · manifest.json` };
    } finally { db.close(); }
  },
  async calibrate({ settings, flags }) {
    const views = await import('./attribution/views.mjs');
    const { openStore } = await import('./store/store.mjs');
    const db = openStore(settings.home, { readOnly: true });
    if (!db) throw Object.assign(Error('No store (run init)'), { code: 'store' });
    try {
      const result = views.calibrate(db, { since: flags.since ?? null });
      const pct = (v) => (v === null ? 'n/a' : `${(100 * v).toFixed(1)}%`);
      // Report only (exit 0): a p90 over the target warns (stderr in text mode), and so does a client over its
      // enforced shared-share ceiling. --strict exits 1 for the latter.
      if (!result.withinTarget && !flags.json) process.stderr.write(`Warning: calibration ${result.warnings.join(', ')} (target p90 ≤ ${pct(result.maxError)})\n`);
      if (!result.sharedPass && !flags.json) process.stderr.write(`Warning: shared share over ${pct(result.shared.ceiling)} for an enforced client${flags.strict ? '' : ' (report only; --strict fails)'}\n`);
      return { ok: !flags.strict || result.sharedPass, result, text: [`Calibration (report only): ${result.withinTarget ? 'within target' : 'WARN'} · ${result.steps} steps · error p50 ${pct(result.p50)} p90 ${pct(result.p90)} (target ${pct(result.maxError)})`,
        ...result.kinds.map((k) => `${k.kind}: ${k.steps} steps · p50 ${pct(k.p50)} · p90 ${pct(k.p90)} · estimate/actual ${k.ratio}`),
        ...result.clients.map((c) => `${c.client}: ${c.steps} steps · p50 ${pct(c.p50)} · p90 ${pct(c.p90)} · ${c.kinds.map((k) => `${k.kind} p90 ${pct(k.p90)}`).join(' · ')}`),
        `Shared share per prompt: p50 ${pct(result.shared.p50)} · p90 ${pct(result.shared.p90)} · max ${pct(result.shared.max)} · over ${pct(result.shared.ceiling)} ${result.shared.over} · over 5% ${result.shared.warn}`,
        ...result.shared.clients.map((c) => `  ${c.client}: p90 ${pct(c.p90)} · max ${pct(c.max)} · over ${c.over} · ${c.enforced ? (c.pass ? 'enforced, PASS' : 'enforced, FAIL') : 'report only'}`)].join('\n') };
    } finally { db.close(); }
  },
};

const isHook = (command, positional) => command === 'capture' || (command === 'self-cost' && /^record/.test(positional[1] ?? ''));

export async function run(argv, { cwd = process.cwd(), env = process.env, stdout = process.stdout } = {}) {
  let json = false;
  let command = null;
  let hook = false;
  let flags = {};
  try {
    const parsed = parseArgs(argv);
    const { positional } = parsed;
    flags = parsed.flags;
    json = !!flags.json;
    [command] = positional;
    hook = isHook(command, positional);
    if (!command || !commands[command]) throw usageError(`Usage: aiet <${Object.keys(commands).join('|')}> [--home dir] [--project file] [--json]`);
    const { loadConfig } = await import('./config.mjs');
    const settings = loadConfig({ project: flags.project ?? null, cwd, env, home: flags.home ?? null });
    const outcome = await commands[command]({ settings, flags, positional: positional.slice(1), cwd });
    if (outcome?.silent) return exitCodes.ok;
    const ok = outcome.ok ?? true;
    if (json) stdout.write(`${JSON.stringify({ schema: 'cli/v1', command, ok, result: outcome.result })}\n`);
    else if (outcome.text) stdout.write(`${outcome.text}\n`);
    return ok ? exitCodes.ok : exitCodes.gate;
  } catch (error) {
    if (hook || isHook(argv[0], argv)) {
      // The same lookup order as every other command, resolved before the error is written.
      const { resolveHome } = await import('./config.mjs');
      recordHookError(resolveHome({ project: flags.project ?? null, cwd, env, home: flags.home ?? null }), argv.slice(0, 2).join(' '), error);
      if (json) stdout.write(`${JSON.stringify({ schema: 'cli/v1', command, ok: false, error: { code: 'hook', message: 'recorded in hook-errors.json' } })}\n`);
      return exitCodes.ok;
    }
    const code = ['usage', 'config', 'store'].includes(error.code) ? error.code : 'runtime';
    if (json) stdout.write(`${JSON.stringify({ schema: 'cli/v1', command: commands[command] ? command : 'status', ok: false, error: { code, message: error.message } })}\n`);
    else process.stderr.write(`${error.message}\n`);
    return code === 'usage' || error.exit === 'usage' ? exitCodes.usage : exitCodes.runtime;
  }
}

export const hookErrorFile = (home) => path.join(home, 'hook-errors.json');

// Hooks never print and never fail the client: errors are counted privately under the home.
export function recordHookError(home, name, error) {
  try {
    fs.mkdirSync(home, { recursive: true, mode: 0o700 });
    const file = hookErrorFile(home);
    let state = {};
    try { state = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first error */ }
    state[name] = { count: (state[name]?.count ?? 0) + 1, last: new Date().toISOString(), message: String(error?.message ?? error).slice(0, 200) };
    fs.writeFileSync(file, `${JSON.stringify(state)}\n`, { mode: 0o600 });
  } catch { /* never surface */ }
}

export { commands };

if (process.argv[1] && pathToFileURL(fs.realpathSync(process.argv[1])).href === import.meta.url) {
  process.exitCode = await run(process.argv.slice(2));
}
