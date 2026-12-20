// Instruction snapshots: the always-loaded telemetry lines that applied when a prompt ran, per instruction file
// of the project config. Files are read only through the config's paths: now (capture), at the prompt's start
// from the project's Git history (backfill), or as the client's own transcript shows them (Codex). Stored per
// prompt without text: bytes and count of the matched lines, and a checksum. The first snapshot of a prompt wins.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const sha256 = (text) => createHash('sha256').update(text).digest('hex');
export const rulesFor = (rules, client) => rules.instructions.filter((rule) => rule.clients.includes(client));
export const matchedLines = (rule, text) => text.split('\n').filter((line) => rule.regex.test(line));
const measure = (rule, text, source) => {
  const lines = matchedLines(rule, text);
  return { file: rule.file, bytes: lines.reduce((sum, line) => sum + Buffer.byteLength(line) + 1, 0), lines: lines.length, sha256: sha256(text), source, reason: null };
};
const unresolved = (rule, reason) => ({ file: rule.file, bytes: null, lines: null, sha256: null, source: 'unresolved', reason });
const absent = (rule, source) => ({ file: rule.file, bytes: 0, lines: 0, sha256: null, source, reason: null });
const within = (root, file) => {
  const target = path.resolve(root, file);
  if (target !== root && !target.startsWith(root + path.sep)) throw Object.assign(Error(`Instruction file outside the project: ${file}`), { code: 'config' });
  return target;
};

// The config's instruction files as they are now.
export function snapshotNow(rules, client, root) {
  return rulesFor(rules, client).map((rule) => {
    const file = within(root, rule.file);
    return fs.existsSync(file) ? measure(rule, fs.readFileSync(file, 'utf8'), 'capture') : absent(rule, 'capture');
  });
}

// A resolver over the project's Git history: each config file's commits are listed once, each version read once.
// The version that applied at a time is the newest commit at or before it; none yet means the file did not exist.
export function gitResolver(root) {
  const run = (args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 });
  const commits = new Map();
  const versions = new Map();
  const history = (file) => {
    if (!commits.has(file)) {
      try {
        commits.set(file, run(['log', '--format=%H %ct', '--', file]).split('\n').filter(Boolean)
          .map((line) => { const [hash, seconds] = line.split(' '); return { hash, at: Number(seconds) * 1000 }; }));
      } catch { commits.set(file, null); }
    }
    return commits.get(file);
  };
  return (rule, started) => {
    within(root, rule.file);
    const list = history(rule.file);
    if (!list) return unresolved(rule, 'git_unavailable');
    if (!list.length) return unresolved(rule, 'not_in_history');
    const at = Date.parse(started ?? '');
    if (!Number.isFinite(at)) return unresolved(rule, 'no_start_time');
    const commit = list.find((c) => c.at <= at);
    if (!commit) return absent(rule, 'git');
    const key = `${commit.hash}:${rule.file}`;
    if (!versions.has(key)) { try { versions.set(key, run(['show', key])); } catch { versions.set(key, null); } }
    const text = versions.get(key);
    return text === null ? absent(rule, 'git') : measure(rule, text, 'git');
  };
}

// Matched lines of a client's own transcript text (in memory only), per config file.
export function snapshotFromText(rules, client, text) {
  return rulesFor(rules, client).map((rule) => {
    const lines = matchedLines(rule, text);
    return { file: rule.file, bytes: lines.reduce((sum, line) => sum + Buffer.byteLength(line) + 1, 0), lines: lines.length,
      sha256: lines.length ? sha256(lines.join('\n')) : null, source: 'rollout', reason: null };
  });
}

export function saveSnapshot(db, prompt, client, entries, at) {
  const put = db.prepare(`INSERT OR IGNORE INTO instruction_snapshots (prompt_id, client, file, bytes, lines, sha256, source, reason, recorded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const e of entries) put.run(prompt, client, e.file, e.bytes, e.lines, e.sha256, e.source, e.reason, at);
}

export const loadSnapshot = (db, prompt) => db.prepare('SELECT file, bytes, lines, sha256, source, reason FROM instruction_snapshots WHERE prompt_id = ? ORDER BY file').all(prompt);

// Tokens of a snapshot (bytes over the prose rate, as instructionShare), or null when any file is unresolved.
export const snapshotTokens = (entries, rules) => entries.some((e) => e.bytes === null) ? null
  : Math.round(entries.reduce((sum, e) => sum + e.bytes, 0) / (rules.bytesPerToken?.prose ?? 4));
