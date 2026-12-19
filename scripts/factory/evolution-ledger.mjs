import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { atomicWrite, privateDirectory } from './execution-store.mjs';

export const ledgerVersion = 1;
export const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const idPattern = /^[a-f0-9]{64}$/;
const keyPattern = /^[a-z][a-z0-9-]{0,95}$/;
const outcomes = new Set(['open', 'stop_observed', 'completed', 'interrupted', 'failed', 'unresolved']);
const number = (value) => Number.isFinite(value) && value >= 0 ? value : null;

export const usageMetrics = ['input_tokens', 'cached_input_tokens', 'uncached_input_tokens', 'output_tokens',
  'reasoning_output_tokens', 'total_tokens'];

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
    if (version > ledgerVersion || (readOnly && version !== ledgerVersion)) throw Error('Unsupported ledger version.');
    if (!version) transaction(db, () => db.exec(`
      CREATE TABLE IF NOT EXISTS manifests (id TEXT PRIMARY KEY, document TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS prompts (
        id TEXT PRIMARY KEY, workflow TEXT NOT NULL, started TEXT NOT NULL, outcome TEXT NOT NULL,
        manifest TEXT REFERENCES manifests(id), history TEXT CHECK (history IS NULL OR json_valid(history)),
        live TEXT CHECK (live IS NULL OR json_valid(live))
      ) STRICT;
      CREATE INDEX IF NOT EXISTS prompt_started ON prompts(started, id);
      CREATE INDEX IF NOT EXISTS prompt_workflow ON prompts(workflow);
      CREATE INDEX IF NOT EXISTS prompt_manifest ON prompts(manifest);
      CREATE TABLE IF NOT EXISTS imports (id TEXT PRIMARY KEY, document TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS improvements (
        id TEXT NOT NULL, version INTEGER NOT NULL, experiment TEXT NOT NULL, document TEXT NOT NULL,
        PRIMARY KEY(id, version)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS improvement_prompts (
        id TEXT NOT NULL, version INTEGER NOT NULL, prompt TEXT NOT NULL REFERENCES prompts(id),
        purpose TEXT NOT NULL, PRIMARY KEY(id, version, prompt, purpose),
        FOREIGN KEY (id, version) REFERENCES improvements(id, version)
      ) STRICT;
      PRAGMA user_version = ${ledgerVersion};
    `));
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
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
  const { input_tokens: input, cached_input_tokens: cached } = result;
  if (input !== null && cached !== null && cached <= input) result.uncached_input_tokens = input - cached;
  return result;
}

export function promptDocument(record) {
  const instant = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value))
    ? new Date(value).toISOString() : null;
  if (!idPattern.test(record.id) || !idPattern.test(record.workflow) || !instant(record.started)
    || !outcomes.has(record.outcome)) throw Error('Invalid prompt identity, start or lifecycle.');
  const label = (value) => typeof value === 'string' && /^[\w.:/-]{1,96}$/.test(value) ? value : null;
  return {
    id: record.id, workflow: record.workflow, started: instant(record.started), finished: instant(record.finished),
    outcome: record.outcome, cutoff: instant(record.cutoff),
    category: label(record.category), provider: label(record.provider), servedModel: label(record.servedModel),
    reportedModel: label(record.reportedModel), configuredModel: label(record.configuredModel), reasoning: label(record.reasoning),
    repositoryCommit: typeof record.repositoryCommit === 'string' && /^[a-f0-9]{40}$/.test(record.repositoryCommit)
      ? record.repositoryCommit : null,
    usage: metrics(record.usage), contextFootprint: number(record.contextFootprint), duration: number(record.duration),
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
  };
}

export function recordHistory(db, record) {
  const prompt = promptDocument(record);
  db.prepare(`INSERT INTO prompts (id, workflow, started, outcome, history) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET history = excluded.history,
      started = CASE WHEN prompts.live IS NULL THEN excluded.started ELSE prompts.started END,
      outcome = CASE WHEN prompts.live IS NULL THEN excluded.outcome ELSE prompts.outcome END
    WHERE prompts.workflow = excluded.workflow AND (
      prompts.history IS NULL OR
      (json_extract(excluded.history, '$.cutoff') >= json_extract(prompts.history, '$.cutoff'))
    )`).run(prompt.id, prompt.workflow, prompt.started, prompt.outcome, JSON.stringify(prompt));
}

export function recordLive(db, record, manifest = null) {
  const prompt = promptDocument(record);
  db.prepare(`INSERT INTO prompts (id, workflow, started, outcome, manifest, live) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET live = excluded.live, started = excluded.started, outcome = excluded.outcome,
      manifest = coalesce(prompts.manifest, excluded.manifest)
    WHERE prompts.workflow = excluded.workflow AND (
      prompts.live IS NULL OR
      ((prompts.outcome IN ('open', 'stop_observed') OR prompts.outcome = excluded.outcome) AND
        coalesce(json_extract(excluded.live, '$.cutoff'), '') >= coalesce(json_extract(prompts.live, '$.cutoff'), ''))
    )`).run(prompt.id, prompt.workflow, prompt.started, prompt.outcome, manifest, JSON.stringify(prompt));
}

function rowDocument(row) {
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
