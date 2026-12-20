import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadSchema, validate } from '../src/contract/validate.mjs';
import { sessionId, writeSession } from './helpers/session.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const exportSchema = loadSchema('export', 'v1.2');

test('export writes versioned views and a manifest; the public profile holds aggregates only', (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-export-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const home = path.join(dir, 'home');
  const ledger = path.join(dir, 'ledger.db');
  fs.writeFileSync(ledger, 'synthetic ledger bytes');
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 1, ledger: { path: 'ledger.db' } }));
  const run = (args) => spawnSync(process.execPath, [cli, ...args, '--home', home], { cwd: dir, encoding: 'utf8', env: { ...process.env, AIET_HOME: '' } });
  assert.equal(run(['capture', '--transcript', writeSession(dir)]).status, 0);
  const outputs = {};
  for (const profile of ['public', 'private']) {
    const out = path.join(dir, profile);
    const result = run(['export', '--profile', profile, '--out', out, '--json']);
    assert.equal(result.status, 0, result.stderr);
    const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
    assert.deepEqual(validate(exportSchema, manifest), [], `${profile} manifest`);
    assert.deepEqual([manifest.schemas.facts, manifest.estimators, manifest.source.ledgerSha256.length], ['facts/v1.1', ['context/1'], 64]);
    assert.ok(Array.isArray(manifest.calibration.kinds) && manifest.calibration.target === 0.2);
    assert.equal(manifest.schema, 'export/v1.2');
    assert.ok(Array.isArray(manifest.calibration.clients) && manifest.sharedShare.ceiling === 0.15);
    assert.deepEqual(manifest.sharedShare.clients.map((c) => [c.client, c.enforced]), [['claude-code', true]]);
    for (const file of manifest.files) {
      const text = fs.readFileSync(path.join(out, file.path), 'utf8');
      const doc = JSON.parse(text);
      assert.deepEqual(validate(exportSchema, doc), [], `${profile} ${file.path}`);
      assert.equal(file.rows, doc.rows?.length ?? doc.nodes.length);
    }
    outputs[profile] = manifest.files.map((f) => fs.readFileSync(path.join(out, f.path), 'utf8')).join('\n')
      + fs.readFileSync(path.join(out, 'manifest.json'), 'utf8');
  }
  // Public: no node ids or session ids, paths, prompt or result text, tool arguments, or request rows.
  for (const secret of [sessionId, 'claude-code:', '/synthetic', dir, 'FIRST PROMPT', 'SECOND PROMPT', 'looks fine', 'done done',
    'aiet rollup --by tool', '"request"', 'msg-1', 'ledger.db']) {
    assert.ok(!outputs.public.includes(secret), `public export leaks ${secret}`);
  }
  assert.ok(!/"kind":"tree"/.test(outputs.public), 'no tree in public');
  // One public row per prompt: client, UTC day and an opaque workflow hash; telemetry self-cost a subset of the totals.
  const prompts = JSON.parse(fs.readFileSync(path.join(dir, 'public', 'rollup-prompt.json'), 'utf8')).rows;
  assert.deepEqual(prompts.map((r) => Object.keys(r.key)), [['client', 'day', 'workflow'], ['client', 'day', 'workflow']]);
  assert.deepEqual(prompts.map((r) => r.key.day), ['2026-01-01', '2026-01-01']);
  assert.match(prompts[0].key.workflow, /^[a-f0-9]{16}$/);
  assert.equal(prompts[0].key.workflow, prompts[1].key.workflow, 'the same workflow hashes alike');
  assert.ok(prompts.some((r) => r.telemetry['tokens.output']?.value > 0), 'the telemetry command is self-cost');
  for (const r of prompts) for (const [m, v] of Object.entries(r.telemetry)) assert.ok(v.value <= r.measures[m].value, m);
  // The key is created once under the home: a second export hashes alike.
  assert.equal(run(['export', '--profile', 'public', '--out', path.join(dir, 'again')]).status, 0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'again', 'rollup-prompt.json'), 'utf8')).rows[0].key.workflow, prompts[0].key.workflow);
  assert.equal(fs.statSync(path.join(home, 'export-key')).mode & 0o777, 0o600);
  const tools = JSON.parse(fs.readFileSync(path.join(dir, 'public', 'rollup-tool.json'), 'utf8')).rows.map((r) => r.key.tool);
  assert.ok(tools.includes('Bash'));
  assert.ok(outputs.private.includes(sessionId), 'the private profile keeps prompt ids and the tree');
  assert.equal(run(['export', '--profile', 'shared', '--out', path.join(dir, 'x')]).status, 2);
});

test('export v1.2 is v1.1 (and v1) plus additive fields, and its fixtures validate', async () => {
  const { contractDir } = await import('../src/contract/validate.mjs');
  const v11 = loadSchema('export', 'v1.1');
  const fixture = (name) => JSON.parse(fs.readFileSync(path.join(contractDir, 'fixtures', 'export', name), 'utf8'));
  assert.deepEqual(validate(v11, fixture('manifest.v1.1.json')), []);
  for (const name of ['manifest.v1.2.json', 'rollup-prompt.v1.2.json', 'rollup-skill.v1.2.json', 'rollup-tool.v1.2.json']) {
    assert.deepEqual(validate(exportSchema, fixture(name)), [], name);
    assert.notDeepEqual(validate(v11, fixture(name)), [], `v1.1 refuses ${name}`);
  }
  assert.match(exportSchema.$id, /:v1\.2$/);
  for (const [name, def] of Object.entries(v11.$defs)) {
    for (const key of Object.keys(def.properties ?? {})) assert.ok(exportSchema.$defs[name].properties[key], `${name}.${key} (v1.1)`);
  }
  const v1 = loadSchema('export', 'v1');
  // Additive: every v1 definition and property is still there, with the same required fields at most extended.
  for (const [name, def] of Object.entries(v1.$defs)) {
    const next = exportSchema.$defs[name];
    assert.ok(next, name);
    for (const key of Object.keys(def.properties ?? {})) assert.ok(next.properties[key], `${name}.${key}`);
    for (const key of def.required ?? []) assert.ok(next.required.includes(key), `${name} requires ${key}`);
  }
  const calibration = exportSchema.$defs.manifest.properties.calibration;
  for (const key of Object.keys(v1.$defs.manifest.properties.calibration.properties)) assert.ok(calibration.properties[key], `calibration.${key}`);
});

test('the public profile collapses MCP tool names to mcp unless the project config allowlists them', async (t) => {
  const { exportViews, publicToolName } = await import('../src/export.mjs');
  const { openStore } = await import('../src/store/store.mjs');
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-mcp-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const db = openStore(path.join(dir, 'home'));
  const node = db.prepare('INSERT INTO nodes (id, parent_id, kind, client, started_at, tags) VALUES (?, ?, ?, ?, ?, ?)');
  node.run('claude-code:s', null, 'workflow', 'claude-code', '2026-01-01T00:00:00Z', '{}');
  node.run('claude-code:s:p', 'claude-code:s', 'prompt', 'claude-code', '2026-01-01T00:00:00Z', '{}');
  const put = db.prepare(`INSERT INTO prompt_node_aggregates (prompt_id, node_id, view, measure, unit, value, method, coverage, facts, computed_at)
    VALUES ('claude-code:s:p', ?, 'origin', 'tokens.output', 'token', ?, 'apportioned', 'full', 1, '2026-01-01T00:00:00Z')`);
  const tools = ['mcp__private-server__lookup', 'mcp__private-server__write', 'mcp__browser__navigate', 'Bash'];
  tools.forEach((tool, i) => {
    node.run(`claude-code:s/t:${i}`, 'claude-code:s:p', 'tool', null, null, JSON.stringify({ tool }));
    put.run(`claude-code:s/t:${i}`, 10 * (i + 1));
  });
  const read = (profile, publicTools = ['mcp__browser__navigate']) => {
    const out = path.join(dir, profile + publicTools.length);
    exportViews(db, { profile, out, publicTools });
    return JSON.parse(fs.readFileSync(path.join(out, 'rollup-tool.json'), 'utf8')).rows;
  };
  try {
    const shown = read('public');
    assert.deepEqual(shown.map((r) => [r.key.tool, r.measures['tokens.output'].value]).sort(), [['Bash', 40], ['mcp', 30], ['mcp__browser__navigate', 30]]);
    assert.ok(!JSON.stringify(shown).includes('private-server'), 'no private server name in public');
    assert.ok(read('private').some((r) => r.key.tool === 'mcp__private-server__lookup'), 'the private profile keeps names');
    // Expected output (export v1.2 fixture): with no allowlist, every MCP tool is one mcp row.
    const { contractDir } = await import('../src/contract/validate.mjs');
    const expected = JSON.parse(fs.readFileSync(path.join(contractDir, 'fixtures', 'export', 'rollup-tool.v1.2.json'), 'utf8'));
    assert.deepEqual(read('public', []), expected.rows);
  } finally { db.close(); }
  assert.deepEqual(['mcp__a__b', 'mcp/a', 'Bash', 'exec'].map((n) => publicToolName(n)), ['mcp', 'mcp', 'Bash', 'exec']);
});
