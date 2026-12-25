// Harness turns (task notifications, subagent and peer messages, system reminders, meta rows) fold into the
// owner's prompt in both Claude readers: the trace parser and the incremental cost stream.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { foldRow, newFold, userTurnKind } from '../src/adapters/claude-turns.mjs';
import { adapterVersion, captureSession, claudeIds } from '../src/attribution/capture.mjs';
import { rollup } from '../src/attribution/views.mjs';
import { contractDir } from '../src/contract/validate.mjs';
import { openStore } from '../src/store/store.mjs';
import { parseTranscript } from '../src/trace/claude-transcript.mjs';
import { rules } from './helpers/synthetic.mjs';

const source = path.join(contractDir, 'fixtures', 'claude-harness-turns');
const [name] = fs.readdirSync(source);
const session = name.slice(0, -'.jsonl'.length);
const text = fs.readFileSync(path.join(source, name), 'utf8');
const ids = claudeIds(session);
// Canonical totals (input = uncached + cache reads + cache writes, plus output) of msg-1..msg-6 and of msg-7.
const ownerOne = 7_852;
const ownerTwo = 1_652;

const sandbox = (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-harness-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { dir, home: path.join(dir, 'home'), transcript: path.join(dir, name) };
};
const capture = (home, transcript) => {
  const db = openStore(home);
  try { return captureSession(db, { transcript, rules, root: os.tmpdir() }); } finally { db.close(); }
};
const state = (home) => {
  const db = openStore(home, { readOnly: true });
  try {
    const prompts = db.prepare("SELECT id FROM nodes WHERE kind = 'prompt' ORDER BY id").all().map((row) => row.id);
    const totals = Object.fromEntries(rollup(db, { by: 'prompt' }).groups.map((group) => [group.key, group.total]));
    const facts = db.prepare('SELECT node_id, measure, value FROM facts ORDER BY 1, 2').all().map((row) => ({ ...row }));
    return { prompts, totals, facts };
  } finally { db.close(); }
};

test('a user row is owner, harness or continuation', () => {
  const row = (extra, content = 'text') => ({ type: 'user', promptId: 'p', message: { content }, ...extra });
  assert.equal(userTurnKind(row({ origin: { kind: 'human' } })), 'owner');
  assert.equal(userTurnKind(row({})), 'owner', 'no origin and plain text: an older client, typed by the owner');
  assert.equal(userTurnKind(row({ origin: { kind: 'task-notification' } })), 'harness');
  assert.equal(userTurnKind(row({ origin: { kind: 'peer' } })), 'harness');
  assert.equal(userTurnKind(row({ isMeta: true, origin: { kind: 'human' } })), 'harness');
  assert.equal(userTurnKind(row({}, '<system-reminder> x </system-reminder>')), 'harness');
  assert.equal(userTurnKind(row({}, [{ type: 'text', text: '<side-sessions-event> x' }])), 'harness');
  assert.equal(userTurnKind(row({}, [{ type: 'tool_result', tool_use_id: 't', content: 'x' }])), 'continuation');
  assert.equal(userTurnKind(row({}, '[Request interrupted by user]')), 'continuation');
  assert.equal(userTurnKind(row({ isCompactSummary: true })), 'continuation');
});

test('a harness row with no owner prompt before it stays its own prompt, and an owner row is never folded', () => {
  const fold = newFold();
  const harness = { type: 'user', origin: { kind: 'task-notification' }, message: { content: 'x' } };
  assert.deepEqual(foldRow(fold, { ...harness, promptId: 'h0' }), { prompt: 'h0', kind: 'harness', own: true });
  assert.deepEqual(foldRow(fold, { type: 'user', promptId: 'p1', message: { content: 'typed' } }), { prompt: 'p1', kind: 'owner', own: true });
  assert.deepEqual(foldRow(fold, { ...harness, promptId: 'h1' }), { prompt: 'p1', kind: 'harness', own: false });
  // A later harness row of an owner prompt does not move that prompt.
  foldRow(fold, { type: 'user', promptId: 'p2', message: { content: 'typed' } });
  assert.deepEqual(foldRow(fold, { ...harness, promptId: 'p1' }), { prompt: 'p1', kind: 'harness', own: true });
  assert.deepEqual(fold.alias, { h1: 'p1' });
});

test('the trace parser folds harness turns into the owner prompt and digests only owner text', () => {
  const parsed = parseTranscript(text);
  assert.deepEqual([...parsed.prompts.keys()], ['p1', 'p5']);
  assert.deepEqual(parsed.folded, new Map([['p2', 'p1'], ['p3', 'p1'], ['p4', 'p1']]));
  const one = parsed.prompts.get('p1');
  assert.deepEqual([...one.responses.keys()], ['msg-1', 'msg-2', 'msg-3', 'msg-4', 'msg-5', 'msg-6']);
  assert.equal([...one.responses.values()].reduce((sum, response) => sum + response.usage.total_tokens, 0), ownerOne);
  assert.deepEqual([...one.tools.keys()], ['run1', 'run2']);
  assert.equal(one.tools.get('run2').outcome, 'completed', 'a tool result under a folded promptId closes the owner tool');
  assert.equal(one.started, '2026-01-06T10:00:00.000Z');
  assert.equal(one.last, '2026-01-06T10:03:01.000Z');
  assert.equal(one.digests.size, 1);
  const two = parsed.prompts.get('p5');
  assert.deepEqual([...two.responses.keys()], ['msg-7']);
  assert.equal(two.started, '2026-01-06T10:04:00.000Z');
  assert.equal(two.digests.size, 1, 'the meta row before the owner row is not digested');
});

test('the cost stream folds the same turns, in one pass or resumed from a checkpoint', (t) => {
  const whole = sandbox(t);
  fs.writeFileSync(whole.transcript, text);
  capture(whole.home, whole.transcript);
  const expected = state(whole.home);
  assert.deepEqual(expected.prompts, [ids.prompt('p1'), ids.prompt('p5')]);
  assert.deepEqual(expected.totals, { [ids.prompt('p1')]: ownerOne, [ids.prompt('p5')]: ownerTwo });
  // Cut inside the folded notification turn: the fold state travels in the checkpoint.
  const lines = text.split('\n').filter(Boolean);
  const split = sandbox(t);
  fs.writeFileSync(split.transcript, lines.slice(0, 6).join('\n') + '\n');
  capture(split.home, split.transcript);
  fs.appendFileSync(split.transcript, lines.slice(6).join('\n') + '\n');
  capture(split.home, split.transcript);
  assert.deepEqual(state(split.home), expected);
});

test('a checkpoint from another adapter version re-indexes the session from scratch', (t) => {
  const box = sandbox(t);
  fs.writeFileSync(box.transcript, text);
  capture(box.home, box.transcript);
  const expected = state(box.home);
  const db = openStore(box.home);
  try { db.prepare('UPDATE index_checkpoints SET adapter = ?').run('claude-code/4'); } finally { db.close(); }
  assert.deepEqual(capture(box.home, box.transcript).skipped, 0);
  assert.deepEqual(state(box.home), expected);
  const after = openStore(box.home, { readOnly: true });
  try { assert.deepEqual(after.prepare('SELECT DISTINCT adapter FROM index_checkpoints').all().map((row) => row.adapter), [adapterVersion]); }
  finally { after.close(); }
});

test('cancelling a folded follow-up does not interrupt the owner prompt', () => {
  const lines = text.split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const at = lines.findIndex((row) => row.uuid === 'r2');
  lines.splice(at + 1, 0, { ...lines[at], uuid: 'i1', parentUuid: 'r2', interruptedByCancel: true,
    message: { role: 'user', content: [{ type: 'text', text: '[Request interrupted by user]' }] } });
  const parsed = parseTranscript(lines.map((row) => JSON.stringify(row)).join('\n') + '\n');
  assert.equal(parsed.prompts.get('p1').interrupted, false);
});
