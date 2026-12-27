// Incremental indexing of one Claude Code session: its transcript plus subagent transcripts. Each file has a
// checkpoint (byte offset, adapter and context state); only new complete lines are parsed. One IMMEDIATE
// transaction per session, so concurrent captures serialise and a failure leaves the checkpoint unchanged.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { claudeStream } from '../adapters/claude-code.mjs';
import { instructionShare, isTelemetryTool, isTelemetryWork } from '../self-cost.mjs';
import { transaction } from '../store/store.mjs';
import { newStream } from './context.mjs';
import { createIndexer } from './index.mjs';
import { gitResolver, loadSnapshot, rulesFor, saveSnapshot, snapshotNow, snapshotTokens } from './instructions.mjs';

// Prompts captured live started at most this long ago: their instruction files are read as they are now.
const liveWindowMs = 6 * 3_600_000;

// The instruction snapshot of each new prompt: the files now for a live capture of a recent prompt, else the
// project's Git history at the prompt's start. Returns the tokens per prompt for the engine (current files when
// a snapshot is unresolved; the self-cost view then reports partial coverage).
export function instructionSnapshots(db, { prompts, client, rules, root, history, now, resolver }) {
  const fallback = instructionShare(rules, client, root).tokens;
  const tokens = new Map();
  for (const { id, started } of prompts) {
    if (!loadSnapshot(db, id).length && rulesFor(rules, client).length) {
      const live = !history && started && Date.parse(now()) - Date.parse(started) <= liveWindowMs;
      saveSnapshot(db, id, client, live ? snapshotNow(rules, client, root) : rulesFor(rules, client).map((rule) => resolver()(rule, started)), now());
    }
    tokens.set(id, snapshotTokens(loadSnapshot(db, id), rules) ?? fallback);
  }
  return tokens;
}

// claude-code/5 folds harness turns (task notifications, subagent and peer messages, system reminders) into the
// owner's prompt; claude-code/6 records tool spans and subagent starts. A checkpoint written by another adapter
// version is stale: the session is re-indexed from scratch.
export const adapterVersion = 'claude-code/6';

export function claudeIds(session) {
  const workflow = `claude-code:${session}`;
  return { workflow, prompt: (native) => `${workflow}:${native}`, agent: (prompt) => `${prompt}/main`,
    request: (message) => `${workflow}/r:${message}`, tool: (use) => `${workflow}/t:${use}`, subagent: (agent) => `${workflow}/a:${agent}` };
}

// New complete lines of a file from a byte offset. A partial last line waits for the next capture.
function readNew(file, offset) {
  const size = fs.statSync(file).size;
  if (size <= offset) return { rows: [], end: offset, size };
  const handle = fs.openSync(file, 'r');
  const buffer = Buffer.alloc(size - offset);
  try { fs.readSync(handle, buffer, 0, buffer.length, offset); } finally { fs.closeSync(handle); }
  const last = buffer.lastIndexOf(10);
  if (last < 0) return { rows: [], end: offset, size };
  const rows = [];
  for (const line of buffer.subarray(0, last).toString('utf8').split('\n')) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); } catch { /* a corrupt line is skipped, never retried */ }
  }
  return { rows, end: offset + last + 1, size };
}

const headHash = (file) => {
  const handle = fs.openSync(file, 'r');
  const buffer = Buffer.alloc(4096);
  try { const n = fs.readSync(handle, buffer, 0, 4096, 0); return createHash('sha256').update(buffer.subarray(0, n)).digest('hex'); }
  finally { fs.closeSync(handle); }
};

export function subagentFiles(transcript) {
  const directory = path.join(transcript.replace(/\.jsonl$/, ''), 'subagents');
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory).filter((name) => /^agent-[\w-]+\.jsonl$/.test(name)).sort().map((name) => {
    const agent = name.slice(6, -6);
    let meta = {};
    try { meta = JSON.parse(fs.readFileSync(path.join(directory, `agent-${agent}.meta.json`), 'utf8')); } catch { /* unknown type */ }
    return { agent, file: path.join(directory, name), type: typeof meta.agentType === 'string' ? meta.agentType : null,
      toolUseId: typeof meta.toolUseId === 'string' ? meta.toolUseId : null, finished: meta.finished === true };
  });
}

// Remove everything indexed from one session: it is regenerable from the transcripts.
export function resetSession(db, session, files) {
  const prefix = `${claudeIds(session).workflow}`;
  const like = (column) => `${column} = '${prefix}' OR ${column} LIKE '${prefix}:%' OR ${column} LIKE '${prefix}/%'`;
  if (!/^[\w.-]+$/.test(session)) throw Error('Invalid session id');
  db.exec(`DELETE FROM context_segments WHERE stream = '${session}' OR stream LIKE '${session}/%'`);
  db.exec(`DELETE FROM request_splits WHERE ${like('request_id')}`);
  db.exec(`DELETE FROM prompt_node_aggregates WHERE ${like('prompt_id')}`);
  db.exec(`DELETE FROM facts WHERE ${like('node_id')}`);
  db.exec(`UPDATE nodes SET parent_id = NULL WHERE ${like('id')}`);
  db.exec(`DELETE FROM nodes WHERE ${like('id')}`);
  const drop = db.prepare('DELETE FROM index_checkpoints WHERE source = ?');
  for (const file of files) drop.run(file);
}

// Index what is new in a session. final: the session's main stream is complete up to its end (Stop, backfill).
// history: resolve instruction snapshots of new prompts from Git history (backfill), never from today's files.
export function captureSession(db, { transcript, rules, root, final = true, reset = false, history = false, options = {}, now = () => new Date().toISOString() }) {
  const session = path.basename(transcript, '.jsonl');
  const ids = claudeIds(session);
  let git = null;
  const resolver = () => (git ??= gitResolver(root));
  const promptStart = db.prepare("SELECT id, started_at AS started FROM nodes WHERE id = ? AND kind = 'prompt'");
  const getCheckpoint = db.prepare('SELECT * FROM index_checkpoints WHERE source = ?');
  const putCheckpoint = db.prepare(`INSERT INTO index_checkpoints (source, client, path, adapter, byte_offset, size, mtime_ms, head_sha256, updated_at, state)
    VALUES (?, 'claude-code', ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (source) DO UPDATE SET adapter = excluded.adapter, byte_offset = excluded.byte_offset, size = excluded.size,
      mtime_ms = excluded.mtime_ms, head_sha256 = excluded.head_sha256, updated_at = excluded.updated_at, state = excluded.state`);
  const exists = db.prepare('SELECT kind, parent_id FROM nodes WHERE id = ?');
  const promptAt = db.prepare(`SELECT id FROM nodes WHERE kind = 'prompt' AND parent_id = ? AND started_at <= ? ORDER BY started_at DESC LIMIT 1`);
  const firstPrompt = db.prepare(`SELECT id FROM nodes WHERE kind = 'prompt' AND parent_id = ? ORDER BY started_at LIMIT 1`);
  const promptAbove = (id) => { for (let at = id, hops = 0; at && hops < 64; hops++) { const row = exists.get(at); if (!row) return null; if (row.kind === 'prompt') return at; at = row.parent_id; } return null; };
  const stats = { sources: 0, rows: 0, requests: 0, skipped: 0 };
  const sources = [{ file: transcript, stream: session, spawn: null, final }, ...subagentFiles(transcript).map((sub) => ({ ...sub, stream: `${session}/${sub.agent}`,
    final: final && sub.finished }))];
  transaction(db, () => {
    // A checkpoint that cannot be resumed (the file was rewritten, or another adapter version wrote it) restarts the
    // whole session from scratch.
    const stale = sources.some((source) => {
      const checkpoint = getCheckpoint.get(source.file);
      return checkpoint && (!checkpoint.state || checkpoint.adapter !== adapterVersion || checkpoint.head_sha256 !== headHash(source.file)
        || checkpoint.byte_offset > fs.statSync(source.file).size);
    });
    if (stale || reset) resetSession(db, session, sources.map((source) => source.file));
    const indexer = createIndexer(db, { now });
    for (const source of sources) {
      const checkpoint = getCheckpoint.get(source.file);
      const stat = fs.statSync(source.file);
      if (checkpoint && checkpoint.size === stat.size && checkpoint.byte_offset === stat.size) { stats.skipped++; continue; }
      const head = headHash(source.file);
      const resume = checkpoint && checkpoint.head_sha256 === head && checkpoint.byte_offset <= stat.size && checkpoint.state;
      const saved = resume ? JSON.parse(checkpoint.state) : null;
      const { rows, end, size } = readNew(source.file, resume ? checkpoint.byte_offset : 0);
      let spawn = null;
      if (source !== sources[0]) {
        // A subagent belongs to the prompt whose tool call spawned it, else the prompt running when it started.
        spawn = saved?.spawn ?? null;
        if (!spawn) {
          const tool = source.toolUseId && exists.get(ids.tool(source.toolUseId)) ? ids.tool(source.toolUseId) : null;
          const started = rows.find((r) => typeof r.timestamp === 'string')?.timestamp ?? null;
          const prompt = (tool && promptAbove(tool)) || (started && promptAt.get(ids.workflow, new Date(started).toISOString())?.id)
            || firstPrompt.get(ids.workflow)?.id || null;
          if (!prompt) continue;
          const agent = ids.subagent(source.agent);
          spawn = { prompt, agent, origin: tool ?? `${prompt}/main`, parent: tool ?? `${prompt}/main` };
        }
        const first = rows.find((r) => typeof r.timestamp === 'string' && Number.isFinite(Date.parse(r.timestamp)))?.timestamp;
        indexer.nodes([{ id: spawn.agent, parent: spawn.parent, kind: 'agent', client: 'claude-code', provider: 'anthropic',
          started: first ? new Date(first).toISOString() : null, tags: { agentType: source.type ?? 'unknown' } }]);
      }
      const stream = claudeStream({ ids, spawn, rules, isTelemetryTool, isTelemetryWork, instructionTokens: 0,
        owned: (message) => !!exists.get(ids.request(message)), state: saved?.adapter ?? null });
      stream.feed(rows);
      const { nodes, requests, ends } = stream.drain({ final: source.final });
      indexer.nodes(nodes);
      // The main stream's instruction share comes from the snapshot of each request's prompt; subagents carry none.
      if (!spawn) {
        const prompts = [...new Set([...nodes.filter((n) => n.kind === 'prompt').map((n) => n.id), ...requests.map((r) => r.prompt)])].map((id) => nodes.find((n) => n.id === id) ?? promptStart.get(id) ?? { id, started: null });
        const tokens = instructionSnapshots(db, { prompts, client: 'claude-code', rules, root, history, now, resolver });
        for (const request of requests) request.instructionTokens = tokens.get(request.prompt) ?? 0;
      }
      const engine = saved?.engine ?? newStream(source.stream);
      for (const request of requests) indexer.request(engine, request, options);
      indexer.ends(ends);
      putCheckpoint.run(source.file, source.file, adapterVersion, end, size, Math.round(stat.mtimeMs), head, now(),
        JSON.stringify({ adapter: stream.state(), engine, spawn }));
      stats.sources++; stats.rows += rows.length; stats.requests += requests.length;
    }
    indexer.flush();
  });
  return stats;
}
