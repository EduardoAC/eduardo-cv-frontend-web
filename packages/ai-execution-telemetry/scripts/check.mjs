#!/usr/bin/env node
// Mechanical check of the rules in AGENTS.md. Quiet on success: one line.
// Flags: --host-names a,b,c  names the host project must not leak into the package (rule 3)
//        --lock-new          record checksums of new migrations in contract/migrations.lock.json
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const value = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const failures = [];
const skipped = [];
let passed = 0;
const rel = (file) => path.relative(root, file);
const fail = (rule, message) => failures.push(`[${rule}] ${message}`);
const read = (file) => fs.readFileSync(file, 'utf8');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file, out); else out.push(file);
  }
  return out;
}

function check(rule, fn) {
  const before = failures.length;
  if (fn() === 'skip') skipped.push(rule);
  else if (failures.length === before) passed += 1;
}

const codeFiles = ['src', 'scripts', 'test'].flatMap((d) => walk(path.join(root, d))).filter((f) => /\.(?:mjs|cjs|js)$/.test(f));

// Rule 1: Node built-ins only.
check('deps', () => {
  const pkg = JSON.parse(read(path.join(root, 'package.json')));
  for (const key of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    if (pkg[key] && Object.keys(pkg[key]).length) fail('deps', `package.json declares ${key}`);
  }
  if (!pkg.engines?.node) fail('deps', 'package.json lacks engines.node');
});

// Rules 1-2: every import is node:* or resolves inside the package.
const importPattern = /(?:^|[^.\w])(?:import|export)\s[^'"`;]*?\sfrom\s*['"]([^'"]+)['"]|(?:^|[^.\w])import\s*\(\s*['"]([^'"]+)['"]\s*\)|(?:^|[^.\w])import\s+['"]([^'"]+)['"]|\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/gm;
check('boundary', () => {
  for (const file of codeFiles) {
    for (const match of read(file).matchAll(importPattern)) {
      const spec = match[1] ?? match[2] ?? match[3] ?? match[4];
      if (spec.startsWith('node:')) continue;
      if (spec.startsWith('.')) {
        const target = path.resolve(path.dirname(file), spec);
        if (target !== root && !target.startsWith(root + path.sep)) fail('boundary', `${rel(file)} imports outside the package: ${spec}`);
        continue;
      }
      fail('boundary', `${rel(file)} imports a non-built-in module: ${spec}`);
    }
  }
});

// Rule 3: no host-project names outside the AGENTS.md host section.
check('neutral', () => {
  const names = (value('--host-names') ?? '').split(',').map((n) => n.trim().toLowerCase()).filter(Boolean);
  if (!names.length) return 'skip';
  const files = [...['src', 'contract', 'scripts', 'test'].flatMap((d) => walk(path.join(root, d))), path.join(root, 'README.md')]
    .filter((f) => fs.existsSync(f) && /\.(?:mjs|cjs|js|json|md|sql|txt|jsonl)$/.test(f));
  for (const file of files) {
    read(file).split('\n').forEach((line, i) => {
      const hit = names.find((n) => line.toLowerCase().includes(n));
      if (hit) fail('neutral', `${rel(file)}:${i + 1} names the host project (${hit})`);
    });
  }
});

// Rule 10: size limits for always-read files. CLAUDE.md only imports AGENTS.md.
check('size', () => {
  for (const [name, limit] of [['AGENTS.md', 2048], ['README.md', 1024], ['STATUS.md', 1024]]) {
    const file = path.join(root, name);
    if (!fs.existsSync(file)) { if (name !== 'STATUS.md') fail('size', `${name} is missing`); continue; }
    const bytes = fs.statSync(file).size;
    if (bytes > limit) fail('size', `${name} is ${bytes} B (limit ${limit})`);
  }
  const claude = path.join(root, 'CLAUDE.md');
  if (fs.existsSync(claude) && read(claude).trim() !== '@AGENTS.md') fail('size', 'CLAUDE.md must contain only @AGENTS.md');
});

// Rule 6: numbered, additive migrations; applied files never change.
check('migrations', () => {
  const dir = path.join(root, 'src', 'store', 'migrations');
  if (!fs.existsSync(dir)) return 'skip';
  const lockFile = path.join(root, 'contract', 'migrations.lock.json');
  const lock = fs.existsSync(lockFile) ? JSON.parse(read(lockFile)) : {};
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let changed = false;
  files.forEach((name, i) => {
    const match = /^(\d{4})_[a-z0-9_]+\.sql$/.exec(name);
    if (!match) return fail('migrations', `${name} is not named NNNN_name.sql`);
    if (Number(match[1]) !== i + 1) fail('migrations', `${name} breaks the 0001, 0002, ... sequence`);
    const sql = read(path.join(dir, name));
    if (/\bDROP\s+(?:TABLE|INDEX|VIEW|COLUMN)\b|\bALTER\s+TABLE\s+\S+\s+(?:DROP|RENAME)\b|\bDELETE\s+FROM\b/i.test(sql)) fail('migrations', `${name} is not additive`);
    const sum = createHash('sha256').update(sql).digest('hex');
    if (lock[name] === undefined) {
      if (flag('--lock-new')) { lock[name] = sum; changed = true; } else fail('migrations', `${name} is not locked (run with --lock-new once it is final)`);
    } else if (lock[name] !== sum) fail('migrations', `${name} changed after it was locked`);
  });
  for (const name of Object.keys(lock)) if (!files.includes(name)) fail('migrations', `${name} is locked but missing`);
  if (changed) fs.writeFileSync(lockFile, `${JSON.stringify(lock, null, 2)}\n`);
});

// Rule 9: schemas parse and carry a versioned $id.
check('contract', () => {
  const schemas = walk(path.join(root, 'contract')).filter((f) => f.endsWith('.schema.json'));
  if (!schemas.length) return 'skip';
  for (const file of schemas) {
    let schema;
    try { schema = JSON.parse(read(file)); } catch { fail('contract', `${rel(file)} is not valid JSON`); continue; }
    if (!schema.$schema) fail('contract', `${rel(file)} lacks $schema`);
    if (!/v\d+/.test(schema.$id ?? '')) fail('contract', `${rel(file)} $id lacks a version`);
  }
});

// Rules 5, 7, 8 live in the test suite (conservation, export privacy, silent hooks).
check('tests', () => {
  const tests = walk(path.join(root, 'test')).filter((f) => /\.test\.m?js$/.test(f));
  if (!tests.length) return 'skip';
  const run = spawnSync(process.execPath, ['--test', '--test-reporter=dot', ...tests], { cwd: root, encoding: 'utf8' });
  if (run.status !== 0) {
    const tail = `${run.stdout}${run.stderr}`.trim().split('\n').slice(-30);
    fail('tests', `node --test failed:\n${tail.join('\n')}`);
  }
});

if (failures.length) {
  const lines = failures.join('\n').split('\n');
  console.error(lines.slice(0, 40).join('\n'));
  if (lines.length > 40) console.error(`... ${lines.length - 40} more lines`);
  process.exit(1);
}
console.log(`ai-execution-telemetry check: ok (${passed} passed${skipped.length ? `, skipped: ${skipped.join(', ')}` : ''})`);
