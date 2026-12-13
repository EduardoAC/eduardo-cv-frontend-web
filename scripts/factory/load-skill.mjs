import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const skillMarker = '@factory-skill/v1 ';
export const skillId = /^[a-z][a-z0-9-]{0,79}$/;
export const activationRef = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const skillRevision = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
export const skillMode = (mode) => mode === 'load' || mode === 'activate';
export const contentDigest = (content) => createHash('sha256').update(content).digest('hex');

export function skillGit(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', timeout: 1000,
    stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...process.env, GIT_DIR: undefined, GIT_WORK_TREE: undefined, GIT_COMMON_DIR: undefined } });
}

export function committedSkill(cwd, revision, skill) {
  if (!skillRevision.test(revision) || !skillId.test(skill)) throw Error('Invalid skill source reference.');
  if (skillGit(cwd, ['cat-file', '-t', revision]).trim() !== 'commit') throw Error('Skill revision must be a commit.');
  const file = '.agents/skills/' + skill + '/SKILL.md';
  const entry = skillGit(cwd, ['ls-tree', revision, '--', file]);
  if (!/^100(?:644|755) blob /.test(entry)) throw Error('Committed project skill unavailable.');
  return skillGit(cwd, ['show', revision + ':' + file]);
}

function loadSkill([mode, skill, parent = null, ...extra]) {
  if (!skillMode(mode) || !skillId.test(skill ?? '') || (parent !== null && !activationRef.test(parent)) || extra.length) {
    throw Error('Usage: node scripts/factory/load-skill.mjs <load|activate> <skill-id> [parent-invocation-ref]');
  }
  const root = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
  const revision = skillGit(root, ['rev-parse', 'HEAD']).trim();
  const content = committedSkill(root, revision, skill);
  const marker = { mode, skill, revision, version: contentDigest(content), invocation: randomUUID(), parent };
  process.stdout.write(skillMarker + JSON.stringify(marker) + '\n' + content);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    loadSkill(process.argv.slice(2));
  } catch (error) {
    process.stderr.write((error.code === 'ENOENT' || error.status === 1) ? 'Project skill unavailable.\n' : error.message + '\n');
    process.exitCode = 1;
  }
}
