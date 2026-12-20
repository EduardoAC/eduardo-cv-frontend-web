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
    assert.deepEqual(tools, [[`${w}/t:call-1`, { tool: 'exec', telemetry: true }],
      [`${w}/t:call-2`, { tool: 'collaboration/spawn_agent' }]], 'readable arguments are matched in memory: boolean tags only');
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
    // Self-cost: the instruction share is attributed; readable arguments make the telemetry calls countable.
    const cost = promptSelfCost(db, `${w}:t1`, { weights: {} });
    assert.deepEqual([cost.telemetryCalls, cost.reason, cost.coverage, cost.client], [1, null, 'full', 'codex']);
    assert.ok(cost.parts.instructions.uncached + cost.parts.instructions.cache_read > 0);
    const rules = { gate: { prompts: 1, telemetryCalls: 0, cacheReadPerRequest: 50, cache_write: 200, output: 0, uncached: 1_000 } };
    const held = gate(db, rules, { exclude: ['t2'] });
    assert.deepEqual([held.unverified, held.over.filter((o) => o.endsWith('telemetryCalls'))], [[], ['t1:telemetryCalls']]);
    assert.doesNotMatch(fs.readFileSync(path.join(home, 'telemetry.sqlite')).toString('latin1'), /PRIVATE|BASE INSTRUCTIONS|aiet gate/);
  } finally { db.close(); }
});

test('Codex capture skips an unchanged rollout and re-indexes a grown one to the same result as a full index', (t) => {
  const { home, sessions, run } = sandbox(t);
  const file = path.join(sessions, mainFile);
  const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
  fs.writeFileSync(file, `${lines.slice(0, 13).join("\n")}\n${lines[13].slice(0, 20)}`);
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

test('no Codex argument text reaches the store or an export: only boolean tags are kept', (t) => {
  const { dir, home, sessions, run } = sandbox(t);
  assert.equal(run(['capture', '--client', 'codex', '--transcript', path.join(sessions, mainFile)]).status, 0);
  for (const profile of ['public', 'private']) assert.equal(run(['export', '--profile', profile, '--out', path.join(dir, `out-${profile}`)]).status, 0);
  const files = (root) => fs.readdirSync(root, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(path.join(root, e.name)) : [path.join(root, e.name)]);
  for (const file of [...files(home), ...files(path.join(dir, 'out-public')), ...files(path.join(dir, 'out-private'))]) {
    assert.doesNotMatch(fs.readFileSync(file).toString('latin1'), /PRIVATE ARGUMENT|aiet gate|"PRIVATE"/, path.basename(file));
  }
});

test('Codex argument tags: encrypted only when unreadable; telemetry and telemetry work from readable arguments', async () => {
  const { argumentTags } = await import('../src/adapters/codex.mjs');
  const { compileRules, loadDefaults, mergeConfig } = await import('../src/config.mjs');
  const rules = compileRules(mergeConfig(loadDefaults(), { workPaths: ['(?:^|/)telemetry-pkg/'] }));
  assert.deepEqual(argumentTags(rules, 'exec', { type: 'custom_tool_call' }), { arguments: 'encrypted' });
  assert.deepEqual(argumentTags(rules, 'exec', { type: 'custom_tool_call', input: 'npm test' }), {});
  assert.deepEqual(argumentTags(rules, 'shell', { type: 'function_call', arguments: '{"command":["aiet","rollup"]}' }), { telemetry: true },
    'an argv array matches as its command line');
  assert.deepEqual(argumentTags(rules, 'exec_command', { type: 'function_call', arguments: '{"cmd":"aiet rollup --by tool"}' }), { telemetry: true });
  assert.deepEqual(argumentTags(rules, 'local_shell', { type: 'local_shell_call', action: { type: 'exec', command: ['cat', '/x/.codex/sessions/a'] } }), { telemetry: true });
  assert.deepEqual(argumentTags(rules, 'apply_patch', { type: 'custom_tool_call', input: '*** Begin Patch\n*** Update File: src/telemetry-pkg/a.mjs\n' }), { telemetryWork: true });
});

test('Codex sizes: tool outputs as kept in context, agent messages by their text', async () => {
  const { codexRollout, outputTokenCap, outputTokens } = await import('../src/adapters/codex.mjs');
  const { compileRules, loadDefaults } = await import('../src/config.mjs');
  const rules = compileRules(loadDefaults());
  const long = 'x'.repeat(3 * (outputTokenCap + 5_000));
  assert.deepEqual(outputTokens(long, rules), { tokens: outputTokenCap, truncation: 'rule' }, 'an output over the cap is truncated by rule');
  const shown = `Total output lines: 9000\n${long}\n…4000 tokens truncated…`;
  assert.equal(outputTokens(shown, rules).truncation, 'rollout', 'the rollout shows its own truncation: sized as shown');
  assert.ok(outputTokens(shown, rules).tokens > outputTokenCap);
  const image = { type: 'input_image', image_url: `data:image/png;base64,${'A'.repeat(16_000)}` };
  assert.deepEqual(outputTokens([{ type: 'input_text', text: 'abc' }, image], rules), { tokens: 1 + Math.ceil(Buffer.byteLength(image.image_url) / 1600), truncation: null });
  const rows = [
    { type: 'session_meta', timestamp: '2026-01-01T00:00:00Z', payload: { id: 'thread-1' } },
    { type: 'event_msg', timestamp: '2026-01-01T00:00:01Z', payload: { type: 'task_started', turn_id: 't1' } },
    { type: 'response_item', timestamp: '2026-01-01T00:00:02Z', payload: { type: 'agent_message', author: 'a', recipient: 'b', id: 'm1',
      internal_chat_message_metadata_passthrough: { blob: 'z'.repeat(5_000) }, content: [{ type: 'input_text', text: 'hello agent' }, { type: 'encrypted_content', encrypted_content: 'E'.repeat(2_000) }] } },
    { type: 'token_usage_record', timestamp: '2026-01-01T00:00:03Z', payload: { thread_id: 'thread-1', turn_id: 't1', response_id: 'r1', usage: { input_tokens: 100, cached_input_tokens: 0, output_tokens: 1 } } },
  ];
  const [request] = codexRollout(rows, { rules }).requests;
  const message = request.added.find((s) => s.group === 'agent_message');
  assert.equal(message.tokens, codexRollout(rows.map((r) => r.payload?.type === 'agent_message' ? { ...r, payload: { ...r.payload, content: [r.payload.content[0]] } } : r), { rules })
    .requests[0].added.find((s) => s.group === 'agent_message').tokens + 375, 'text plus the encrypted part (2,000 chars x 3/4 / 4), never the metadata');
});

test('Codex instruction lines are carved from the AGENTS.md section only, and each prompt keeps the snapshot shown', async () => {
  const { codexRollout } = await import('../src/adapters/codex.mjs');
  const { compileRules, loadDefaults, mergeConfig } = await import('../src/config.mjs');
  const rules = compileRules(mergeConfig(loadDefaults(), { instructions: [{ file: 'AGENTS.md', clients: ['codex'], pattern: 'telemetry hook' }] }));
  const message = (role, text, at) => ({ type: 'response_item', timestamp: at, payload: { type: 'message', role, content: [{ type: 'input_text', text }] } });
  const usage = (turn, id, at) => ({ type: 'token_usage_record', timestamp: at, payload: { thread_id: 'th', turn_id: turn, response_id: id, usage: { input_tokens: 500, cached_input_tokens: 0, output_tokens: 1 } } });
  const rows = [
    { type: 'session_meta', timestamp: '2026-01-01T00:00:00Z', payload: { id: 'th' } },
    { type: 'event_msg', timestamp: '2026-01-01T00:00:01Z', payload: { type: 'task_started', turn_id: 't1' } },
    message('developer', 'skills: the telemetry hook skill does many things', '2026-01-01T00:00:02Z'),
    message('user', '# AGENTS.md instructions for /w\n\n<INSTRUCTIONS>\nintro\nthe telemetry hook logs\n</INSTRUCTIONS>\nthe telemetry hook outside', '2026-01-01T00:00:03Z'),
    usage('t1', 'r1', '2026-01-01T00:00:04Z'),
    { type: 'event_msg', timestamp: '2026-01-01T00:00:05Z', payload: { type: 'task_started', turn_id: 't2' } },
    message('user', 'please explain the telemetry hook', '2026-01-01T00:00:06Z'),
    usage('t2', 'r2', '2026-01-01T00:00:07Z'),
  ];
  const { requests, instructions } = codexRollout(rows, { rules });
  assert.deepEqual(requests.flatMap((r) => r.added.filter((s) => s.kind === 'instructions' && s.origin?.endsWith('/@instructions:telemetry')).map((s) => s.key.split('/').at(-1))), ['i1#telemetry']);
  assert.deepEqual([...instructions.values()].map((e) => [e[0].lines, e[0].bytes, e[0].source]), [[1, 24, 'rollout'], [1, 24, 'rollout']]);
});
