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
};

export async function run(argv, { cwd = process.cwd(), env = process.env, stdout = process.stdout } = {}) {
  let json = false;
  let command = null;
  try {
    const { positional, flags } = parseArgs(argv);
    json = !!flags.json;
    [command] = positional;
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
