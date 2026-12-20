import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { requestShares } from '../src/attribution/drilldown.mjs';
import { rollup } from '../src/attribution/views.mjs';
import { isBase, isShared } from '../src/contract/measures.mjs';
import { contractDir } from '../src/contract/validate.mjs';
import { gate, promptSelfCost } from '../src/gate.mjs';
import { openStore } from '../src/store/store.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const fixtures = path.join(contractDir, 'fixtures', 'codex');
const main = '11111111-2222-3333-4444-555555555555';
const child = '66666666-7777-8888-9999-aaaaaaaaaaaa';
const mainFile = fs.readdirSync(fixtures).find((f) => f.includes(main));

function sandbox(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-codex-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const sessions = path.join(dir, 'sessions', '2026', '01', '02');
  fs.mkdirSync(sessions, { recursive: true });
  for (const file of fs.readdirSync(fixtures)) fs.copyFileSync(path.join(fixtures, file), path.join(sessions, file));
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), 'intro\nthe telemetry hook writes a summary\n');
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 1,
    instructions: [{ file: 'AGENTS.md', clients: ['codex'], pattern: 'telemetry hook' }],
    gate: { prompts: 1, telemetryCalls: 0, cacheReadPerRequest: 50, cache_write: 200, output: 0, uncached: 0 } }));
  const home = path.join(dir, 'home');
  const run = (args) => spawnSync(process.execPath, [cli, ...args, '--home', home], { cwd: dir, encoding: 'utf8', env: { ...process.env, AIET_HOME: '' } });
  return { dir, home, sessions, run };
}
const facts = (db, node) => Object.fromEntries(db.prepare('SELECT measure, value FROM facts WHERE node_id = ?').all(node).map((r) => [r.measure, r.value]));

test('a Codex rollout becomes request facts, prompts per turn and tool nodes by name and call id', (t) => {
  const { home, sessions, run } = sandbox(t);
  const hook = run(['capture', '--client', 'codex', '--transcript', path.join(sessions, mainFile)]);
  assert.deepEqual([hook.status, hook.stdout, hook.stderr], [0, '', '']);
  const db = openStore(home, { readOnly: true });
  try {
    const w = `codex:${main}`;
    // resp-1 is recorded twice and counts once; uncached = input - cached - written.
    assert.equal(db.prepare("SELECT count(*) AS n FROM nodes WHERE kind = 'request'").get().n, 4);
    assert.deepEqual(facts(db, `${w}/r:resp-1`), { 'tokens.uncached': 4_000, 'tokens.output': 120, 'tokens.reasoning': 40 });
    assert.deepEqual(facts(db, `${w}/r:resp-2`), { 'tokens.uncached': 600, 'tokens.cache_read': 3_900, 'tokens.output': 60, 'tokens.reasoning': 20 });
    assert.equal(facts(db, `${w}/r:resp-4`)['tokens.reasoning'], null, 'reasoning not reported is null');
    assert.deepEqual(db.prepare("SELECT id FROM nodes WHERE kind = 'prompt' ORDER BY started_at").all().map((r) => r.id), [`${w}:t1`, `${w}:t2`]);
    const tools = db.prepare("SELECT id, tags FROM nodes WHERE kind = 'tool' ORDER BY id").all().map((r) => [r.id, JSON.parse(r.tags)]);
    assert.deepEqual(tools, [[`${w}/t:call-1`, { tool: 'exec', arguments: 'encrypted' }],
      [`${w}/t:call-2`, { tool: 'collaboration/spawn_agent', arguments: 'encrypted' }]], 'arguments are never read, so no telemetry tag');
    for (const prompt of [`${w}:t1`, `${w}:t2`]) {
      // Conservation per base measure: origin shares sum to the native totals of the prompt's requests.
      const sums = (view, node) => Object.fromEntries(db.prepare(`SELECT measure, sum(value) AS v FROM prompt_node_aggregates
        WHERE prompt_id = ? AND view = ? ${node ? 'AND node_id = ?' : ''} GROUP BY measure`).all(...[prompt, view, node].filter(Boolean))
        .filter((r) => isBase(r.measure)).map((r) => [r.measure, r.v]));
      assert.deepEqual(sums('origin'), sums('scope', prompt), `conservation ${prompt}`);
    }
    for (const { request_id: id } of db.prepare('SELECT request_id FROM request_splits').all()) {
      const totals = {};
      for (const s of requestShares(db, id).shares) totals[s.measure] = (totals[s.measure] ?? 0) + s.value;
      assert.deepEqual(totals, Object.fromEntries(Object.entries(facts(db, id)).filter(([m]) => isShared(m))), `drill-down ${id}`);
    }
    // The tool output and the result carried into later requests originate at the tool node.
    const exec = rollup(db, { by: 'tool' }).groups.find((g) => g.key === 'exec');
    assert.ok(exec.output > 0 && exec.cache_read > 0 && exec.uncached > 0);
    const kinds = rollup(db, { by: 'kind' }).groups.map((g) => g.key);
    assert.ok(kinds.includes('@instructions:telemetry'), 'the codex instruction lines are a bucket');
    // Self-cost: the instruction share is attributed; telemetry calls are unverifiable.
    const cost = promptSelfCost(db, `${w}:t1`, { weights: {} });
    assert.deepEqual([cost.telemetryCalls, cost.reason, cost.client], [null, 'arguments_encrypted', 'codex']);
    assert.ok(cost.parts.instructions.uncached + cost.parts.instructions.cache_read > 0);
    const rules = { gate: { prompts: 1, telemetryCalls: 0, cacheReadPerRequest: 50, cache_write: 200, output: 0, uncached: 1_000 } };
    assert.deepEqual(gate(db, rules, { exclude: ['t2'] }).unverified, ['t1']);
    assert.doesNotMatch(fs.readFileSync(path.join(home, 'telemetry.sqlite')).toString('latin1'), /PRIVATE|BASE INSTRUCTIONS|aiet gate/);
  } finally { db.close(); }
});

test('Codex capture skips an unchanged rollout and re-indexes a grown one to the same result as a full index', (t) => {
  const { home, sessions, run } = sandbox(t);
  const file = path.join(sessions, mainFile);
  const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
  fs.writeFileSync(file, `${lines.slice(0, 12).join('\n')}\n${lines[12].slice(0, 20)}`);
  const capture = () => JSON.parse(run(['capture', '--client', 'codex', '--transcript', file, '--json']).stdout).result;
  assert.equal(capture().requests, 2, 'a partial last line waits');
  assert.equal(capture().skipped, 1);
  fs.writeFileSync(file, `${lines.join('\n')}\n`);
  assert.equal(capture().requests, 4);
  const snapshot = (h) => {
    const db = openStore(h, { readOnly: true });
    try { return db.prepare('SELECT prompt_id, node_id, view, measure, value FROM prompt_node_aggregates ORDER BY 1, 2, 3, 4').all().map((r) => ({ ...r })); }
    finally { db.close(); }
  };
  const full = path.join(path.dirname(home), 'full');
  spawnSync(process.execPath, [cli, 'capture', '--client', 'codex', '--transcript', file, '--home', full], { cwd: path.dirname(home) });
  assert.deepEqual(snapshot(home), snapshot(full));
});

test('Codex backfill indexes the workspace rollouts recursively, children as their own workflows', (t) => {
  const { dir, home, run } = sandbox(t);
  const none = JSON.parse(run(['backfill', '--client', 'codex', '--transcripts', path.join(dir, 'sessions'), '--json']).stdout).result;
  assert.equal(none.sessions, 0, 'rollouts from other workspaces are not indexed');
  const result = JSON.parse(run(['backfill', '--client', 'codex', '--transcripts', path.join(dir, 'sessions'), '--workspace', '/synthetic', '--json']).stdout).result;
  assert.deepEqual([result.sessions, result.requests], [2, 5]);
  const db = openStore(home, { readOnly: true });
  try {
    const workflow = db.prepare('SELECT tags FROM nodes WHERE id = ?').get(`codex:${child}`);
    assert.deepEqual(JSON.parse(workflow.tags), { parentWorkflow: `codex:${main}`, agentType: 'reviewer' });
    const native = rollup(db, { view: 'native' }).groups.map((g) => [g.key, g.requests]).sort();
    assert.deepEqual(native, [[`codex:${main}:t1/main`, 3], [`codex:${main}:t2/main`, 1], [`codex:${child}:c1/main`, 1]]);
  } finally { db.close(); }
});
