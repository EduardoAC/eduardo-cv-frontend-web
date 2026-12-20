#!/usr/bin/env node
// ai-execution-telemetry (aiet): the package's sole interface. Contract: contract/cli-v0.md.
// Hook commands print nothing. node:sqlite's experimental warning is filtered before any store import.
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

const booleans = new Set(['--json', '--reset', '--partial', '--leaves']);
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
  async 'self-cost'({ settings, flags, positional }) {
    const selfCost = await import('./self-cost.mjs');
    const { openStore } = await import('./store/store.mjs');
    const [sub = 'show'] = positional;
    const { rules, root } = settings;
    const need = (name) => { if (!flags[name]) throw usageError(`self-cost ${sub} needs --${name}`); return flags[name]; };
    if (sub === 'record' || sub === 'record-instructions') {
      const client = flags.client ?? 'claude-code';
      const instructionTokens = selfCost.instructionShare(rules, client, root).tokens;
      let cost;
      if (sub === 'record') {
        const text = fs.readFileSync(need('transcript'), 'utf8');
        cost = selfCost.claudeSelfCost({ text, nativePrompt: need('prompt'), rules, instructionTokens });
      } else {
        const requests = Number(need('requests'));
        if (!Number.isSafeInteger(requests) || requests < 0) throw usageError('--requests must be a whole number');
        cost = selfCost.instructionSelfCost({ requests, instructionTokens });
      }
      const provider = flags.provider ?? (client === 'claude-code' ? 'anthropic' : null);
      const db = openStore(settings.home);
      try { selfCost.recordSelfCost(db, { id: need('id'), client, provider, started: flags.started ?? null, cost, weights: provider ? rules.weights[provider] ?? null : null }); }
      finally { db.close(); }
      // Silent as a hook; with --json the caller (a host script, never the client) gets the recorded cost.
      return flags.json ? { result: { id: need('id'), client, cost } } : { silent: true };
    }
    if (sub === 'instructions') {
      const clients = [...new Set(rules.instructions.flatMap((rule) => rule.clients))];
      const shares = clients.map((client) => selfCost.instructionShare(rules, client, root));
      return { result: { shares }, text: shares.length ? shares.map((share) => `${share.client}: ${share.bytes} B ≈ ${share.tokens} `
        + `tokens per request (estimate) · ${share.files.map((f) => `${f.file} ${f.lines} lines ${f.bytes} B`).join(' · ')}`).join('\n')
        : 'No telemetry instruction rules' };
    }
    if (sub !== 'show') throw usageError('Usage: aiet self-cost <record|record-instructions|show|instructions>');
    const db = openStore(settings.home, { readOnly: true });
    try {
      const last = Number(flags.last ?? 5);
      const prompts = (db ? selfCost.readSelfCost(db, { idPrefix: flags.id ?? null }) : []).slice(-last);
      return { result: { prompts }, text: prompts.length ? prompts.map((p) => `${p.id.slice(0, 12)} ${p.client} ${p.estimator} · `
        + `telemetry ${p.measures.total?.['tokens.input_equivalent'] ?? 'n/a'} of ${p.measures.prompt?.['tokens.input_equivalent'] ?? 'n/a'} `
        + `input-equivalent · calls ${p.telemetryCalls ?? 'n/a'} · requests ${p.requests ?? 'n/a'}`).join('\n') : 'No self-cost recorded' };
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
      const result = gate(db, settings.rules, { prompts, since: flags.since ?? null,
        exclude: String(flags.exclude ?? '').split(',').filter(Boolean) });
      return { ok: result.pass, result, text: formatGate(result, settings.rules.gate) };
    } finally { db?.close(); }
  },
  // Hook: index what is new in a session transcript (and its subagents). --partial: the session is still running.
  async capture({ settings, flags }) {
    if (!flags.transcript) throw usageError('capture needs --transcript');
    const { captureSession } = await import('./attribution/capture.mjs');
    const { openStore } = await import('./store/store.mjs');
    const db = openStore(settings.home);
    const started = performance.now();
    try {
      const stats = captureSession(db, { transcript: path.resolve(flags.transcript), rules: settings.rules, root: settings.root, final: !flags.partial });
      return flags.json ? { result: { ...stats, ms: Math.round(performance.now() - started) } } : { silent: true };
    } finally { db.close(); }
  },
  // Re-index every transcript in a directory (one session per *.jsonl). --reset drops each session's rows first.
  async backfill({ settings, flags }) {
    if (!flags.transcripts) throw usageError('backfill needs --transcripts <dir>');
    const { captureSession } = await import('./attribution/capture.mjs');
    const { openStore } = await import('./store/store.mjs');
    const dir = path.resolve(flags.transcripts);
    const files = fs.readdirSync(dir).filter((name) => name.endsWith('.jsonl')).map((name) => path.join(dir, name)).sort();
    const db = openStore(settings.home);
    const totals = { sessions: 0, sources: 0, rows: 0, requests: 0, skipped: 0, ms: 0 };
    try {
      for (const transcript of files) {
        const started = performance.now();
        const stats = captureSession(db, { transcript, rules: settings.rules, root: settings.root, final: true, reset: !!flags.reset });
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
      const by = flags.by ?? 'tool';
      if (!['workflow', 'prompt', 'phase', 'agent', 'skill', 'tool', 'kind'].includes(by)) throw usageError('--by must be workflow, prompt, phase, agent, skill, tool or kind');
      const result = views.rollup(db, { by, since: flags.since ?? null, tag: flags.tag ?? null,
        prompt: flags.prompt ? views.findPrompt(db, flags.prompt) : null, view: flags.view ?? 'origin' });
      return { result, text: views.formatRollup(result) };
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
      // Report only: a p90 over the target warns (stderr in text mode) and still exits 0.
      if (!result.withinTarget && !flags.json) process.stderr.write(`Warning: calibration ${result.warnings.join(', ')} (target p90 ≤ ${pct(result.maxError)})\n`);
      return { result, text: [`Calibration (report only): ${result.withinTarget ? 'within target' : 'WARN'} · ${result.steps} steps · error p50 ${pct(result.p50)} p90 ${pct(result.p90)} (target ${pct(result.maxError)})`,
        ...result.kinds.map((k) => `${k.kind}: ${k.steps} steps · p50 ${pct(k.p50)} · p90 ${pct(k.p90)} · estimate/actual ${k.ratio}`),
        `Shared share per prompt: p50 ${pct(result.shared.p50)} · p90 ${pct(result.shared.p90)} · max ${pct(result.shared.max)} · over 15% ${result.shared.over} · over 5% ${result.shared.warn}`].join('\n') };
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
    if (json) stdout.write(`${JSON.stringify({ schema: 'cli/v0', command, ok, result: outcome.result })}\n`);
    else if (outcome.text) stdout.write(`${outcome.text}\n`);
    return ok ? exitCodes.ok : exitCodes.gate;
  } catch (error) {
    if (hook || isHook(argv[0], argv)) {
      // The same lookup order as every other command, resolved before the error is written.
      const { resolveHome } = await import('./config.mjs');
      recordHookError(resolveHome({ project: flags.project ?? null, cwd, env, home: flags.home ?? null }), argv.slice(0, 2).join(' '), error);
      if (json) stdout.write(`${JSON.stringify({ schema: 'cli/v0', command, ok: false, error: { code: 'hook', message: 'recorded in hook-errors.json' } })}\n`);
      return exitCodes.ok;
    }
    const code = ['usage', 'config', 'store'].includes(error.code) ? error.code : 'runtime';
    if (json) stdout.write(`${JSON.stringify({ schema: 'cli/v0', command: commands[command] ? command : 'status', ok: false, error: { code, message: error.message } })}\n`);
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
