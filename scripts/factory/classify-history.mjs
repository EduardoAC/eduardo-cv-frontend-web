// Deterministic classification backfill for ledger prompt documents.
// Inputs are recorded metadata only (lifecycle, recorded phase, capabilities, paths, usage); prompt text is
// never read. Results go to an additive table keyed by prompt and rule-set version, so original prompt
// documents are never rewritten. Output is limited to counts.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { openLedger, transaction } from './evolution-ledger.mjs';
import { atomicWrite, privateDirectory } from './execution-store.mjs';

export const defaultRulesFile = fileURLToPath(new URL('./classification-rules.json', import.meta.url));
export const unknown = 'unknown';
const versionPattern = /^factory-classification-rules-v[1-9]\d*$/;
const idPattern = /^[a-z][a-z0-9-]{0,63}$/;
const operators = ['in', 'present', 'anyMatch', 'gte', 'lt'];
const canonical = (value) => JSON.stringify(value, (_, item) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);

export function validateRules(table) {
  if (!versionPattern.test(table?.version) || !Array.isArray(table.dimensions) || !table.dimensions.length
    || !Array.isArray(table.rules)) throw Error('Invalid classification rule table.');
  const ids = new Set();
  for (const rule of table.rules) {
    const { when, value } = rule;
    if (!idPattern.test(rule.id) || ids.has(rule.id) || !table.dimensions.includes(rule.dimension)
      || typeof when?.field !== 'string' || !Object.keys(when).some((key) => operators.includes(key))
      || Object.keys(when).some((key) => key !== 'field' && !operators.includes(key))
      || !(typeof value === 'string' ? value && value !== unknown : typeof value?.from === 'string')) {
      throw Error('Invalid classification rule: ' + String(rule.id));
    }
    if (when.anyMatch !== undefined) new RegExp(when.anyMatch);
    ids.add(rule.id);
  }
  return { ...table, digest: createHash('sha256').update(canonical({ version: table.version,
    dimensions: table.dimensions, rules: table.rules })).digest('hex') };
}

export function loadRules(file = defaultRulesFile) {
  return validateRules(JSON.parse(fs.readFileSync(file, 'utf8')));
}

const read = (record, field) => field.split('.').reduce((value, key) => value?.[key], record);

function matches(when, record) {
  const value = read(record, when.field);
  if (when.present !== undefined && (value !== null && value !== undefined) !== when.present) return false;
  if (when.in !== undefined && !when.in.includes(value)) return false;
  if (when.anyMatch !== undefined) {
    const pattern = new RegExp(when.anyMatch);
    if (!Array.isArray(value) || !value.some((item) => typeof item === 'string' && pattern.test(item))) return false;
  }
  if ((when.gte !== undefined || when.lt !== undefined) && !Number.isFinite(value)) return false;
  if (when.gte !== undefined && value < when.gte) return false;
  if (when.lt !== undefined && value >= when.lt) return false;
  return true;
}

// Every dimension resolves to a value with its basis, or to unknown. Disagreeing rules never pick a winner.
export function classify(record, rules) {
  const dimensions = {};
  for (const dimension of rules.dimensions) {
    const hits = rules.rules.filter((rule) => rule.dimension === dimension && matches(rule.when, record))
      .map((rule) => ({ id: rule.id, value: typeof rule.value === 'string' ? rule.value : read(record, rule.value.from) }))
      .filter((hit) => typeof hit.value === 'string' && hit.value);
    const values = new Set(hits.map((hit) => hit.value));
    dimensions[dimension] = values.size === 1
      ? { value: hits[0].value, classificationBasis: 'rule:' + hits[0].id, matchedRules: hits.map((hit) => hit.id) }
      : { value: unknown, classificationBasis: hits.length ? 'conflict' : 'unmatched', matchedRules: hits.map((hit) => hit.id) };
  }
  return { rules: rules.version, rulesDigest: rules.digest, taxonomyVersion: rules.taxonomyVersion ?? null, dimensions };
}

// Coverage before uses the recorded fields as the analytics projection reads them; after uses the backfill.
export function coverage(records, results, rules) {
  const total = records.length;
  const percent = (count) => total ? Math.round((count / total) * 10000) / 100 : 0;
  const recorded = (record, dimension) => typeof record[dimension] === 'string' && record[dimension]
    && record[dimension] !== unknown && record[dimension] !== 'Unattributed';
  return Object.fromEntries(rules.dimensions.map((dimension) => {
    const before = records.filter((record) => recorded(record, dimension)).length;
    const after = results.filter((result) => result.dimensions[dimension].value !== unknown).length;
    const byRule = {};
    const values = {};
    let conflicts = 0;
    for (const result of results) {
      const entry = result.dimensions[dimension];
      if (entry.classificationBasis === 'conflict') conflicts++;
      if (entry.value === unknown) continue;
      byRule[entry.classificationBasis] = (byRule[entry.classificationBasis] ?? 0) + 1;
      values[entry.value] = (values[entry.value] ?? 0) + 1;
    }
    return [dimension, { total, before: { count: before, percent: percent(before) },
      after: { count: after, percent: percent(after) }, conflicts, byRule, values }];
  }));
}

export function ensureClassificationTable(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS prompt_classifications (
    prompt TEXT NOT NULL REFERENCES prompts(id), rules TEXT NOT NULL, rules_digest TEXT NOT NULL,
    source TEXT NOT NULL, document TEXT NOT NULL CHECK (json_valid(document)), applied_utc TEXT NOT NULL,
    PRIMARY KEY(prompt, rules)
  ) STRICT`);
}

// Classifies the stored history documents. A rule-set version is immutable: reapplying it is a no-op, and
// changed rules under an existing version are refused so that a version always names one rule table.
export function backfill(db, rules, { dryRun = false, now = new Date().toISOString() } = {}) {
  const records = db.prepare('SELECT id, history FROM prompts WHERE history IS NOT NULL ORDER BY started, id').all()
    .map((row) => ({ id: row.id, document: JSON.parse(row.history) }));
  const results = records.map((row) => classify(row.document, rules));
  const counts = { classified: records.length, inserted: 0, unchanged: 0 };
  if (!dryRun) {
    ensureClassificationTable(db);
    transaction(db, () => {
      const select = db.prepare('SELECT rules_digest, document FROM prompt_classifications WHERE prompt = ? AND rules = ?');
      const insert = db.prepare('INSERT INTO prompt_classifications VALUES (?, ?, ?, ?, ?, ?)');
      records.forEach((row, index) => {
        const document = JSON.stringify(results[index]);
        const saved = select.get(row.id, rules.version);
        if (saved && (saved.rules_digest !== rules.digest || saved.document !== document)) {
          throw Error('Classification rules changed without a new version.');
        }
        if (saved) counts.unchanged++;
        else { insert.run(row.id, rules.version, rules.digest, 'history', document, now); counts.inserted++; }
      });
    });
  }
  return { rules: rules.version, rulesDigest: rules.digest, ...counts,
    coverage: coverage(records.map((row) => row.document), results, rules) };
}

function main(argv) {
  const options = { ledger: path.join(os.homedir(), '.software-factory', 'telemetry', 'evolution'), rules: defaultRulesFile };
  for (let index = 0; index < argv.length; index++) {
    const flag = argv[index];
    if (flag === '--dry-run') options.dryRun = true;
    else if (['--ledger', '--rules', '--report'].includes(flag) && argv[index + 1]) options[flag.slice(2)] = argv[++index];
    else throw Error('Use [--ledger dir] [--rules file] [--report file] [--dry-run].');
  }
  const rules = loadRules(options.rules);
  const db = openLedger(options.ledger, Boolean(options.dryRun));
  try {
    const result = backfill(db, rules, { dryRun: options.dryRun });
    const report = { generatedUtc: new Date().toISOString(), dryRun: Boolean(options.dryRun), ...result };
    if (options.report) {
      privateDirectory(path.dirname(options.report));
      atomicWrite(options.report, report, true);
    }
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } finally {
    db.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main(process.argv.slice(2));
