import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { scanPublicPrivacy, secretPattern } from '../scripts/factory/scan-public-privacy.mjs';

const script = fileURLToPath(new URL('../scripts/factory/scan-public-privacy.mjs', import.meta.url));
const hex = (seed) => createHash('sha256').update(seed).digest('hex');
const promptId = hex('synthetic-prompt');
const workflowId = hex('synthetic-workflow');
const manifestId = hex('synthetic-manifest');
const roots = [];
test.after(() => roots.forEach((root) => fs.rmSync(root, { recursive: true, force: true })));

function fixture({ distDir = 'dist', buildDir = 'dist', routes = true } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-privacy-scan-'));
  roots.push(root);
  const ledger = path.join(root, 'ledger.sqlite');
  const db = new DatabaseSync(ledger);
  db.exec('CREATE TABLE manifests (id TEXT PRIMARY KEY, document TEXT NOT NULL) STRICT;'
    + 'CREATE TABLE prompts (id TEXT PRIMARY KEY, workflow TEXT NOT NULL, manifest TEXT) STRICT;');
  db.prepare('INSERT INTO manifests VALUES (?, ?)').run(manifestId, '{}');
  db.prepare('INSERT INTO prompts VALUES (?, ?, ?)').run(promptId, workflowId, manifestId);
  db.close();
  fs.writeFileSync(path.join(root, 'next.config.js'),
    `module.exports = { output: 'export', distDir: '${distDir}', images: {} }\n`);
  const build = path.join(root, buildDir);
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(build, file)), { recursive: true });
    fs.writeFileSync(path.join(build, file), text);
  };
  write('index.html', '<!doctype html><title>Home</title>');
  if (routes) {
    write('projects/software-factory.html', '<main>Factory</main>');
    write('projects/software-factory/analytics.html', '<main>Analytics</main>');
  }
  write('_next/static/chunks/app.js', 'console.log("ok")');
  const snapshot = path.join(root, 'snapshot');
  fs.mkdirSync(path.join(snapshot, 'datasets'), { recursive: true });
  fs.writeFileSync(path.join(snapshot, 'manifest.json'), JSON.stringify({ datasets: ['overview'] }));
  fs.writeFileSync(path.join(snapshot, 'datasets', 'overview.json'), JSON.stringify({ prompts: 3, tokens: 120 }));
  return { root, ledger, snapshot, build };
}

const scan = (context, overrides = {}) => scanPublicPrivacy({ root: context.root, ledger: context.ledger,
  snapshots: [context.snapshot], nativeRoots: [], ...overrides });
const codes = (report) => report.failures.map(({ code }) => code);

test('a clean snapshot and export pass with file counts per target', () => {
  const context = fixture();
  const report = scan(context);
  assert.equal(report.passed, true, JSON.stringify(report.failures));
  assert.equal(report.ledger.identifiers, 3);
  assert.deepEqual(report.targets.map(({ name, files, hits }) => [name, files, hits]),
    [['snapshot', 2, 0], ['export', 4, 0]]);
  assert.equal(report.export.distDir, 'dist');
});

test('a missing snapshot folder fails closed', () => {
  const context = fixture();
  const report = scan(context, { snapshots: [path.join(context.root, 'absent')] });
  assert.equal(report.passed, false);
  assert.deepEqual(codes(report), ['target-missing']);
});

test('an omitted snapshot argument fails closed', () => {
  const report = scan(fixture(), { snapshots: [] });
  assert.deepEqual(codes(report), ['snapshot-argument-missing']);
});

test('without a snapshot argument the command scans a fresh temporary export, removed afterwards', async () => {
  const { defaultSnapshots } = await import('../scripts/factory/scan-public-privacy.mjs');
  const written = [];
  const selected = defaultSnapshots([], { exportTo: (directory) => {
    assert.deepEqual(fs.readdirSync(directory), [], 'the export folder is fresh');
    fs.writeFileSync(path.join(directory, 'manifest.json'), '{}');
    written.push(directory);
  } });
  assert.deepEqual([selected.snapshots, selected.temporary], [written, true]);
  assert.ok(written[0].startsWith(fs.realpathSync(os.tmpdir())) || written[0].startsWith(os.tmpdir()));
  const context = fixture();
  assert.equal(scan(context, { snapshots: selected.snapshots }).passed, true);
  selected.cleanup();
  assert.equal(fs.existsSync(written[0]), false);
  // A failed export leaves nothing behind; explicit snapshots are used as given.
  let failed;
  assert.throws(() => defaultSnapshots([], { exportTo: (directory) => { failed = directory; throw Error('export failed'); } }), /export failed/);
  assert.equal(fs.existsSync(failed), false);
  assert.deepEqual(defaultSnapshots(['given'], { exportTo: () => assert.fail('no export') }).snapshots, ['given']);
});

test('an empty folder or a file in place of a folder fails closed', () => {
  const context = fixture();
  const empty = path.join(context.root, 'empty');
  fs.mkdirSync(path.join(empty, 'nested'), { recursive: true });
  fs.writeFileSync(path.join(empty, 'nested', 'image.png'), 'binary');
  const emptyReport = scan(context, { snapshots: [empty] });
  assert.deepEqual(codes(emptyReport), ['target-empty']);
  assert.equal(emptyReport.targets[0].skippedFiles, 1);
  assert.deepEqual(codes(scan(context, { snapshots: [path.join(context.snapshot, 'manifest.json')] })),
    ['target-not-directory']);
});

test('a distDir that does not match the build folder fails instead of scanning another folder', () => {
  const context = fixture({ distDir: 'build-output', buildDir: 'dist' });
  const report = scan(context);
  assert.equal(report.export.distDir, 'build-output');
  assert.deepEqual(codes(report), ['target-missing']);
  assert.equal(report.failures[0].target, 'export');
});

test('the export folder comes from next.config, not a fixed name', () => {
  const context = fixture({ distDir: 'site', buildDir: 'site' });
  assert.equal(scan(context).passed, true);
});

test('an export without the Factory route HTML fails', () => {
  const report = scan(fixture({ routes: false }));
  assert.deepEqual(report.failures.map(({ code, file }) => [code, file]), [
    ['export-route-missing', 'projects/software-factory.html'],
    ['export-route-missing', 'projects/software-factory/analytics.html'],
  ]);
});

test('a missing ledger or next.config fails closed', () => {
  const context = fixture();
  assert.ok(codes(scan(context, { ledger: path.join(context.root, 'none.sqlite') })).includes('ledger-missing'));
  fs.rmSync(path.join(context.root, 'next.config.js'));
  assert.deepEqual(codes(scan(context)), ['next-config-missing']);
});

test('a planted private identifier fails, including a shortened or upper-case form', () => {
  const context = fixture();
  fs.writeFileSync(path.join(context.snapshot, 'datasets', 'leak.json'), JSON.stringify({ prompt: promptId }));
  fs.writeFileSync(path.join(context.build, '_next', 'static', 'chunks', 'leak.js'),
    `const w = "${workflowId.toUpperCase()}"; const m = "${manifestId.slice(0, 16)}";`);
  const report = scan(context);
  assert.equal(report.passed, false);
  assert.deepEqual(codes(report), ['privacy-hit', 'privacy-hit']);
  const [snapshot, exported] = report.targets;
  assert.deepEqual(snapshot.findings, [{ kind: 'private-identifier', file: path.join('datasets', 'leak.json'),
    hash: hex(promptId).slice(0, 12) }]);
  assert.deepEqual(exported.findings.map(({ kind }) => kind).sort(), ['private-identifier', 'private-identifier-prefix']);
  assert.ok(!JSON.stringify(report).includes(promptId) && !JSON.stringify(report).includes(workflowId));
});

test('a planted user path or secret fails', () => {
  const context = fixture();
  fs.writeFileSync(path.join(context.build, 'projects', 'software-factory', 'analytics.html'),
    '<pre>/Users/someone/project and ~/.software-factory/telemetry</pre>');
  fs.writeFileSync(path.join(context.snapshot, 'datasets', 'key.txt'), 'token sk-' + 'a'.repeat(30));
  const report = scan(context);
  assert.equal(report.passed, false);
  assert.deepEqual(report.targets.flatMap(({ findings }) => findings.map(({ kind }) => kind)).sort(),
    ['secret-pattern', 'user-path', 'user-path']);
  assert.ok(!JSON.stringify(report).includes('someone'));
});

test('public/factory-analytics is scanned when present', () => {
  const context = fixture();
  const published = path.join(context.root, 'public', 'factory-analytics');
  fs.mkdirSync(published, { recursive: true });
  const emptyReport = scan(context);
  assert.deepEqual(emptyReport.failures.map(({ code, target }) => [code, target]),
    [['target-empty', 'public-factory-analytics']]);
  fs.writeFileSync(path.join(published, 'manifest.json'), JSON.stringify({ manifest: manifestId }));
  assert.deepEqual(codes(scan(context)), ['privacy-hit']);
});

test('the CLI exits non-zero with named reasons and never prints matched values', () => {
  const context = fixture();
  fs.writeFileSync(path.join(context.snapshot, 'leak.json'), JSON.stringify({ workflow: workflowId }));
  const output = path.join(context.root, 'report', 'scan.json');
  const run = spawnSync(process.execPath, ['--no-warnings', script, '--root', context.root, '--ledger', context.ledger,
    '--snapshot', context.snapshot, '--output', output], { encoding: 'utf8' });
  assert.equal(run.status, 1, run.stderr);
  assert.match(run.stdout, /snapshot: 3 scannable files, 1 hits/);
  assert.match(run.stdout, /FAIL privacy-hit \[snapshot\]/);
  assert.ok(!run.stdout.includes(workflowId) && !run.stderr.includes(workflowId));
  assert.equal(JSON.parse(fs.readFileSync(output, 'utf8')).passed, false);
  const clean = fixture();
  const pass = spawnSync(process.execPath, ['--no-warnings', script, '--root', clean.root, '--ledger', clean.ledger,
    '--snapshot', clean.snapshot], { encoding: 'utf8' });
  assert.equal(pass.status, 0, pass.stdout);
  const usage = spawnSync(process.execPath, ['--no-warnings', script, '--bogus'], { encoding: 'utf8' });
  assert.equal(usage.status, 2);
});

test('the secret pattern matches the publication check', () => {
  const publication = fs.readFileSync(new URL('../scripts/factory/analytics-publication.mjs', import.meta.url), 'utf8');
  assert.ok(publication.includes('const secret = ' + secretPattern.toString() + ';'));
});

test('other forms of a private ID fail: dash-free, short prefix, glued, base64, nested and native session IDs', () => {
  const context = fixture();
  const session = '0198a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
  const nested = '1a2b3c4d-5e6f-4a1b-9c2d-3e4f5a6b7c8d';
  const db = new DatabaseSync(context.ledger);
  db.exec('ALTER TABLE prompts ADD COLUMN history TEXT');
  db.prepare('UPDATE prompts SET history = ?').run(JSON.stringify({ native: { turn: nested } }));
  db.close();
  const natives = path.join(context.root, 'native');
  fs.mkdirSync(natives);
  fs.writeFileSync(path.join(natives, 'rollout-2026-12-19T10-00-00-' + session + '.jsonl'), '');
  const leaks = {
    'dashless.js': nested.replaceAll('-', ''),
    'short.js': 'x ' + promptId.slice(0, 8) + ' y',
    'glued.js': 'ref0' + manifestId,
    'base64.js': Buffer.from(nested).toString('base64'),
    'session.js': session.toUpperCase(),
  };
  for (const [file, text] of Object.entries(leaks)) {
    fs.writeFileSync(path.join(context.build, '_next', 'static', 'chunks', file), 'const v = "' + text + '";');
  }
  const report = scan(context, { nativeRoots: [natives] });
  assert.equal(report.passed, false);
  const files = new Set(report.targets.flatMap(({ findings }) => findings.map(({ file }) => path.basename(file))));
  assert.deepEqual([...files].sort(), Object.keys(leaks).sort());
  assert.ok(!JSON.stringify(report).includes(nested) && !JSON.stringify(report).includes(session));
});

test('home and Windows user paths fail', () => {
  const context = fixture();
  fs.writeFileSync(path.join(context.snapshot, 'datasets', 'paths.json'),
    JSON.stringify({ a: '/home/someone/work', b: 'C:\\Users\\someone\\work' }));
  const report = scan(context);
  assert.equal(report.passed, false);
  assert.deepEqual(report.targets[0].findings.map(({ kind }) => kind), ['user-path', 'user-path']);
});

test('base64 of an upper-case ID and URL-encoded user paths fail', () => {
  const context = fixture();
  fs.writeFileSync(path.join(context.snapshot, 'datasets', 'encoded.json'),
    JSON.stringify({ a: Buffer.from(workflowId.toUpperCase()).toString('base64'), b: '%2FUsers%2Fsomeone%2Fwork' }));
  const report = scan(context);
  assert.equal(report.passed, false);
  assert.deepEqual(report.targets[0].findings.map(({ kind }) => kind).sort(), ['private-identifier-encoded', 'user-path']);
});
