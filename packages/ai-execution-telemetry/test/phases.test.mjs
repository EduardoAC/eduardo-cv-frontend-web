// Phase nodes from the project's phase markers (project-config v1.1 phases).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { contractDir } from '../src/contract/validate.mjs';
import { openStore } from '../src/store/store.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));

function sandbox(t, config) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-phases-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const source = path.join(contractDir, 'fixtures', 'claude-phases');
  const [name] = fs.readdirSync(source);
  fs.copyFileSync(path.join(source, name), path.join(dir, name));
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify(config));
  const home = path.join(dir, 'home');
  const run = (args) => spawnSync(process.execPath, [cli, ...args, '--home', home], { cwd: dir, encoding: 'utf8', env: { ...process.env, AIET_HOME: '' } });
  assert.equal(run(['capture', '--transcript', path.join(dir, name)]).status, 0);
  return { home, run };
}

test('a phase marker opens a phase node; a repeated marker opens the next attempt; the window ends with the prompt', (t) => {
  const { home, run } = sandbox(t, { version: 1, phases: [{ phase: 'closeout', tools: ['Bash'], pattern: 'npm run closeout' }] });
  const db = openStore(home, { readOnly: true });
  try {
    const rows = (kind) => db.prepare('SELECT id, tags FROM nodes WHERE kind = ? ORDER BY id').all(kind).map((r) => [r.id.split('/t:')[1], JSON.parse(r.tags)]);
    assert.deepEqual(rows('phase'), [['close1', { tool: 'Bash', phase: 'closeout', attempt: 1 }], ['close2', { tool: 'Bash', phase: 'closeout', attempt: 2 }]]);
    assert.deepEqual(rows('tool'), [['build', { tool: 'Bash' }], ['fix', { tool: 'Bash', phase: 'closeout', attempt: 1, phaseWindow: 'approximate' }],
      ['ls', { tool: 'Bash' }]]);
  } finally { db.close(); }
  const rollup = JSON.parse(run(['rollup', '--by', 'phase', '--json']).stdout).result;
  const closeout = rollup.groups.find((g) => g.key === 'closeout');
  assert.deepEqual(closeout.nodes, { phase: 2, tool: 1 });
  assert.ok(closeout.total > 0);
});

test('without phase markers, rollup --by phase exits 2 instead of falling back', (t) => {
  const { run } = sandbox(t, { version: 1 });
  const out = run(['rollup', '--by', 'phase', '--json']);
  assert.equal(out.status, 2);
  assert.deepEqual(JSON.parse(out.stdout).error.code, 'config');
});

test('Codex: a phase marker call is a phase node and later calls of the turn carry the phase', async () => {
  const { codexRollout } = await import('../src/adapters/codex.mjs');
  const { compileRules, loadDefaults, mergeConfig } = await import('../src/config.mjs');
  const dir = path.join(contractDir, 'fixtures', 'codex-skills');
  const rows = fs.readFileSync(path.join(dir, fs.readdirSync(dir)[0]), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const rules = compileRules(mergeConfig(loadDefaults(), { phases: [{ phase: 'verify', tools: ['Bash'], pattern: 'npm test' }] }));
  const { nodes } = codexRollout(rows, { rules });
  const byCall = (call) => nodes.find((n) => n.id.endsWith(`/t:${call}`));
  assert.deepEqual([byCall('call-s2').kind, byCall('call-s2').tags.phase, byCall('call-s2').tags.attempt], ['phase', 'verify', 1]);
  assert.deepEqual([byCall('call-s3').tags.phase, byCall('call-s3').tags.phaseWindow], ['verify', 'approximate']);
  assert.equal(byCall('call-s4').tags.phase, undefined, 'a new turn closes the window');
});

test('a phase marker inside a skill window keeps the skill window tags', async () => {
  const { codexRollout } = await import('../src/adapters/codex.mjs');
  const { compileRules, loadDefaults, mergeConfig } = await import('../src/config.mjs');
  const dir = path.join(contractDir, 'fixtures', 'codex-skills');
  const rows = fs.readFileSync(path.join(dir, fs.readdirSync(dir)[0]), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const rules = compileRules(mergeConfig(loadDefaults(), {
    skills: [{ tools: ['Bash'], pattern: 'tools/load-skill\\.mjs\\s+(?:load|activate)\\s+([a-z][a-z0-9-]*)', marker: '@skill/v1 ' }],
    phases: [{ phase: 'verify', tools: ['Bash'], pattern: 'npm test' }] }));
  const phase = codexRollout(rows, { rules }).nodes.find((n) => n.id.endsWith('/t:call-s2'));
  assert.deepEqual([phase.kind, phase.tags.phase, phase.tags.skill, phase.tags.skillWindow], ['phase', 'verify', 'review-kit', 'approximate']);
});
