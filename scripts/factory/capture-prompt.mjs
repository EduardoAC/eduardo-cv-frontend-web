import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { externalPath } from '../factory-telemetry.mjs';
import { reconcileResponses } from './usage.mjs';

const schemaFile = new URL('../../schemas/factory-execution-v1.0.0.schema.json', import.meta.url);
const id = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const label = (value) => typeof value === 'string' && /^[\w.:-]{1,180}$/.test(value) ? value : null;
const iso = (value) => Number.isFinite(value) && Math.abs(value) <= 8.64e15 ? new Date(value).toISOString() : null;
const elapsed = (start, end) => start && end && end >= start ? Date.parse(end) - Date.parse(start) : null;
const fileData = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const uuid = (value) => typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value);
const terminal = new Map([['task_complete', 'completed'], ['turn_aborted', 'interrupted']]);
const toolItems = new Map([
  ['CommandExecution', 'shell'], ['McpToolCall', 'mcp'], ['DynamicToolCall', 'dynamic'],
  ['FileChange', 'edit'], ['WebSearch', 'search'], ['CollabAgentToolCall', 'delegation'],
]);
const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;

export function rolloutRows(text) {
  // A live rollout may end in a partially flushed JSON line. Reject corruption inside it.
  return text.slice(0, text.lastIndexOf('\n') + 1).split('\n').filter(Boolean).map(JSON.parse);
}

export function snapshot(rows, session, turn, signal) {
  const matches = (row) => row.payload?.turn_id === turn;
  const start = rows.find((row) => matches(row) && row.type === 'event_msg' && row.payload.type === 'task_started');
  const started_at = iso(Date.parse(start?.timestamp));
  if (!started_at) return null;
  const root = id(session, turn);
  const context = rows.find((row) => matches(row) && row.type === 'turn_context')?.payload;
  const end = rows.findLast((row) => matches(row) && row.type === 'event_msg' && terminal.has(row.payload.type));
  const finished_at = iso(Date.parse(end?.timestamp));
  const outcome = terminal.get(end?.payload.type) ?? (signal === 'Stop' ? 'stop_observed' : 'open');

  const records = rows.filter((row) => matches(row) && row.type === 'token_usage_record'
      && row.payload.thread_id === session)
    .map((row) => ({ ...row.payload, timestamp: row.timestamp }));
  const reconciled = reconcileResponses(records, [{ key: session, label: 'root' }]).streams[0];
  const requests = [...new Map(records.filter((item) => item.response_id && item.session_id)
    .map((item) => [item.response_id, item])).values()].map((record) => {
    const { usage = {} } = record;
    const { input_tokens, cached_input_tokens, cache_write_input_tokens, output_tokens,
      reasoning_output_tokens, total_tokens } = usage;
    if ([input_tokens, output_tokens, total_tokens].every((value) => count(value) !== null)
      && input_tokens + output_tokens !== total_tokens) throw Error('Invalid provider total.');
    return {
      id: id('response', record.response_id), parent_id: root, type: 'model_request',
      observed_at: iso(Date.parse(record.timestamp)),
      served_model: null, effort: null, tier: null, price_ref: null, api_estimate: null,
      equivalent_credits: null, actual_charge: null,
      usage: {
        input_tokens: count(input_tokens), cached_input_tokens: count(cached_input_tokens),
        cache_write_input_tokens: count(cache_write_input_tokens), output_tokens: count(output_tokens),
        reasoning_output_tokens: count(reasoning_output_tokens), total_tokens: count(total_tokens),
        uncached_input_tokens: count(input_tokens) !== null && count(cached_input_tokens) !== null
          ? input_tokens - cached_input_tokens : null,
      },
    };
  });
  const tools = new Map();
  for (const row of rows) {
    const { payload } = row;
    if (!matches(row) || payload.thread_id !== session || row.type !== 'event_msg') continue;
    const { item } = payload;
    const category = toolItems.get(item?.type);
    if (!category || !item.id || !['item_started', 'item_completed'].includes(payload.type)) continue;
    const toolId = id(root, 'tool', item.id);
    const startTime = iso(payload.started_at_ms) ?? tools.get(toolId)?.started_at ?? null;
    const endTime = iso(payload.completed_at_ms);
    tools.set(toolId, {
      id: toolId, parent_id: root, type: 'tool', category,
      name: category === 'mcp' ? label(item.tool) : item.type,
      started_at: startTime, finished_at: endTime, elapsed_ms: elapsed(startTime, endTime),
      outcome: ['completed', 'failed', 'declined', 'inProgress'].includes(item.status) ? item.status : null,
      request_refs: [], retry_of: null, actual_charge: null,
    });
  }
  return {
    schema_version: '1.0.0', id: root, type: 'owner_prompt', project: 'eduardo-cv-frontend-web',
    parent_id: null, source: 'codex_rollout', started_at, finished_at,
    elapsed_ms: elapsed(started_at, finished_at), outcome,
    configured_model: label(context?.model), configured_effort: label(context?.effort),
    acceptance: null, inclusive_usage: null, own_usage: requests.length ? reconciled.usage : null,
    coverage: { responses: reconciled.gaps.length ? 'partial' : 'reconciled',
      cutoff: reconciled.cutoff, gaps: reconciled.gaps, delegates: 'unavailable', skills: 'unavailable',
      tools: 'native_items_only', billing: 'unavailable' },
    delegates: [], requests, tools: [...tools.values()],
  };
}

function delegationIds(rows, session, turn) {
  return new Set(rows.flatMap(({ type, payload }) => {
    const item = payload?.item;
    if (type !== 'event_msg' || payload.type !== 'item_completed' || payload.thread_id !== session
      || payload.turn_id !== turn || item?.type !== 'CollabAgentToolCall'
      || !['spawnAgent', 'spawn_agent'].includes(item.tool)) return [];
    const receivers = item.receiverThreadIds ?? item.receiver_thread_ids;
    const sender = item.senderThreadId ?? item.sender_thread_id;
    return sender === session && Array.isArray(receivers) ? receivers.filter(uuid) : [];
  }));
}

export function captureTree(rows, session, turn, signal, readChild) {
  const root = snapshot(rows, session, turn, signal);
  if (!root || !readChild) return root;
  const responses = new Set(root.requests.map((request) => request.id));
  function visit(parent, streamRows, stream, streamTurn, ancestors) {
    for (const child of delegationIds(streamRows, stream, streamTurn)) {
      if (ancestors.has(child)) throw Error('Cyclic rollouts.');
      const childRows = readChild(child) ?? [];
      const turns = new Set(childRows.filter(({ type, payload }) => type === 'event_msg'
        && payload?.type === 'task_started' && payload.turn_attribution?.root_turn_id === turn
        && payload.turn_attribution?.parent_turn_id === streamTurn).map(({ payload }) => payload.turn_id));
      if (!turns.size) {
        root.delegates.push({ id: id(root.id, parent.id, child), parent_id: parent.id, type: 'delegate',
          source: 'codex_rollout', coverage: { responses: 'unavailable' }, own_usage: null,
          inclusive_usage: null, requests: [], tools: [] });
      }
      for (const childTurn of turns) {
        const node = snapshot(childRows, child, childTurn);
        if (!node) continue;
        for (const request of node.requests) {
          if (responses.has(request.id)) throw Error('Overlapping response identity across rollouts.');
          responses.add(request.id);
        }
        const { delegates, schema_version, ...execution } = node;
        const childNode = { ...execution, parent_id: parent.id, type: 'delegate' };
        root.delegates.push(childNode);
        visit(childNode, childRows, child, childTurn, new Set([...ancestors, child]));
      }
    }
  }
  visit(root, rows, session, turn, new Set([session]));
  if (root.delegates.length) root.coverage.delegates = 'observed_links_only';
  return root;
}

function privateDirectory(directory) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const stat = fs.lstatSync(directory);
  if (!stat.isDirectory() || stat.uid !== process.getuid() || stat.mode & 0o077) {
    throw Error('Telemetry directory must be owned by the current user and mode 0700.');
  }
}

function atomicWrite(file, value, replace) {
  const temporary = path.join(path.dirname(file), '.write-' + randomUUID());
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
  try {
    if (replace) fs.renameSync(temporary, file);
    else fs.linkSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

function privateFile(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.uid !== process.getuid() || stat.mode & 0o077) {
    throw Error('Telemetry file must be private and regular.');
  }
  return fileData(file);
}

function snapshotFile(store, startedAt, executionId) {
  const [year, month, day] = startedAt.slice(0, 10).split('-');
  return path.join(store, 'prompts', year, month, day, startedAt + '-' + executionId, 'execution.json');
}

export function storeSnapshot(store, value) {
  const file = snapshotFile(store, value.started_at, value.id);
  const directory = path.dirname(file);
  const [year, month, day] = value.started_at.slice(0, 10).split('-');
  privateDirectory(store);
  let current = store;
  for (const part of ['prompts', year, month, day, path.basename(directory)]) {
    current = path.join(current, part);
    privateDirectory(current);
  }

  // Synchronous hooks serialize events within one session. Independent turns use different files.
  const previous = fs.existsSync(file) ? privateFile(file) : null;
  if (previous) {
    const byId = new Map(value.requests.map((request) => [request.id, request]));
    if (previous.id !== value.id || previous.started_at !== value.started_at ||
      previous.requests.some((request) => JSON.stringify(byId.get(request.id)) !== JSON.stringify(request))) {
      throw Error('Conflicting prompt snapshot.');
    }
    if (JSON.stringify(previous) === JSON.stringify(value)) return file;
    if (previous.finished_at || (value.outcome === 'open' && previous.outcome !== 'open')) return file;
  }
  atomicWrite(file, value, !!previous);
  return file;
}

export function collect(event, rows, store, readChild) {
  const { hook_event_name: name, session_id: session, turn_id: turn } = event;
  if (!label(session) || !label(turn) || !['Stop', 'UserPromptSubmit', 'Interrupt'].includes(name)) {
    throw Error('Unsupported hook identity or event.');
  }
  const value = captureTree(rows, session, turn, name, readChild);
  // Only recover prompts already tracked in this store. This is not a history importer.
  if (name === 'UserPromptSubmit') {
    const prior = new Set(rows.filter((row) => row.type === 'event_msg' && terminal.has(row.payload?.type))
      .map((row) => row.payload.turn_id));
    prior.delete(turn);
    for (const row of rows) {
      const candidate = row.payload?.turn_id;
      if (row.type !== 'event_msg' || row.payload?.type !== 'task_started' || !prior.delete(candidate)) continue;
      const startedAt = iso(Date.parse(row.timestamp));
      if (!startedAt) continue;
      const file = snapshotFile(store, startedAt, id(session, candidate));
      if (!fs.existsSync(file) || privateFile(file).finished_at) continue;
      const recovered = captureTree(rows, session, candidate, null, readChild);
      if (recovered) storeSnapshot(store, recovered);
    }
  }
  if (!value) return null; // Submit may fire before task_started is flushed. Stop can still start capture.
  privateDirectory(store);
  const schema = path.join(store, 'schema.json');
  try { atomicWrite(schema, fileData(schemaFile), false); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  if (JSON.stringify(privateFile(schema)) !== JSON.stringify(fileData(schemaFile))) {
    throw Error('Installed execution schema differs. Explicit migration required.');
  }
  return storeSnapshot(store, value);
}

function main() {
  const event = JSON.parse(fs.readFileSync(0, 'utf8'));
  const home = os.homedir();
  if (!event.transcript_path || !uuid(event.session_id)) return;
  const sessions = fs.realpathSync(path.join(process.env.CODEX_HOME ?? path.join(home, '.codex'), 'sessions'));
  const file = fs.realpathSync(event.transcript_path);
  const relative = path.relative(sessions, file);
  if (!relative || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)
    || !path.basename(file).endsWith('-' + event.session_id + '.jsonl')) throw Error('Invalid transcript scope.');
  const actualWorktree = fs.realpathSync(event.cwd);
  const project = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
  if (actualWorktree !== project) return;
  const rows = rolloutRows(fs.readFileSync(file, 'utf8'));
  if (rows.find((row) => row.type === 'session_meta')?.payload?.id !== event.session_id) {
    throw Error('Transcript identity unavailable.');
  }
  let files;
  const readChild = (child) => {
    files ??= fs.readdirSync(sessions, { recursive: true });
    const matches = files.filter((name) => name.endsWith('-' + child + '.jsonl'));
    if (matches.length !== 1) return null;
    const candidate = path.join(sessions, matches[0]);
    const stat = fs.lstatSync(candidate);
    if (!stat.isFile() || fs.realpathSync(candidate) !== candidate) return null;
    const children = rolloutRows(fs.readFileSync(candidate, 'utf8'));
    return children.find((row) => row.type === 'session_meta')?.payload?.id === child ? children : null;
  };
  collect(event, rows, externalPath(process.env.FACTORY_TELEMETRY_ROOT ??
    path.join(home, '.software-factory', 'telemetry')), readChild);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try { main(); }
  catch { process.stderr.write('Factory capture unavailable. Check the hook, rollout and private store.\n'); process.exitCode = 1; }
}
