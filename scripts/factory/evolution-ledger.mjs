import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { atomicWrite, privateDirectory } from './execution-store.mjs';

import { applyMigrations, initializeLedgerV1, ledgerVersion, migrationAudit } from './ledger-migrations.mjs';
import { assertExactModelUsage, costReasons, NO_RATE_EVIDENCE, UNATTRIBUTED } from './model-usage.mjs';

export { ledgerVersion };
export const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const idPattern = /^[a-f0-9]{64}$/;
const keyPattern = /^[a-z][a-z0-9-]{0,95}$/;
const outcomes = new Set(['open', 'stop_observed', 'completed', 'interrupted', 'failed', 'unresolved']);
const number = (value) => Number.isFinite(value) && value >= 0 ? value : null;

// Canonical usage across providers; see provider-usage.mjs. Cache writes are a separate input dimension.
export const usageMetrics = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'uncached_input_tokens',
  'output_tokens', 'reasoning_output_tokens', 'total_tokens'];
const captureSources = new Set(['automatic', 'reconciled', 'backfill', 'import']);

export function openLedger(directory, readOnly = false) {
  if (!readOnly) privateDirectory(directory);
  const stat = fs.lstatSync(directory);
  if (!stat.isDirectory() || stat.uid !== process.getuid() || stat.mode & 0o077) throw Error('Private ledger directory required.');
  const file = path.join(directory, 'evolution.sqlite');
  if (fs.existsSync(file)) {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.uid !== process.getuid() || stat.mode & 0o077) throw Error('Private ledger file required.');
  } else if (!readOnly) {
    try { fs.closeSync(fs.openSync(file, 'wx', 0o600)); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
  const db = new DatabaseSync(file, { readOnly, timeout: 5000 });
  try {
    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    if (version > ledgerVersion || (readOnly && !version)) throw Error('Unsupported ledger version.');
    if (readOnly || version === ledgerVersion) {
      migrationAudit(db);
      return db;
    }
    if (version) preserveBeforeMigration(db, directory, version);
    transaction(db, () => {
      const current = db.prepare('PRAGMA user_version').get().user_version;
      if (!current) initializeLedgerV1(db);
      applyMigrations(db);
    });
    db.exec('PRAGMA journal_mode = WAL');
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

// Keep a consistent owner-only copy before any automatic schema upgrade so that an older
// release can still be restored. A failed copy stops the upgrade.
function preserveBeforeMigration(db, directory, version) {
  const folder = path.join(directory, 'pre-migration');
  privateDirectory(folder);
  const file = path.join(folder, 'evolution-v' + version + '-' + new Date().toISOString().replace(/[:.]/g, '-')
    + '-' + randomUUID() + '.sqlite');
  fs.closeSync(fs.openSync(file, 'wx', 0o600));
  db.prepare('VACUUM INTO ?').run(file);
  return file;
}

export function transaction(db, action) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = action();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function recordManifest(db, document) {
  const id = digest(document);
  db.prepare('INSERT OR IGNORE INTO manifests VALUES (?, ?)').run(id, JSON.stringify(document));
  return id;
}

function metrics(usage) {
  const result = Object.fromEntries(usageMetrics.map((key) => [key, number(usage?.[key])]));
  const { input_tokens: input, cached_input_tokens: cached, cache_write_input_tokens: written } = result;
  if (input !== null && cached !== null && cached + (written ?? 0) <= input) {
    result.uncached_input_tokens = input - cached - (written ?? 0);
  }
  return result;
}

// Per-model usage. Records without it get the single-model form the v3 migration also writes: the
// served (or reported) model, or "unattributed", carries the whole measured total.
export function modelUsageDocument(value, usage, fallback) {
  const label = (key) => key === UNATTRIBUTED || (typeof key === 'string' && /^[\w.:/-]{1,96}$/.test(key));
  let source = value;
  if (source === undefined) {
    if (!Number.isSafeInteger(usage?.total_tokens)) return null;
    source = { [fallback.model ?? UNATTRIBUTED]: { requests: fallback.requests, usage,
      estimatedCost: null, currency: null, costReason: NO_RATE_EVIDENCE } };
  }
  if (source === null) return null;
  if (typeof source !== 'object' || Array.isArray(source)) throw Error('Invalid per-model usage.');
  const entries = Object.entries(source).map(([key, entry]) => {
    if (!label(key) || !entry || typeof entry !== 'object') throw Error('Invalid per-model usage.');
    const estimatedCost = number(entry.estimatedCost);
    return [key, { requests: number(entry.requests), usage: metrics(entry.usage), estimatedCost,
      currency: estimatedCost !== null && /^[A-Z]{3}$/.test(entry.currency ?? '') ? entry.currency : null,
      costReason: estimatedCost === null ? (costReasons.has(entry.costReason) ? entry.costReason : NO_RATE_EVIDENCE) : null }];
  });
  const result = Object.fromEntries(entries.sort(([a], [b]) =>
    a === UNATTRIBUTED ? 1 : b === UNATTRIBUTED ? -1 : a < b ? -1 : a > b ? 1 : 0));
  assertExactModelUsage(usage, result);
  return result;
}

export function promptDocument(record) {
  const instant = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value))
    ? new Date(value).toISOString() : null;
  if (!idPattern.test(record.id) || !idPattern.test(record.workflow) || !instant(record.started)
    || !outcomes.has(record.outcome)) throw Error('Invalid prompt identity, start or lifecycle.');
  const label = (value) => typeof value === 'string' && /^[\w.:/-]{1,96}$/.test(value) ? value : null;
  const usage = metrics(record.usage);
  return {
    id: record.id, workflow: record.workflow, started: instant(record.started), finished: instant(record.finished),
    outcome: record.outcome, cutoff: instant(record.cutoff),
    category: label(record.category), intent: label(record.intent), domain: label(record.domain),
    contentType: label(record.contentType), complexity: label(record.complexity),
    taxonomyVersion: 'factory-prompt-v1', provider: label(record.provider), client: label(record.client),
    capture: captureSources.has(record.capture) ? record.capture : null, servedModel: label(record.servedModel),
    reportedModel: label(record.reportedModel), configuredModel: label(record.configuredModel), reasoning: label(record.reasoning),
    repositoryCommit: typeof record.repositoryCommit === 'string' && /^[a-f0-9]{40}$/.test(record.repositoryCommit)
      ? record.repositoryCommit : null,
    usage, contextFootprint: number(record.contextFootprint), duration: number(record.duration),
    requests: number(record.requests), delegates: number(record.delegates), tools: number(record.tools),
    skills: number(record.skills), retries: number(record.retries), failures: number(record.failures),
    quality: number(record.quality), acceptanceCoverage: number(record.acceptanceCoverage),
    estimatedCost: number(record.estimatedCost), actualCost: number(record.actualCost),
    currency: typeof record.currency === 'string' && /^[A-Z]{3}$/.test(record.currency) ? record.currency : null,
    capabilities: [...new Set((record.capabilities ?? []).map(label).filter(Boolean))].sort(),
    // Only opaque identifiers from a verified canonical hierarchy cross into this index.
    hierarchy: (record.hierarchy ?? []).map(({ id, parent }) => {
      if (!idPattern.test(id) || !idPattern.test(parent)) throw Error('Invalid hierarchy identity.');
      return { id, parent };
    }),
    modelUsage: modelUsageDocument(record.modelUsage, usage, {
      model: label(record.servedModel) ?? label(record.reportedModel), requests: number(record.requests) }),
  };
}

export function recordHistory(db, record) {
  const prompt = promptDocument(record);
  db.prepare(`INSERT INTO prompts (id, workflow, started, outcome, history) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET history = excluded.history,
      started = CASE WHEN json_extract(prompts.live, '$.finished') IS NULL THEN excluded.started ELSE prompts.started END,
      outcome = CASE WHEN json_extract(prompts.live, '$.finished') IS NULL THEN excluded.outcome ELSE prompts.outcome END
    WHERE prompts.workflow = excluded.workflow AND (
      prompts.history IS NULL OR
      (json_extract(excluded.history, '$.cutoff') >= json_extract(prompts.history, '$.cutoff'))
    )`).run(prompt.id, prompt.workflow, prompt.started, prompt.outcome, JSON.stringify(prompt));
}

export function recordLive(db, record, manifest = null) {
  const prompt = promptDocument(record);
  return db.prepare(`INSERT INTO prompts (id, workflow, started, outcome, manifest, live) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET live = excluded.live,
      started = CASE WHEN prompts.history IS NOT NULL AND json_extract(excluded.live, '$.finished') IS NULL
        THEN json_extract(prompts.history, '$.started') ELSE excluded.started END,
      outcome = CASE WHEN prompts.history IS NOT NULL AND json_extract(excluded.live, '$.finished') IS NULL
        THEN json_extract(prompts.history, '$.outcome') ELSE excluded.outcome END,
      manifest = coalesce(prompts.manifest, excluded.manifest)
    WHERE prompts.workflow = excluded.workflow AND (
      prompts.live IS NULL OR
      ((json_extract(prompts.live, '$.outcome') IN ('open', 'stop_observed')
          OR json_extract(prompts.live, '$.outcome') = excluded.outcome) AND
        coalesce(json_extract(excluded.live, '$.cutoff'), '') >= coalesce(json_extract(prompts.live, '$.cutoff'), ''))
    )`).run(prompt.id, prompt.workflow, prompt.started, prompt.outcome, manifest, JSON.stringify(prompt));
}

// History finalization, shared by both providers. A live record moves to history once it is terminal
// (completed, interrupted or failed, with a finish time). A root left at stop_observed moves only through
// the sweep below. recordHistory keeps the record with the latest cutoff, so this is idempotent.
export const terminalOutcomes = new Set(['completed', 'interrupted', 'failed']);

export function finalizeHistory(db, record) {
  if (!terminalOutcomes.has(record.outcome) || !record.finished) return false;
  recordHistory(db, record);
  return true;
}

// B1 sweep: a root whose provider never sent a terminal signal (Codex can send Stop before task_complete,
// and a session's last turn may never be reconciled) is frozen into history as stop_observed once its last
// observed counter is older than the age limit. It is not relabelled as completed: nothing is inferred.
// A later terminal capture still replaces the live record, and the selected record follows it.
export const STOP_OBSERVED_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function sweepStopObserved(db, { now = Date.now(), maxAgeMs = STOP_OBSERVED_MAX_AGE_MS, provider = null } = {}) {
  const limit = new Date(now - maxAgeMs).toISOString();
  const rows = db.prepare(`SELECT live FROM prompts WHERE history IS NULL
      AND json_extract(live, '$.outcome') = 'stop_observed'
      AND coalesce(json_extract(live, '$.cutoff'), json_extract(live, '$.started')) < ?
      AND (? IS NULL OR json_extract(live, '$.provider') = ?)`).all(limit, provider, provider);
  for (const { live } of rows) recordHistory(db, JSON.parse(live));
  return rows.length;
}

export function recordInvocations(db, prompt, invocations) {
  const select = db.prepare('SELECT document FROM prompt_invocations WHERE prompt = ? AND id = ?');
  const insert = db.prepare(`INSERT INTO prompt_invocations VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(prompt, id) DO UPDATE SET capability = excluded.capability, version = excluded.version,
      document = excluded.document`);
  for (const row of invocations) {
    if (!idPattern.test(row.id) || !idPattern.test(row.parent) || !['agent', 'skill', 'tool'].includes(row.kind)
      || !/^(agents|skills|tools)\/[a-z0-9][a-z0-9-]*$/.test(row.capability)) continue;
    const previous = JSON.parse(select.get(prompt, row.id)?.document ?? 'null');
    const capability = previous && !previous.capability.endsWith('/unknown') ? previous.capability : row.capability;
    if (previous && (previous.parent !== row.parent || previous.kind !== row.kind
      || (capability !== row.capability && !row.capability.endsWith('/unknown'))
      || (previous.version != null && row.version != null && previous.version !== row.version))) {
      throw Error('Conflicting observed invocation identity.');
    }
    const evidence = Object.fromEntries(Object.entries(row).filter(([, value]) => value != null));
    // A Claude agent re-derives its model fields from the whole transcript on every pass, so the latest
    // values replace earlier ones, nulls included: a second model makes a stored single model stale.
    const derived = row.kind === 'agent' && Array.isArray(row.models)
      ? Object.fromEntries(['model', 'models', 'exclusiveUsage', 'modelUsage', 'estimatedCost', 'currency']
        .filter((key) => Object.hasOwn(row, key)).map((key) => [key, row[key] ?? null])) : {};
    const version = previous?.version ?? row.version ?? null;
    const state = { ...row, ...previous, ...evidence, ...derived, capability, version };
    insert.run(prompt, row.id, state.parent, state.kind, capability, version, JSON.stringify(state));
  }
}

// A Claude Code harness turn (task notification, subagent or peer message, system reminder) that an earlier
// adapter indexed as its own prompt now folds into the owner's prompt, which carries its usage. The folded row and
// its dependent rows are removed only when the owner's row exists and no improvement names the folded prompt; the
// removal is logged in ledger_changes like any other change. Returns whether a row was removed.
export function retireFoldedPrompt(db, id, owner) {
  if (!idPattern.test(id) || !idPattern.test(owner) || id === owner) return false;
  const row = db.prepare(`SELECT json_extract(coalesce(live, history), '$.provider') AS provider, workflow FROM prompts WHERE id = ?`).get(id);
  const kept = db.prepare('SELECT workflow FROM prompts WHERE id = ?').get(owner);
  if (row?.provider !== 'anthropic' || kept?.workflow !== row.workflow) return false;
  if (db.prepare('SELECT 1 FROM improvement_prompts WHERE prompt = ? LIMIT 1').get(id)) return false;
  const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((table) => table.name));
  for (const table of ['prompt_invocations', 'prompt_capabilities', 'prompt_originals', 'prompt_classifications']) {
    if (tables.has(table)) db.prepare(`DELETE FROM ${table} WHERE prompt = ?`).run(id);
  }
  db.prepare('DELETE FROM prompts WHERE id = ?').run(id);
  db.prepare("INSERT INTO ledger_changes(kind, subject) VALUES ('prompt', ?)").run(id);
  return true;
}

export function recordOriginalDigest(db, prompt, sha256) {
  if (!idPattern.test(sha256)) throw Error('Invalid first-submission digest.');
  db.prepare("INSERT OR IGNORE INTO prompt_originals VALUES (?, ?, 'native_submit_envelope')").run(prompt, sha256);
}

export function pageInvocations(db, prompt, offset) {
  if (!idPattern.test(prompt)) return null;
  if (db.prepare('PRAGMA user_version').get().user_version < 2) {
    return { count: 0, nextOffset: null, invocations: [], coverage: 'legacy_details_unavailable' };
  }
  const count = db.prepare('SELECT count(*) AS count FROM prompt_invocations WHERE prompt = ?').get(prompt).count;
  const invocations = db.prepare(`SELECT document FROM prompt_invocations WHERE prompt = ?
      ORDER BY json_extract(document, '$.started'), id LIMIT 100 OFFSET ?`)
    .all(prompt, offset).map(({ document }) => JSON.parse(document));
  return { count, nextOffset: offset + 100 < count ? offset + 100 : null, invocations,
    coverage: count ? 'observed_invocations_only' : 'details_unavailable' };
}

export function rowDocument(row) {
  const live = JSON.parse(row.live);
  const history = JSON.parse(row.history);
  const current = live?.finished || !history ? live : history;
  return { ...current, manifest: row.manifest, source: current === live ? 'canonical' : 'history' };
}

export function getPrompt(db, id) {
  if (!idPattern.test(id)) return null;
  const row = db.prepare('SELECT * FROM prompts WHERE id = ?').get(id);
  return row ? rowDocument(row) : null;
}

export function* promptRows(db) {
  for (const row of db.prepare('SELECT * FROM prompts ORDER BY started, id').iterate()) yield rowDocument(row);
}

export function exportPrompts(db, directory) {
  privateDirectory(directory);
  // Read a single snapshot and address the export by its exact contents.
  const prompts = [...promptRows(db)];
  const revision = digest(prompts);
  const target = path.join(directory, revision);
  privateDirectory(target);
  const entries = prompts.map((record) => {
    const file = record.id + '.json';
    writeImmutable(path.join(target, file), record);
    return { id: record.id, file, digest: digest(record) };
  });
  const result = { version: ledgerVersion, revision, count: entries.length, entries };
  writeImmutable(path.join(target, 'manifest.json'), result);
  return { directory: target, revision, count: entries.length };
}

function writeImmutable(file, record) {
  try { atomicWrite(file, record, false); }
  catch (error) {
    if (error.code !== 'EEXIST' || digest(JSON.parse(fs.readFileSync(file, 'utf8'))) !== digest(record)) throw error;
  }
}

export function registerImprovement(db, record) {
  const { id, version, experiment, prompts = {} } = record;
  if (!keyPattern.test(id) || !keyPattern.test(experiment) || !Number.isSafeInteger(version) || version < 1
    || !['title', 'problem', 'hypothesis', 'description', 'rollback', 'outcome'].every((key) =>
      typeof record[key] === 'string' && record[key].trim())
    || !Array.isArray(record.capabilities) || !record.capabilities.length || !Array.isArray(record.expectedBenefits)) {
    throw Error('Invalid improvement revision.');
  }
  const document = JSON.stringify(record);
  transaction(db, () => {
    const previous = db.prepare('SELECT * FROM improvements WHERE id = ? ORDER BY version DESC LIMIT 1').get(id);
    const saved = db.prepare('SELECT document FROM improvements WHERE id = ? AND version = ?').get(id, version);
    if (saved?.document === document) return;
    if (version !== (previous?.version ?? 0) + 1 || (previous && previous.experiment !== experiment)) {
      throw Error('Improvement revisions must be immutable, sequential and stay in their experiment.');
    }
    db.prepare('INSERT INTO improvements VALUES (?, ?, ?, ?)').run(id, version, experiment, document);
    const link = db.prepare('INSERT INTO improvement_prompts VALUES (?, ?, ?, ?)');
    for (const [purpose, ids] of Object.entries(prompts)) {
      if (!['baseline', 'candidate', 'implementation', 'verification'].includes(purpose) || !Array.isArray(ids)) {
        throw Error('Unknown improvement evidence purpose.');
      }
      for (const prompt of new Set(ids)) link.run(id, version, prompt, purpose);
    }
  });
}
