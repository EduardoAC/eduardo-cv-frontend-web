import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { externalPath } from '../factory-telemetry.mjs';
import { reconcileResponses } from './usage.mjs';
import { atomicWrite, canonicalFiles, privateDirectory, privateFile, storeSnapshot } from './execution-store.mjs';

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

export function snapshot(rows, session, turn, signal, hookTime = null) {
  const matches = (row) => row.payload?.turn_id === turn;
  const start = rows.find((row) => matches(row) && row.type === 'event_msg' && row.payload.type === 'task_started');
  const nativeStart = iso(Date.parse(start?.timestamp));
  const started_at = nativeStart ?? hookTime;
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
  const unique = new Map();
  for (const record of records) {
    if (record.response_id && record.session_id && !unique.has(record.response_id)) unique.set(record.response_id, record);
  }
  const requests = [...unique.values()].map((record) => {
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
    ...(!nativeStart ? { start_source: 'hook_receipt' } : {}),
    ...(signal === 'Interrupt' ? { interruption_observed: true } : {}),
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

export function captureTree(rows, session, turn, signal, readChild, hookTime = null) {
  const root = snapshot(rows, session, turn, signal, hookTime);
  if (!root || !readChild) return root;
  const responses = new Set(root.requests.map((request) => request.id));
  function visit(parent, streamRows, stream, streamTurn, ancestors) {
    for (const child of delegationIds(streamRows, stream, streamTurn)) {
      if (ancestors.has(child)) throw Error('Cyclic rollouts.');
      const spawn_ref = id(root.id, parent.id, child);
      const childRows = readChild(child) ?? [];
      const turns = new Set(childRows.filter(({ type, payload }) => type === 'event_msg'
        && payload?.type === 'task_started' && payload.turn_attribution?.root_turn_id === turn
        && payload.turn_attribution?.parent_turn_id === streamTurn).map(({ payload }) => payload.turn_id));
      if (!turns.size) {
        root.delegates.push({ id: spawn_ref, spawn_ref, parent_id: parent.id, type: 'delegate',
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
        const childNode = { ...execution, spawn_ref, parent_id: parent.id, type: 'delegate' };
        root.delegates.push(childNode);
        visit(childNode, childRows, child, childTurn, new Set([...ancestors, child]));
      }
    }
  }
  visit(root, rows, session, turn, new Set([session]));
  if (root.delegates.length) root.coverage.delegates = 'observed_links_only';
  return root;
}

export function collect(event, rows, store, readChild, receivedAt = null) {
  const { hook_event_name: name, session_id: session, turn_id: turn } = event;
  if (!label(session) || !label(turn) || !['Stop', 'UserPromptSubmit', 'Interrupt'].includes(name)) {
    throw Error('Unsupported hook identity or event.');
  }
  const value = captureTree(rows, session, turn, name, readChild, receivedAt);
  // Only recover prompts already tracked in this store. This is not a history importer.
  if (name === 'UserPromptSubmit') {
    const pending = new Set([...canonicalFiles(path.join(store, 'prompts'))]
      .filter((file) => !privateFile(file).finished_at)
      .map((file) => path.basename(path.dirname(file)).slice(-64)));
    const prior = new Set(rows.filter((row) => row.type === 'event_msg' && terminal.has(row.payload?.type))
      .map((row) => row.payload.turn_id).filter((candidate) => candidate !== turn && pending.has(id(session, candidate))));
    for (const candidate of prior) {
      const recovered = captureTree(rows, session, candidate, null, readChild);
      if (recovered) storeSnapshot(store, recovered, { existingOnly: true });
    }
  }
  if (!value) return null;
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
  if (!uuid(event.session_id) || !label(event.turn_id)) return;
  const actualWorktree = fs.realpathSync(event.cwd);
  const project = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
  if (actualWorktree !== project) return;
  const store = externalPath(process.env.FACTORY_TELEMETRY_ROOT ?? path.join(home, '.software-factory', 'telemetry'));
  const receivedAt = new Date().toISOString();
  const submit = event.hook_event_name === 'UserPromptSubmit';
  const recordReceipt = () => {
    if (submit) collect(event, [], store, undefined, receivedAt);
  };
  if (!event.transcript_path) return recordReceipt();
  let sessions;
  let file;
  try {
    sessions = fs.realpathSync(path.join(process.env.CODEX_HOME ?? path.join(home, '.codex'), 'sessions'));
    file = fs.realpathSync(event.transcript_path);
  } catch (error) {
    if (submit && error.code === 'ENOENT') return recordReceipt();
    throw error;
  }
  const relative = path.relative(sessions, file);
  if (!relative || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)
    || !path.basename(file).endsWith('-' + event.session_id + '.jsonl')) throw Error('Invalid transcript scope.');
  const rows = rolloutRows(fs.readFileSync(file, 'utf8'));
  const metadata = rows.find((row) => row.type === 'session_meta');
  if (!metadata && submit) return recordReceipt();
  if (metadata?.payload?.id !== event.session_id) throw Error('Transcript identity unavailable.');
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
  collect(event, rows, store, readChild, receivedAt);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try { main(); }
  catch { process.stderr.write('Factory capture unavailable. Check the hook, rollout and private store.\n'); process.exitCode = 1; }
}
