import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { captureSession } from '../src/attribution/capture.mjs';
import { newStream } from '../src/attribution/context.mjs';
import { createIndexer } from '../src/attribution/index.mjs';
import { rollup } from '../src/attribution/views.mjs';
import { gate, promptSelfCost } from '../src/gate.mjs';
import { openStore, transaction } from '../src/store/store.mjs';
import { rules, transcript } from './helpers/synthetic.mjs';

function store(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-gate-'));
  const db = openStore(home);
  t.after(() => { db.close(); fs.rmSync(home, { recursive: true, force: true }); });
  return { db, home };
}

// A prompt whose first request writes the telemetry instruction lines (and 10 tokens of user text), and whose
// later requests read them: no telemetry calls. tools: extra tool nodes (tags) under the main agent.
let minute = 0;
function seed(db, name, requests, instructionTokens, tools = []) {
  const prompt = `synthetic:s:${name}`;
  const agent = `${prompt}/main`;
  const at = () => new Date(Date.UTC(2026, 0, 1, 0, minute++)).toISOString();
  transaction(db, () => {
    const indexer = createIndexer(db);
    const ids = Array.from({ length: requests }, (_, i) => `${agent}/r${i}`);
    indexer.nodes([{ id: 'synthetic:s', kind: 'workflow', parent: null },
      { id: prompt, kind: 'prompt', parent: 'synthetic:s', client: 'synthetic', provider: 'anthropic', started: at() },
      { id: agent, kind: 'agent', parent: prompt, tags: { agentType: 'main' } },
      ...tools.map((tags, i) => ({ id: `${agent}/t${i}`, kind: 'tool', parent: agent, tags })),
      ...ids.map((id) => ({ id, kind: 'request', parent: agent }))]);
    const state = newStream(prompt);
    ids.forEach((id, i) => indexer.request(state, {
      id, prompt, scope: agent, at: at(), ttlReported: true, allocatable: true, instructionTokens,
      native: i ? { read: instructionTokens + 10, write1h: 0, write5m: 0, write: 0, uncached: 0, output: 1, reasoning: null }
        : { read: 0, write1h: 0, write5m: instructionTokens + 10, write: 0, uncached: 0, output: 1, reasoning: null },
      added: i ? [] : [{ key: 'u', kind: 'user', origin: prompt, tokens: 10 }], removed: [],
      output: [{ key: `${id}/o`, kind: 'text', origin: agent, tokens: 1, entersContext: false }] }));
    indexer.flush();
  });
  return prompt;
}

test('engine self-cost is the rollup --tag telemetry view of each prompt, with calls and carried reads', (t) => {
  const { db, home } = store(t);
  const file = path.join(home, 'session.jsonl');
  fs.writeFileSync(file, transcript());
  fs.writeFileSync(path.join(home, 'AGENTS.md'), 'intro\nthe telemetry hook writes a summary\n');
  captureSession(db, { transcript: file, rules, root: home });
  const [p1, p2] = ['p1', 'p2'].map((p) => promptSelfCost(db, `claude-code:session:${p}`, rules, { root: home }));
  for (const cost of [p1, p2]) {
    const view = rollup(db, { by: 'prompt', tag: 'telemetry', prompt: cost.id }).total;
    for (const name of ['uncached', 'cache_write', 'cache_read', 'output']) assert.equal(cost.telemetry[name], view[name], `${cost.id} ${name}`);
  }
  assert.deepEqual([p1.telemetryCalls, p1.telemetryWork, p1.estimator, p1.instructionTokens], [1, false, 'context/1', 9]);
  assert.ok(p1.parts.tools.output > 0 && p1.parts.instructions.cache_write > 0, 'the call and the instruction lines');
  assert.equal(p2.telemetryCalls, 0);
  assert.ok(p2.parts.tools.cache_read > 0, 'p2 carries the telemetry result in its context');
  assert.ok(p1.telemetry.weighted > 0 && p1.prompt.weighted > p1.telemetry.weighted);
  const result = gate(db, rules, { prompts: 1, exclude: ['p2'] });
  assert.deepEqual([result.pass, result.over, result.estimator], [false, ['p1:telemetryCalls', 'p1:output'], 'context/1']);
});

test('the gate holds instruction reads, writes and its prompt count; work and exclusions are skipped', (t) => {
  const { db } = store(t);
  assert.equal(gate(null, rules).pass, false, 'a missing store fails');
  seed(db, 'ok', 30, 41);
  const one = gate(db, rules, { prompts: 1 });
  assert.deepEqual([one.pass, one.ids], [true, ['synthetic:s:ok']], '30 requests at 41 tokens pass although they read 1,189');
  assert.equal(one.totals.cache_read, 41 * 29);
  assert.equal(gate(db, rules, { prompts: 5 }).pass, false, 'too few prompts');
  seed(db, 'write', 2, 250);
  assert.deepEqual(gate(db, rules, { prompts: 1 }).over, ['write:cache_read', 'write:cache_write']);
  seed(db, 'work', 3, 41, [{ tool: 'Edit', telemetryWork: true }]);
  const work = gate(db, rules, { prompts: 1 });
  assert.deepEqual([work.skipped.telemetryWork, work.ids], [1, ['synthetic:s:write']], 'telemetry work never counts');
  const excluded = gate(db, rules, { prompts: 1, exclude: ['wri'] });
  assert.deepEqual([excluded.skipped.excluded, excluded.ids], [1, ['synthetic:s:ok']]);
});

test('encrypted tool arguments leave telemetry calls unverified, not failed', (t) => {
  const { db } = store(t);
  seed(db, 'enc', 4, 20, [{ tool: 'exec_command', arguments: 'encrypted' }]);
  const cost = promptSelfCost(db, 'synthetic:s:enc', rules);
  assert.deepEqual([cost.telemetryCalls, cost.reason], [null, 'arguments_encrypted']);
  const result = gate(db, rules, { prompts: 1 });
  assert.deepEqual([result.pass, result.unverified], [true, ['enc']]);
});
