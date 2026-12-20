#!/usr/bin/env node
// Fail-closed privacy scan for public Factory analytics surfaces.
//
// Scans a private snapshot folder (by default a fresh temporary public telemetry export), the static export folder
// (resolved from `distDir` in next.config.*) and `public/factory-analytics` when present. It looks for every private identifier held in the evolution ledger
// (opened read-only), absolute user paths and the secret pattern used by analytics-publication.mjs.
// The report names files and hash prefixes only: it never prints a matched value.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { aiet } from './aiet.mjs';

// Keep in step with `secret` in scripts/factory/analytics-publication.mjs (a test checks the two stay equal).
export const secretPattern = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk-[a-zA-Z0-9_-]{24,}|gh[pousr]_[a-zA-Z0-9]{30,}|AKIA[A-Z0-9]{16})\b/;
export const userPathPatterns = [/\/Users\/[^/\s"'`<>]*/g, /\/home\/[^/\s"'`<>]+/g,
  /\b[A-Za-z]:(?:\\{1,2})Users(?:\\{1,2})[^\\\s"'`<>]+/g, /\.software-factory\b/g];
export const scannableExtensions = new Set(['.html', '.htm', '.js', '.mjs', '.cjs', '.json', '.css', '.txt', '.map',
  '.xml', '.svg', '.webmanifest']);
export const requiredExportFiles = ['index.html', 'projects/software-factory.html',
  'projects/software-factory/analytics.html'];
export const defaultLedger = path.join(os.homedir(), '.software-factory', 'telemetry', 'evolution', 'evolution.sqlite');
// Native session archives: their file names are the provider session IDs. Absent folders are skipped.
export const defaultNativeRoots = [path.join(os.homedir(), '.codex', 'sessions'), path.join(os.homedir(), '.claude', 'projects')];
// JSON document columns whose nested IDs (native UUIDs and hex64 ledger IDs) are private too.
const documentColumns = [['prompts', 'history'], ['prompts', 'live'], ['prompt_invocations', 'document'], ['imports', 'document']];
const uuidPattern = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

// Columns that hold private identifiers. Absent tables or columns are skipped; the ledger must still yield some.
const privateColumns = [
  ['prompts', 'id'], ['prompts', 'workflow'], ['prompts', 'manifest'], ['manifests', 'id'], ['imports', 'id'],
  ['prompt_originals', 'prompt'], ['prompt_originals', 'sha256'], ['prompt_invocations', 'prompt'],
  ['prompt_invocations', 'id'], ['prompt_invocations', 'parent'], ['prompt_capabilities', 'prompt'],
  ['improvement_prompts', 'prompt'], ['manifest_definitions', 'manifest'], ['ledger_changes', 'subject'],
];
const minimumIdentifierLength = 12;
const prefixLength = 12;
// A hex run that starts with this many characters of a private hex ID counts as a shortened form of it.
const hexPrefixLength = 8;
const base64PrefixLength = 16;
const configNames = ['next.config.js', 'next.config.mjs', 'next.config.cjs', 'next.config.ts', 'next.config.mts'];

class ScanFailure extends Error {
  constructor(code, detail) { super(code + (detail ? ': ' + detail : '')); this.code = code; this.detail = detail; }
}

const digest = (value) => createHash('sha256').update(String(value)).digest('hex').slice(0, 12);
const quoteName = (name) => '"' + name.replaceAll('"', '""') + '"';

export function loadPrivateIdentifiers(ledgerFile, nativeRoots = []) {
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
    for (const [table, column] of documentColumns) {
      if (!tables.has(table)) continue;
      const columns = new Set(db.prepare('PRAGMA table_info(' + quoteName(table) + ')').all().map(({ name }) => name));
      if (!columns.has(column)) continue;
      const before = values.size;
      for (const row of db.prepare('SELECT ' + quoteName(column) + ' AS value FROM ' + quoteName(table)
        + ' WHERE ' + quoteName(column) + ' IS NOT NULL').iterate()) {
        for (const [uuid] of String(row.value).matchAll(uuidPattern)) values.add(uuid.toLowerCase());
        for (const [id] of String(row.value).matchAll(/\b[0-9a-f]{64}\b/g)) values.add(id);
      }
      sources[table + '.' + column + ' (nested IDs)'] = values.size - before;
    }
  } finally {
    db.close();
  }
  for (const root of nativeRoots) {
    if (!fs.existsSync(root)) continue;
    const before = values.size;
    const visit = (directory, depth) => {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        for (const [uuid] of entry.name.matchAll(uuidPattern)) values.add(uuid.toLowerCase());
        if (entry.isDirectory() && depth < 6) visit(path.join(directory, entry.name), depth + 1);
      }
    };
    visit(root, 0);
    sources['native session names'] = (sources['native session names'] ?? 0) + values.size - before;
  }
  if (!values.size) throw new ScanFailure('ledger-no-identifiers', ledgerFile);
  return { values, sources, ignoredShort };
}

const base64 = (buffer) => buffer.toString('base64').replace(/=+$/, '');
const base64url = (buffer) => buffer.toString('base64url');

// Identifiers are compared after lower-casing and removing dashes, so upper-case and dash-free UUIDs match.
// Whole tokens match exactly or by their leading 12 characters. Hex IDs also match inside a longer hex run (an ID
// glued to other characters) and by a leading 8-character prefix at the start of a hex run. Base64 and base64url
// encodings of each ID, as text and as bytes for hex IDs, match as whole tokens or by a 16-character prefix.
function buildMatcher(values) {
  const tokens = new Map();
  const prefixes = new Map();
  const hexPrefixes = new Map();
  const encoded = new Map();
  const encodedPrefixes = new Map();
  const substrings = [];
  for (const value of values) {
    const normal = value.toLowerCase().replaceAll('-', '');
    if (!/^[a-z0-9]+$/.test(normal)) { substrings.push(value); continue; }
    tokens.set(normal, value);
    if (normal.length >= 2 * prefixLength) prefixes.set(normal.slice(0, prefixLength), value);
    if (/^[0-9a-f]+$/.test(normal) && normal.length >= 2 * hexPrefixLength) {
      const list = hexPrefixes.get(normal.slice(0, hexPrefixLength)) ?? [];
      list.push([normal, value]);
      hexPrefixes.set(normal.slice(0, hexPrefixLength), list);
    }
    const forms = [Buffer.from(value), Buffer.from(normal), Buffer.from(value.toUpperCase())];
    if (/^[0-9a-f]+$/.test(normal) && normal.length % 2 === 0) forms.push(Buffer.from(normal, 'hex'));
    for (const buffer of forms) {
      for (const form of [base64(buffer), base64url(buffer)]) {
        if (form.length < base64PrefixLength) continue;
        encoded.set(form, value);
        if (form.length >= 2 * base64PrefixLength) encodedPrefixes.set(form.slice(0, base64PrefixLength), value);
      }
    }
  }
  return (text) => {
    const found = new Map();
    for (const [token] of text.matchAll(/[A-Za-z0-9-]{8,}/g)) {
      const normal = token.toLowerCase().replaceAll('-', '');
      if (normal.length >= minimumIdentifierLength) {
        const value = tokens.get(normal) ?? prefixes.get(normal.slice(0, prefixLength));
        if (value !== undefined) found.set(value, tokens.has(normal) ? 'private-identifier' : 'private-identifier-prefix');
      }
      for (const run of normal.match(/[0-9a-f]{8,}/g) ?? []) {
        for (let index = 0; index + hexPrefixLength <= run.length; index += 1) {
          for (const [id, value] of hexPrefixes.get(run.slice(index, index + hexPrefixLength)) ?? []) {
            if (run.startsWith(id, index)) found.set(value, index === 0 && run.length === id.length
              ? 'private-identifier' : 'private-identifier-embedded');
            else if (index === 0 && !found.has(value)) found.set(value, 'private-identifier-prefix');
          }
        }
      }
    }
    for (const [token] of text.matchAll(/[A-Za-z0-9+/_-]{16,}/g)) {
      const value = encoded.get(token) ?? encodedPrefixes.get(token.slice(0, base64PrefixLength));
      if (value !== undefined && !found.has(value)) found.set(value, 'private-identifier-encoded');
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
    // URL-encoded paths ("%2FUsers%2F") are decoded before the path patterns run.
    const decoded = text.includes('%') ? text.replace(/%(2F|5C|3A)/gi, (escape) => decodeURIComponent(escape)) : text;
    for (const pattern of userPathPatterns) {
      for (const value of new Set(Array.from(decoded.matchAll(pattern), ([match]) => match))) record('user-path', value);
    }
    const secret = text.match(secretPattern);
    if (secret) record('secret-pattern', secret[0]);
  }
  result.hits = result.findings.length;
  if (result.hits) result.failures.push({ code: 'privacy-hit', target: target.name, hits: result.hits });
  return result;
}

export function scanPublicPrivacy({ root = process.cwd(), snapshots = [], ledger = defaultLedger,
  nativeRoots = defaultNativeRoots } = {}) {
  const report = { version: 1, scannedAt: new Date().toISOString(), passed: false, ledger: null, export: null,
    targets: [], failures: [] };
  const fail = (error) => {
    if (!(error instanceof ScanFailure)) throw error;
    report.failures.push({ code: error.code, ...(error.detail ? { detail: error.detail } : {}) });
  };
  let identifiers;
  try {
    identifiers = loadPrivateIdentifiers(ledger, nativeRoots);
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

// Without --snapshot, the scan covers a fresh public ai-execution-telemetry export written to a new temporary
// folder (removed afterwards), so `npm run factory:privacy:scan` needs no arguments.
export function telemetryExportTo(directory) {
  const home = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  const run = aiet(['export', '--profile', 'public', '--out', directory], { home });
  if (!run.ok) throw new ScanFailure('telemetry-export-failed', run.error?.code);
}

export function defaultSnapshots(snapshots, { exportTo = telemetryExportTo } = {}) {
  if (snapshots.length) return { snapshots, cleanup: () => {} };
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-privacy-export-'));
  const cleanup = () => fs.rmSync(directory, { recursive: true, force: true });
  try { exportTo(directory); } catch (error) { cleanup(); throw error; }
  return { snapshots: [directory], cleanup, temporary: true };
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
    console.error('FAIL ' + error.message + '\nUsage: scan-public-privacy.mjs [--snapshot <dir> ...] (default: a fresh temporary telemetry export)'
      + ' [--root <repo>] [--ledger <evolution.sqlite>] [--output <report.json>]');
    process.exit(2);
  }
  let selected;
  try {
    selected = defaultSnapshots(options.snapshots);
  } catch (error) {
    console.error('FAIL ' + error.message);
    process.exit(1);
  }
  let report;
  try {
    report = scanPublicPrivacy({ root: options.root ?? process.cwd(), snapshots: selected.snapshots,
      ledger: options.ledger ?? defaultLedger });
  } finally { selected.cleanup(); }
  if (selected.temporary) report.snapshotSource = 'temporary-telemetry-export';
  if (options.output) {
    fs.mkdirSync(path.dirname(options.output), { recursive: true, mode: 0o700 });
    fs.writeFileSync(options.output, JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
  }
  console.log(summarise(report));
  process.exitCode = report.passed ? 0 : 1;
}
