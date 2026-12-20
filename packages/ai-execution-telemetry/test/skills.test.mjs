// Skill nodes from the project's skill-load signals (project-config v1.1 skills), in both adapters.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { rollup } from '../src/attribution/views.mjs';
import { isBase } from '../src/contract/measures.mjs';
import { contractDir } from '../src/contract/validate.mjs';
import { openStore } from '../src/store/store.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const config = { version: 1, skills: [
  { tools: ['Bash'], pattern: 'tools/load-skill\\.mjs\\s+(?:load|activate)\\s+([a-z][a-z0-9-]*)', marker: '@skill/v1 ' },
  { tools: ['Read'], pattern: 'skills/([a-z][a-z0-9-]*)/SKILL\\.md' }] };

function sandbox(t, client) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-skills-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const source = path.join(contractDir, 'fixtures', client === 'codex' ? 'codex-skills' : 'claude-skills');
  const [name] = fs.readdirSync(source);
  fs.copyFileSync(path.join(source, name), path.join(dir, name));
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify(config));
  const home = path.join(dir, 'home');
  const run = (args) => spawnSync(process.execPath, [cli, ...args, '--home', home], { cwd: dir, encoding: 'utf8', env: { ...process.env, AIET_HOME: '' } });
  return { dir, home, file: path.join(dir, name), run };
}
const nodes = (db, kind) => db.prepare('SELECT id, tags FROM nodes WHERE kind = ? ORDER BY id').all(kind).map((r) => [r.id.split('/t:')[1], JSON.parse(r.tags)]);
const conserved = (db) => {
  for (const { id } of db.prepare("SELECT id FROM nodes WHERE kind = 'prompt'").all()) {
    const sums = (view, node) => Object.fromEntries(db.prepare(`SELECT measure, sum(value) AS v FROM prompt_node_aggregates
      WHERE prompt_id = ? AND view = ? ${node ? 'AND node_id = ?' : ''} GROUP BY measure`).all(...[id, view, node].filter(Boolean))
      .filter((r) => isBase(r.measure)).map((r) => [r.measure, r.v]));
    assert.deepEqual(sums('origin'), sums('scope', id), `conservation ${id}`);
  }
};

test('Claude Code: the Skill tool, a confirmed loader call and a SKILL.md read are skill nodes; later calls carry the window', (t) => {
  const { home, file, run } = sandbox(t, 'claude-code');
  assert.deepEqual([run(['capture', '--transcript', file]).status], [0]);
  const db = openStore(home, { readOnly: true });
  try {
    assert.deepEqual(nodes(db, 'skill'), [
      ['load', { tool: 'Bash', skill: 'review-kit', skillCost: 'exact' }],
      ['read', { tool: 'Read', skill: 'web-guide', skillCost: 'exact' }],
      ['sk', { tool: 'Skill', skill: 'pdf', skillCost: 'exact' }]]);
    assert.deepEqual(nodes(db, 'tool'), [
      ['ls', { tool: 'Bash' }],
      ['miss', { tool: 'Bash', skill: 'web-guide', skillWindow: 'approximate' }],
      ['test', { tool: 'Bash', skill: 'review-kit', skillWindow: 'approximate' }]], 'a failed load stays a tool; a new prompt closes the window');
    conserved(db);
    const skills = rollup(db, { by: 'skill' }).groups;
    assert.ok(skills.find((g) => g.key === 'review-kit').total > 0, 'the loaded body is the skill node\'s cost');
  } finally { db.close(); }
});

test('Claude Code: a loader result in a later capture upgrades the tool node to a skill node', (t) => {
  const { home, file, run } = sandbox(t, 'claude-code');
  const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean);
  fs.writeFileSync(file, `${rows.slice(0, 4).join('\n')}\n`);
  assert.equal(run(['capture', '--transcript', file, '--partial']).status, 0);
  let db = openStore(home, { readOnly: true });
  assert.deepEqual(nodes(db, 'skill').map(([id]) => id), ['sk']);
  db.close();
  fs.appendFileSync(file, `${rows.slice(4).join('\n')}\n`);
  assert.equal(run(['capture', '--transcript', file]).status, 0);
  db = openStore(home, { readOnly: true });
  try { assert.deepEqual(nodes(db, 'skill').map(([id]) => id), ['load', 'read', 'sk']); } finally { db.close(); }
});

test('Codex: a loader command confirmed by its completion event is a skill node; the window ends with the turn', (t) => {
  const { home, file, run } = sandbox(t, 'codex');
  assert.equal(run(['capture', '--client', 'codex', '--transcript', file]).status, 0);
  const db = openStore(home, { readOnly: true });
  try {
    assert.deepEqual(nodes(db, 'skill'), [['call-s1', { tool: 'exec_command', skill: 'review-kit', skillCost: 'exact' }]]);
    assert.deepEqual(nodes(db, 'tool'), [
      ['call-s2', { tool: 'exec_command', skill: 'review-kit', skillWindow: 'approximate' }],
      ['call-s3', { tool: 'exec_command', skill: 'review-kit', skillWindow: 'approximate' }],
      ['call-s4', { tool: 'exec_command' }]]);
    conserved(db);
    const skill = rollup(db, { by: 'skill' }).groups.find((g) => g.key === 'review-kit');
    assert.ok(skill.uncached + skill.cache_read > 0, 'the skill body in context is charged to the skill');
    assert.doesNotMatch(fs.readFileSync(path.join(home, 'telemetry.sqlite')).toString('latin1'), /SKILL BODY|load-skill/);
  } finally { db.close(); }
});

test('Codex: without a completion event, the call output that shows the marker confirms the load', async () => {
  const { codexRollout } = await import('../src/adapters/codex.mjs');
  const { compileRules, loadDefaults, mergeConfig } = await import('../src/config.mjs');
  const dir = path.join(contractDir, 'fixtures', 'codex-skills');
  const rows = fs.readFileSync(path.join(dir, fs.readdirSync(dir)[0]), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
    .filter((row) => row.payload?.type !== 'item_completed');
  const { nodes: out } = codexRollout(rows, { rules: compileRules(mergeConfig(loadDefaults(), config)) });
  assert.deepEqual(out.filter((n) => n.kind === 'skill').map((n) => [n.id.split('/t:')[1], n.tags.skill]), [['call-s1', 'review-kit']]);
});
