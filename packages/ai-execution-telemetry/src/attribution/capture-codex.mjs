// Indexing of Codex rollouts: one file is one thread. A changed file is re-indexed whole (its rows are
// regenerable); an unchanged one is skipped by size, mtime and head checksum. One transaction per file.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { codexAdapterVersion, codexIds, codexRollout } from '../adapters/codex.mjs';
import { transaction } from '../store/store.mjs';
import { newStream } from './context.mjs';
import { createIndexer } from './index.mjs';
import { saveSnapshot } from './instructions.mjs';

const rowsOf = (text) => {
  const rows = [];
  // A live rollout may end in a partial line; it waits for the next capture.
  for (const line of text.slice(0, text.lastIndexOf('\n') + 1).split('\n')) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); } catch { /* a corrupt line is skipped */ }
  }
  return rows;
};

export function resetThread(db, thread, file) {
  if (!/^[\w-]+$/.test(thread)) throw Error('Invalid thread id');
  const prefix = codexIds(thread).workflow;
  const like = (column) => `${column} = '${prefix}' OR ${column} LIKE '${prefix}:%' OR ${column} LIKE '${prefix}/%'`;
  db.exec(`DELETE FROM context_segments WHERE stream = '${prefix}'`);
  db.exec(`DELETE FROM request_splits WHERE ${like('request_id')}`);
  db.exec(`DELETE FROM prompt_node_aggregates WHERE ${like('prompt_id')}`);
  db.exec(`DELETE FROM facts WHERE ${like('node_id')}`);
  db.exec(`UPDATE nodes SET parent_id = NULL WHERE ${like('id')}`);
  db.exec(`DELETE FROM nodes WHERE ${like('id')}`);
  db.prepare('DELETE FROM index_checkpoints WHERE source = ?').run(file);
}

export function captureRollout(db, { rollout, rules, root, reset = false, options = {}, now = () => new Date().toISOString() }) {
  const stat = fs.statSync(rollout);
  const text = fs.readFileSync(rollout, 'utf8');
  const head = createHash('sha256').update(text.slice(0, 4096)).digest('hex');
  const checkpoint = db.prepare('SELECT * FROM index_checkpoints WHERE source = ?').get(rollout);
  const end = Buffer.byteLength(text.slice(0, text.lastIndexOf('\n') + 1));
  if (!reset && checkpoint && checkpoint.adapter === codexAdapterVersion && checkpoint.byte_offset === end && checkpoint.head_sha256 === head) {
    return { sources: 0, rows: 0, requests: 0, skipped: 1 };
  }
  const rows = rowsOf(text);
  const { thread, nodes, requests, instructions } = codexRollout(rows, { rules });
  transaction(db, () => {
    resetThread(db, thread, rollout);
    const indexer = createIndexer(db, { now });
    indexer.nodes(nodes);
    const state = newStream(codexIds(thread).workflow);
    for (const request of requests) indexer.request(state, request, options);
    indexer.flush();
    // The rollout shows what applied, so its snapshot replaces any earlier one of the thread's prompts.
    for (const prompt of instructions.keys()) db.prepare('DELETE FROM instruction_snapshots WHERE prompt_id = ?').run(prompt);
    for (const [prompt, entries] of instructions) saveSnapshot(db, prompt, 'codex', entries, now());
    db.prepare(`INSERT INTO index_checkpoints (source, client, path, adapter, byte_offset, size, mtime_ms, head_sha256, updated_at, state)
      VALUES (?, 'codex', ?, ?, ?, ?, ?, ?, ?, NULL)`).run(rollout, rollout, codexAdapterVersion, end, stat.size, Math.round(stat.mtimeMs), head, now());
  });
  return { sources: 1, rows: rows.length, requests: requests.length, skipped: 0 };
}

// Rollout files under a directory, recursively (Codex nests them by date).
export function rolloutFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...rolloutFiles(file));
    else if (/^rollout-.*\.jsonl$/.test(entry.name)) out.push(file);
  }
  return out.sort();
}

// The workspace a rollout ran in (its session_meta cwd), read from the first line only; null if unknown.
export function rolloutWorkspace(file) {
  const handle = fs.openSync(file, 'r');
  const buffer = Buffer.alloc(65_536);
  let n;
  try { n = fs.readSync(handle, buffer, 0, buffer.length, 0); } finally { fs.closeSync(handle); }
  const text = buffer.subarray(0, n).toString('utf8');
  const end = text.indexOf('\n');
  try {
    const first = JSON.parse(end < 0 ? text : text.slice(0, end));
    return first.type === 'session_meta' && typeof first.payload?.cwd === 'string' ? path.resolve(first.payload.cwd) : null;
  } catch { return null; }
}
