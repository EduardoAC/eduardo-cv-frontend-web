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

const booleans = new Set(['--json']);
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
    if (!settings.rules.gate) throw Object.assign(Error('No gate limits: set gate in the project config'), { code: 'config' });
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
};

const isHook = (command, positional) => command === 'self-cost' && /^record/.test(positional[1] ?? '');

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
    return code === 'usage' ? exitCodes.usage : exitCodes.runtime;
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
