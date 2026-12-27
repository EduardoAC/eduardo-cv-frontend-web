import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { backfill, externalHome, hook, repositoryRoot, transcriptDirs } from '../scripts/factory/capture-external.mjs';

const sandbox = (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'factory-external-')));
  fs.chmodSync(dir, 0o700);
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const repo = path.join(dir, 'repos', 'demo-repo');
  const worktree = path.join(repo, '.claude', 'worktrees', 'feature-x');
  fs.mkdirSync(worktree, { recursive: true });
  const projects = path.join(dir, 'claude', 'projects');
  const slug = (p) => p.replace(/[^A-Za-z0-9]/g, '-');
  for (const p of [repo, worktree]) fs.mkdirSync(path.join(projects, slug(p)), { recursive: true });
  fs.mkdirSync(path.join(projects, slug(repo + '-other')), { recursive: true });
  return { dir, repo, worktree, projects, base: path.join(dir, 'factory'), slug };
};

const usage = { input_tokens: 3, cache_creation_input_tokens: 100, cache_read_input_tokens: 0, output_tokens: 7,
  cache_creation: { ephemeral_1h_input_tokens: 100, ephemeral_5m_input_tokens: 0 } };
const session = '99999999-8888-7777-6666-555555555555';
const transcript = (file, cwd) => fs.writeFileSync(file, [
  { type: 'user', uuid: 'u1', parentUuid: null, promptId: 'p1', sessionId: session, cwd, timestamp: '2026-01-01T10:00:00.000Z',
    message: { role: 'user', content: 'placeholder' } },
  { type: 'assistant', uuid: 'a1', parentUuid: 'u1', sessionId: session, cwd, timestamp: '2026-01-01T10:00:05.000Z',
    message: { id: 'msg-1', model: 'synthetic-model', usage, stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] } },
].map((row) => JSON.stringify(row)).join('\n') + '\n');

test('external capture finds the repository and its Claude worktrees, never a sibling with the same prefix', (t) => {
  const s = sandbox(t);
  assert.equal(repositoryRoot(s.worktree), s.repo);
  assert.equal(repositoryRoot(s.repo), s.repo);
  assert.deepEqual(transcriptDirs(s.repo, s.projects).map((dir) => path.basename(dir)).sort(), [s.slug(s.repo), s.slug(s.worktree)].sort());
});

test('external capture keeps a private store per repository with this project\'s price weights', (t) => {
  const s = sandbox(t);
  const home = externalHome(s.repo, s.base);
  assert.equal(home, path.join(s.base, 'external', 'demo-repo'));
  assert.equal(fs.statSync(home).mode & 0o777, 0o700);
  const config = JSON.parse(fs.readFileSync(path.join(home, '.ai-execution-telemetry.json'), 'utf8'));
  const own = JSON.parse(fs.readFileSync(new URL('../.ai-execution-telemetry.json', import.meta.url), 'utf8'));
  assert.deepEqual(config, { version: 1, weights: own.weights });
  assert.throws(() => externalHome(path.join(s.dir, 'bad name!'), s.base));
});

test('the external hook indexes another repository, skips this one and backfill matches it', (t) => {
  const s = sandbox(t);
  const file = path.join(s.projects, s.slug(s.repo), `${session}.jsonl`);
  transcript(file, s.repo);
  const event = { hook_event_name: 'Stop', session_id: session, transcript_path: file, cwd: s.worktree };
  assert.equal(hook({ ...event, hook_event_name: 'UserPromptSubmit' }, { base: s.base, projects: s.projects }), null);
  assert.equal(hook(event, { base: s.base, projects: s.projects, self: s.repo }), null, 'this repository has its own capture');
  assert.equal(fs.existsSync(path.join(s.base, 'external')), false);
  const run = hook(event, { base: s.base, projects: s.projects, self: path.join(s.dir, 'elsewhere') });
  assert.equal(run.ok, true);
  assert.ok(fs.existsSync(path.join(s.base, 'external', 'demo-repo', 'telemetry.sqlite')));
  const outside = path.join(s.dir, `${session}.jsonl`);
  transcript(outside, s.repo);
  assert.throws(() => hook({ ...event, transcript_path: outside }, { base: s.base, projects: s.projects }), /outside/);
  assert.deepEqual(backfill(s.repo, { base: s.base, projects: s.projects }).map((r) => r.ok), [true, true]);
});
