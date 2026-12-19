#!/usr/bin/env node
// Fail-closed privacy scan for public Factory analytics surfaces.
//
// Scans a private snapshot folder, the static export folder (resolved from `distDir` in next.config.*) and
// `public/factory-analytics` when present. It looks for every private identifier held in the evolution ledger
// (opened read-only), absolute user paths and the secret pattern used by analytics-publication.mjs.
// The report names files and hash prefixes only: it never prints a matched value.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

// Keep in step with `secret` in scripts/factory/analytics-publication.mjs (a test checks the two stay equal).
export const secretPattern = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk-[a-zA-Z0-9_-]{24,}|gh[pousr]_[a-zA-Z0-9]{30,}|AKIA[A-Z0-9]{16})\b/;
export const userPathPatterns = [/\/Users\/[^/\s"'`<>]*/g, /\.software-factory\b/g];
export const scannableExtensions = new Set(['.html', '.htm', '.js', '.mjs', '.cjs', '.json', '.css', '.txt', '.map',
  '.xml', '.svg', '.webmanifest']);
export const requiredExportFiles = ['index.html', 'projects/software-factory.html',
  'projects/software-factory/analytics.html'];
export const defaultLedger = path.join(os.homedir(), '.software-factory', 'telemetry', 'evolution', 'evolution.sqlite');

// Columns that hold private identifiers. Absent tables or columns are skipped; the ledger must still yield some.
const privateColumns = [
  ['prompts', 'id'], ['prompts', 'workflow'], ['prompts', 'manifest'], ['manifests', 'id'], ['imports', 'id'],
  ['prompt_originals', 'prompt'], ['prompt_originals', 'sha256'], ['prompt_invocations', 'prompt'],
  ['prompt_invocations', 'id'], ['prompt_invocations', 'parent'], ['prompt_capabilities', 'prompt'],
  ['improvement_prompts', 'prompt'], ['manifest_definitions', 'manifest'], ['ledger_changes', 'subject'],
];
const minimumIdentifierLength = 12;
const prefixLength = 12;
const configNames = ['next.config.js', 'next.config.mjs', 'next.config.cjs', 'next.config.ts', 'next.config.mts'];

class ScanFailure extends Error {
  constructor(code, detail) { super(code + (detail ? ': ' + detail : '')); this.code = code; this.detail = detail; }
}

const digest = (value) => createHash('sha256').update(String(value)).digest('hex').slice(0, 12);
const quoteName = (name) => '"' + name.replaceAll('"', '""') + '"';

export function loadPrivateIdentifiers(ledgerFile) {
  if (!fs.existsSync(ledgerFile)) throw new ScanFailure('ledger-missing', ledgerFile);
  if (!fs.statSync(ledgerFile).isFile()) throw new ScanFailure('ledger-not-file', ledgerFile);
  const db = new DatabaseSync(ledgerFile, { readOnly: true, timeout: 5000 });
  const values = new Set();
  const sources = {};
  let ignoredShort = 0;
  try {
    const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(({ name }) => name));
    for (const [table, column] of privateColumns) {
      if (!tables.has(table)) continue;
      const columns = new Set(db.prepare('PRAGMA table_info(' + quoteName(table) + ')').all().map(({ name }) => name));
      if (!columns.has(column)) continue;
      let count = 0;
      for (const row of db.prepare('SELECT DISTINCT ' + quoteName(column) + ' AS value FROM ' + quoteName(table)
        + ' WHERE ' + quoteName(column) + ' IS NOT NULL').all()) {
        const value = String(row.value).trim();
        if (value.length < minimumIdentifierLength) { ignoredShort += 1; continue; }
        values.add(value);
        count += 1;
      }
      sources[table + '.' + column] = count;
    }
  } finally {
    db.close();
  }
  if (!values.size) throw new ScanFailure('ledger-no-identifiers', ledgerFile);
  return { values, sources, ignoredShort };
}

// Alphanumeric identifiers are matched as whole tokens, case-insensitively, and by their leading 12 characters so a
// shortened identifier is caught too. Other identifiers are matched as plain substrings.
function buildMatcher(values) {
  const tokens = new Map();
  const prefixes = new Map();
  const substrings = [];
  for (const value of values) {
    if (/^[A-Za-z0-9]+$/.test(value)) {
      const lower = value.toLowerCase();
      tokens.set(lower, value);
      if (lower.length >= 2 * prefixLength) prefixes.set(lower.slice(0, prefixLength), value);
    } else {
      substrings.push(value);
    }
  }
  return (text) => {
    const found = new Map();
    for (const [token] of text.matchAll(/[A-Za-z0-9]{12,}/g)) {
      const lower = token.toLowerCase();
      const value = tokens.get(lower) ?? (lower.length >= prefixLength ? prefixes.get(lower.slice(0, prefixLength)) : undefined);
      if (value !== undefined) found.set(value, tokens.has(lower) ? 'private-identifier' : 'private-identifier-prefix');
    }
    for (const value of substrings) if (text.includes(value)) found.set(value, 'private-identifier');
    return found;
  };
}

export function resolveExportDirectory(root) {
  const configName = configNames.find((name) => fs.existsSync(path.join(root, name)));
  if (!configName) throw new ScanFailure('next-config-missing', root);
  const source = fs.readFileSync(path.join(root, configName), 'utf8');
  const distDir = source.match(/\bdistDir\s*:\s*(['"`])([^'"`$\n]+)\1/);
  if (distDir) return { config: configName, distDir: distDir[2], directory: path.resolve(root, distDir[2]) };
  if (/\bdistDir\s*:/.test(source)) throw new ScanFailure('dist-dir-unresolved', configName);
  if (/\boutput\s*:\s*(['"`])export\1/.test(source)) {
    return { config: configName, distDir: 'out', directory: path.resolve(root, 'out') };
  }
  throw new ScanFailure('static-export-not-configured', configName);
}

function walk(directory) {
  const scannable = [];
  let skipped = 0;
  const visit = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile() && scannableExtensions.has(path.extname(entry.name).toLowerCase())) scannable.push(full);
      else skipped += 1;
    }
  };
  visit(directory);
  return { scannable: scannable.sort(), skipped };
}

function scanTarget(target, matcher) {
  const result = { name: target.name, path: target.directory, files: 0, skippedFiles: 0, hits: 0, findings: [],
    failures: [] };
  if (!fs.existsSync(target.directory)) {
    result.failures.push({ code: 'target-missing', target: target.name });
    return result;
  }
  if (!fs.statSync(target.directory).isDirectory()) {
    result.failures.push({ code: 'target-not-directory', target: target.name });
    return result;
  }
  const { scannable, skipped } = walk(target.directory);
  result.files = scannable.length;
  result.skippedFiles = skipped;
  if (!scannable.length) result.failures.push({ code: 'target-empty', target: target.name });
  for (const file of target.required ?? []) {
    if (!fs.existsSync(path.join(target.directory, file))) {
      result.failures.push({ code: 'export-route-missing', target: target.name, file });
    }
  }
  for (const file of scannable) {
    const text = fs.readFileSync(file, 'utf8');
    const relative = path.relative(target.directory, file);
    const record = (kind, value) => result.findings.push({ kind, file: relative, hash: digest(value) });
    for (const [value, kind] of matcher(text)) record(kind, value);
    for (const pattern of userPathPatterns) {
      for (const value of new Set(Array.from(text.matchAll(pattern), ([match]) => match))) record('user-path', value);
    }
    const secret = text.match(secretPattern);
    if (secret) record('secret-pattern', secret[0]);
  }
  result.hits = result.findings.length;
  if (result.hits) result.failures.push({ code: 'privacy-hit', target: target.name, hits: result.hits });
  return result;
}

export function scanPublicPrivacy({ root = process.cwd(), snapshots = [], ledger = defaultLedger } = {}) {
  const report = { version: 1, scannedAt: new Date().toISOString(), passed: false, ledger: null, export: null,
    targets: [], failures: [] };
  const fail = (error) => {
    if (!(error instanceof ScanFailure)) throw error;
    report.failures.push({ code: error.code, ...(error.detail ? { detail: error.detail } : {}) });
  };
  let identifiers;
  try {
    identifiers = loadPrivateIdentifiers(ledger);
    report.ledger = { path: ledger, identifiers: identifiers.values.size, sources: identifiers.sources,
      ignoredShort: identifiers.ignoredShort };
  } catch (error) { fail(error); }

  const targets = [];
  if (!snapshots.length) report.failures.push({ code: 'snapshot-argument-missing' });
  snapshots.forEach((directory, index) => targets.push({ name: snapshots.length > 1 ? 'snapshot-' + (index + 1)
    : 'snapshot', directory: path.resolve(directory) }));
  try {
    report.export = resolveExportDirectory(root);
    targets.push({ name: 'export', directory: report.export.directory, required: requiredExportFiles });
  } catch (error) { fail(error); }
  const publicAnalytics = path.join(root, 'public', 'factory-analytics');
  if (fs.existsSync(publicAnalytics)) targets.push({ name: 'public-factory-analytics', directory: publicAnalytics });

  const matcher = identifiers ? buildMatcher(identifiers.values) : () => new Map();
  for (const target of targets) {
    const result = scanTarget(target, matcher);
    report.targets.push(result);
    report.failures.push(...result.failures);
  }
  report.passed = report.failures.length === 0;
  return report;
}

function parseArguments(argv) {
  const options = { snapshots: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (!['--snapshot', '--root', '--ledger', '--output'].includes(flag)) throw new ScanFailure('usage', flag);
    if (value === undefined || value.startsWith('--')) throw new ScanFailure('usage', flag + ' needs a value');
    index += 1;
    if (flag === '--snapshot') options.snapshots.push(value);
    else options[flag.slice(2)] = path.resolve(value);
  }
  return options;
}

function summarise(report) {
  const lines = [];
  for (const target of report.targets) {
    lines.push(target.name + ': ' + target.files + ' scannable files, ' + target.hits + ' hits');
    for (const finding of target.findings) lines.push('  ' + finding.kind + ' ' + finding.hash + ' ' + finding.file);
  }
  for (const failure of report.failures) {
    lines.push('FAIL ' + failure.code + (failure.target ? ' [' + failure.target + ']' : '')
      + (failure.file ? ' ' + failure.file : '') + (failure.detail ? ' ' + failure.detail : ''));
  }
  lines.push(report.passed ? 'Privacy scan passed.' : 'Privacy scan failed.');
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
  } catch (error) {
    console.error('FAIL ' + error.message + '\nUsage: scan-public-privacy.mjs --snapshot <dir> [--snapshot <dir>]'
      + ' [--root <repo>] [--ledger <evolution.sqlite>] [--output <report.json>]');
    process.exit(2);
  }
  const report = scanPublicPrivacy({ root: options.root ?? process.cwd(), snapshots: options.snapshots,
    ledger: options.ledger ?? defaultLedger });
  if (options.output) {
    fs.mkdirSync(path.dirname(options.output), { recursive: true, mode: 0o700 });
    fs.writeFileSync(options.output, JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
  }
  console.log(summarise(report));
  process.exitCode = report.passed ? 0 : 1;
}
