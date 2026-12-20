// Prompts whose owner text matches telemetryWorkPrompts are telemetry work the owner asked for: the gate skips
// them like edit-based telemetry work. The text is matched in memory only and never reaches the store.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { captureSession } from '../src/attribution/capture.mjs';
import { codexRollout } from '../src/adapters/codex.mjs';
import { compileRules, loadDefaults, mergeConfig } from '../src/config.mjs';
import { gate } from '../src/gate.mjs';
import { openStore } from '../src/store/store.mjs';

const rules = compileRules(mergeConfig(loadDefaults(), { version: 1,
  instructions: [{ file: 'AGENTS.md', clients: ['claude-code', 'codex'], pattern: 'telemetry hook' }],
  telemetryWorkPrompts: ['\\bmeter\\b', 'token-report'],
  gate: { prompts: 1, telemetryCalls: 0, cacheReadPerRequest: 50, cache_write: 200, output: 0, uncached: 0 } }));
const session = '44444444-5555-6666-7777-888888888888';

// Three prompts, each running one telemetry command: the first and the third carry owner text that matches
// (case-insensitively, the third inside a text block), the second does not.
function rows() {
  const base = { sessionId: session, cwd: '/synthetic' };
  const at = (n) => new Date(Date.UTC(2026, 0, 1, 10, 0, n)).toISOString();
  const usage = { input_tokens: 5, cache_creation_input_tokens: 100, cache_read_input_tokens: 0, output_tokens: 4,
    cache_creation: { ephemeral_1h_input_tokens: 100, ephemeral_5m_input_tokens: 0 } };
  const out = [];
  const prompt = (id, n, content) => {
    out.push({ ...base, type: 'user', uuid: `u${id}`, parentUuid: null, promptId: id, timestamp: at(n), message: { role: 'user', content } });
    out.push({ ...base, type: 'assistant', uuid: `a${id}`, parentUuid: `u${id}`, timestamp: at(n + 1),
      message: { id: `m${id}`, model: 'synthetic-model', usage, stop_reason: 'tool_use',
        content: [{ type: 'tool_use', id: `t${id}`, name: 'Bash', input: { command: 'aiet gate' } }] } });
    out.push({ ...base, type: 'user', uuid: `r${id}`, parentUuid: `a${id}`, promptId: id, timestamp: at(n + 2),
      message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: `t${id}`, content: 'ok' }] } });
    out.push({ ...base, type: 'assistant', uuid: `b${id}`, parentUuid: `r${id}`, timestamp: at(n + 3),
      message: { id: `n${id}`, model: 'synthetic-model', usage: { ...usage, cache_creation_input_tokens: 0, cache_read_input_tokens: 100,
        cache_creation: { ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 0 } }, stop_reason: 'end_turn', content: [{ type: 'text', text: 'done' }] } });
  };
  prompt('pa', 0, 'Verify the SECRETMARKER-ALPHA Meter results');
  prompt('pb', 10, 'Refactor SECRETMARKER-BETA header spacing');
  prompt('pc', 20, [{ type: 'text', text: 'run the Token-Report SECRETMARKER-GAMMA' }]);
  return out;
}

test('a prompt whose owner text matches is skipped as requested; a plain prompt with a telemetry call still fails', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-requested-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const db = openStore(path.join(home, 'store'));
  t.after(() => db.close());
  const file = path.join(home, 'session.jsonl');
  const lines = rows().map((row) => JSON.stringify(row));
  // Captured in two steps: a tool result row of a requested prompt re-emits its node in the second drain.
  fs.writeFileSync(file, lines.slice(0, 2).join('\n') + '\n');
  captureSession(db, { transcript: file, rules, root: home, final: false });
  fs.writeFileSync(file, lines.join('\n') + '\n');
  captureSession(db, { transcript: file, rules, root: home });
  const tags = (p) => JSON.parse(db.prepare('SELECT tags FROM nodes WHERE id = ?').get(`claude-code:session:${p}`).tags);
  assert.deepEqual([tags('pa'), tags('pb'), tags('pc')], [{ telemetryWork: 'requested' }, {}, { telemetryWork: 'requested' }]);

  const result = gate(db, rules, { prompts: 5 });
  assert.deepEqual([result.skipped.requested, result.skipped.telemetryWork, result.prompts], [2, 0, 1]);
  assert.deepEqual(result.ids, [`claude-code:session:pb`], 'only the plain prompt is eligible');
  assert.ok(result.over.includes('pb:telemetryCalls'), 'its telemetry call still counts');
  assert.equal(gate(db, rules, { prompts: 1, exclude: ['pb'] }).prompts, 0);
});

test('the prompt text is matched in memory only: nothing of it reaches the store', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-requested-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const store = path.join(home, 'store');
  const db = openStore(store);
  const file = path.join(home, 'session.jsonl');
  fs.writeFileSync(file, rows().map((row) => JSON.stringify(row)).join('\n') + '\n');
  captureSession(db, { transcript: file, rules, root: home });
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  db.close();
  for (const name of fs.readdirSync(store)) {
    const bytes = fs.readFileSync(path.join(store, name)).toString('latin1');
    assert.doesNotMatch(bytes, /SECRETMARKER|Meter results|header spacing|Token-Report/i, name);
  }
});

test('Codex: the owner message matches, injected context and the AGENTS.md section never do', () => {
  const message = (role, text, n) => ({ type: 'response_item', timestamp: `2026-01-01T00:00:0${n}Z`, payload: { type: 'message', role, content: [{ type: 'input_text', text }] } });
  const start = (turn, n) => ({ type: 'event_msg', timestamp: `2026-01-01T00:00:0${n}Z`, payload: { type: 'task_started', turn_id: turn } });
  const build = (...turns) => [{ type: 'session_meta', timestamp: '2026-01-01T00:00:00Z', payload: { id: 'th' } }, ...turns.flat()];
  const prompts = (rowList) => Object.fromEntries(codexRollout(rowList, { rules }).nodes.filter((n) => n.kind === 'prompt').map((n) => [n.id.split(':').at(-1), n.tags ?? {}]));
  const found = prompts(build(
    [start('t1', 1), message('user', '# AGENTS.md instructions for /w\n\n<INSTRUCTIONS>\nthe telemetry hook meter\n</INSTRUCTIONS>', 2),
      message('user', '<environment_context>meter</environment_context>', 3), message('user', 'tidy the header', 4)],
    [start('t2', 5), message('user', 'check the Meter output', 6)]));
  assert.deepEqual(found, { t1: {}, t2: { telemetryWork: 'requested' } });
});
