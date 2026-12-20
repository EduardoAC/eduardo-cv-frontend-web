import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { externalPath } from '../factory-telemetry.mjs';
import { nativeSources, projectArchive } from './archive-projection.mjs';
import { canonicalFiles, privateFile } from './execution-store.mjs';
import { compareBenchmarks, compareCohorts, pageCohort, selectCohort, summarize } from './evolution-analytics.mjs';
import { digest, exportPrompts, getPrompt, openLedger, pageInvocations, recordHistory, recordManifest, registerImprovement, transaction } from './evolution-ledger.mjs';
import { captureManifest } from './factory-manifest.mjs';

// Constant-time bearer comparison, so response timing does not reveal how much of a guess matched.
function sameSecret(received, expected) {
  const a = Buffer.from(String(received ?? ''));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
import { backupLedger, restoreLedger } from './ledger-portability.mjs';
import { migrationAudit } from './ledger-migrations.mjs';

function strictFilters(params) {
  const filters = Object.create(null);
  for (const [key, value] of params) {
    if (Object.hasOwn(filters, key)) throw Error('Ambiguous filter.');
    filters[key] = value;
  }
  return filters;
}

async function migrate(db, cutoff, nativeRoot, captureStore) {
  const canonical = new Map();
  for (const file of canonicalFiles(path.join(captureStore, 'prompts'))) {
    const entry = privateFile(file);
    if (canonical.has(entry.id)) throw Error('Duplicate canonical receipt.');
    canonical.set(entry.id, entry);
  }
  const records = new Map();
  const sources = await nativeSources(nativeRoot);
  const day = cutoff.slice(0, 10);
  let archive;
  try {
    archive = projectArchive({ ...sources, through: day, until: day === cutoff ? undefined : cutoff, canonical,
      observePrompt(record) {
        if (records.has(record.id)) throw Error('Duplicate historical prompt.');
        records.set(record.id, record);
      },
    });
  } finally {
    sources.close();
  }
  const prompts = [...records.values()].sort((a, b) => a.id.localeCompare(b.id));
  const terminal = prompts.filter(({ outcome }) => outcome !== 'unresolved');
  if (terminal.length !== archive.prompts) throw Error('Terminal prompt membership does not reconcile.');
  const withoutCanonicalMatch = [...canonical.keys()].filter((id) => !records.has(id));
  const report = {
    cutoff, archivePrompts: archive.prompts, indexedPrompts: prompts.length,
    terminal: terminal.length, unresolved: prompts.length - terminal.length,
    usageMeasured: prompts.filter(({ usage }) => Number.isSafeInteger(usage?.total_tokens)).length,
    retiredOrUnmatchedCanonical: withoutCanonicalMatch.sort(),
    duplicateRequestObservations: archive.duplicates, quarantinedTurns: archive.quarantined,
    sourceThreads: archive.threads, availableRollouts: archive.rollouts,
    inputScope: 'Codex repository-scoped native index and surviving rollouts; unmatched canonical receipts retained in source.',
    archivedPromptsDigest: digest(prompts),
  };
  const id = digest(report);
  transaction(db, () => {
    for (const prompt of prompts) recordHistory(db, prompt);
    db.prepare('INSERT OR IGNORE INTO imports VALUES (?, ?)').run(id, JSON.stringify(report));
  });
  return { id, ...report };
}

function serve(db, port, tokenFile) {
  const { token } = privateFile(tokenFile);
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw Error('A private 256-bit API token is required.');
  const server = createServer((request, response) => {
    const reply = (status, body) => {
      response.writeHead(status, { 'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      response.end(JSON.stringify(body));
    };
    if (request.method !== 'GET' || request.headers.host !== '127.0.0.1:' + server.address().port
      || !sameSecret(request.headers.authorization, 'Bearer ' + token)) return reply(403, { error: 'Forbidden' });
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      const filters = strictFilters(url.searchParams);
      if (url.pathname === '/v1/prompts') {
        const { offset = '0', ...cohort } = filters;
        const start = Number(offset);
        if (!/^\d+$/.test(offset) || !Number.isSafeInteger(start) || start < 0) throw Error('Invalid offset.');
        return reply(200, pageCohort(db, cohort, start));
      }
      if (url.pathname === '/v1/analytics') return reply(200, summarize(selectCohort(db, filters)));
      if (url.pathname === '/v1/compare') {
        const cohorts = { baseline: {}, candidate: {} };
        for (const [key, value] of url.searchParams) {
          const [group, dimension, extra] = key.split('.');
          if (!Object.hasOwn(cohorts, group) || !dimension || extra) throw Error('Invalid comparison dimensions.');
          Object.defineProperty(cohorts[group], dimension, { value, enumerable: true });
        }
        return reply(200, compareCohorts(db, cohorts.baseline, cohorts.candidate));
      }
      const invocationPath = /^\/v1\/prompts\/([a-f0-9]{64})\/invocations$/.exec(url.pathname);
      if (invocationPath) {
        const { offset = '0', ...unknown } = filters;
        const start = Number(offset);
        if (Object.keys(unknown).length || !/^\d+$/.test(offset) || !Number.isSafeInteger(start)) throw Error('Invalid invocation page.');
        if (!getPrompt(db, invocationPath[1])) return reply(404, { error: 'Record unavailable' });
        return reply(200, pageInvocations(db, invocationPath[1], start));
      }
      const match = /^\/v1\/(prompts|manifests|imports)\/([a-f0-9]{64})$/.exec(url.pathname);
      if (match) {
        const [, kind, id] = match;
        const record = kind === 'prompts' ? getPrompt(db, id) : recordFor(db, kind, id);
        if (record) return reply(200, record);
      }
      return reply(404, { error: 'Record unavailable' });
    } catch {
      return reply(400, { error: 'Invalid analytics query' });
    }
  });
  server.listen(port, '127.0.0.1', () => console.log('Factory API on 127.0.0.1:' + server.address().port));
  server.once('close', () => db.close());
}

function recordFor(db, table, id) {
  const row = db.prepare(`SELECT document FROM ${table} WHERE id = ?`).get(id);
  return row ? JSON.parse(row.document) : null;
}

const [command, ...args] = process.argv.slice(2);
const store = externalPath(process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry'));
const directory = externalPath(process.env.FACTORY_EVOLUTION_ROOT ?? path.join(store, 'evolution'));
const readOnly = ['prompt', 'export', 'analytics', 'compare', 'benchmark', 'serve', 'backup', 'restore', 'publish'].includes(command);
const db = command === 'restore' ? null : openLedger(directory, readOnly);
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
try {
  let result;
  switch (command) {
    case 'manifest': result = { id: recordManifest(db, captureManifest(process.cwd())) }; break;
    case 'migrate': result = await migrate(db, args[0], process.env.FACTORY_CODEX_ROOT ?? path.join(os.homedir(), '.codex'), store); break;
    case 'prompt': result = getPrompt(db, args[0]); break;
    case 'upgrade': result = migrationAudit(db); break;
    case 'publish': {
      const { publishAnalytics } = await import('./analytics-publication.mjs');
      // publish <target> <cutoff> [approval] [--telemetry-export <dir>]: the public ai-execution-telemetry export.
      const at = args.indexOf('--telemetry-export');
      const telemetry = at >= 0 ? args[at + 1] : null;
      const positional = at >= 0 ? args.filter((_, index) => index !== at && index !== at + 1) : args;
      result = publishAnalytics(db, externalPath(positional[0]), positional[1], positional[2], externalPath, telemetry);
      break;
    }
    case 'backup': result = await backupLedger(db, externalPath(args[0])); break;
    case 'restore': result = restoreLedger(externalPath(args[0]), externalPath(args[1])); break;
    case 'export': result = exportPrompts(db, externalPath(args[0])); break;
    case 'analytics': result = summarize(selectCohort(db, args[0] ? json(args[0]) : {})); break;
    case 'compare': result = compareCohorts(db, json(args[0]), json(args[1])); break;
    case 'benchmark': {
      const { pairs, economics } = json(args[0]);
      result = compareBenchmarks(db, pairs, economics);
      break;
    }
    case 'register': registerImprovement(db, json(args[0])); result = { registered: true }; break;
    case 'serve': serve(db, Number(args[0]), externalPath(args[1])); break;
    default: throw Error('Use manifest, migrate, upgrade, backup, restore, publish, prompt, export, analytics, compare, benchmark, register or serve.');
  }
  if (command !== 'serve') console.log(JSON.stringify(result, null, 2));
} finally {
  if (command !== 'serve') db?.close();
}
