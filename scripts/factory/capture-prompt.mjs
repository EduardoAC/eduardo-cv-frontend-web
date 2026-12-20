import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { externalPath } from '../factory-telemetry.mjs';
import { reconcileResponses } from './usage.mjs';
import { codexRolloutLinks } from './codex-rollout-links.mjs';
import { agentTraceEvidence, appendAgentTrace, codexAttempt } from './codex-agent-trace.mjs';
import { toolItems } from './codex-tool-evidence.mjs';
import { atomicWrite, canonicalFiles, markInterruption, privateDirectory, privateFile, storeSnapshot } from './execution-store.mjs';

const schemaFile = new URL('../../schemas/factory-execution-v1.0.0.schema.json', import.meta.url);
const id = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const label = (value) => typeof value === 'string' && /^[\w.:-]{1,180}$/.test(value) ? value : null;
const iso = (value) => Number.isFinite(value) && Math.abs(value) <= 8.64e15 ? new Date(value).toISOString() : null;
const elapsed = (start, end) => start && end && end >= start ? Date.parse(end) - Date.parse(start) : null;
const fileData = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const uuid = (value) => typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value);
const terminal = new Map([['task_complete', 'completed'], ['turn_aborted', 'interrupted']]);
const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;

export function rolloutRows(text) {
  // A live rollout may end in a partially flushed JSON line. Reject corruption inside it.
  return text.slice(0, text.lastIndexOf('\n') + 1).split('\n').filter(Boolean).map(JSON.parse);
}

export function snapshot(rows, session, turn, signal, hookTime = null, ownerSession = session) {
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

  const startLink = start?.payload.turn_attribution;
  const rootTurn = startLink?.root_turn_id ?? start?.payload.root_turn_id ?? turn;
  const records = [];
  let ownershipGap = false;
  for (const { type, payload, timestamp } of rows) {
    if (type !== 'token_usage_record' || payload.turn_id !== turn || payload.thread_id !== session) continue;
    const link = payload.turn_attribution;
    if ((payload.root_turn_id !== undefined && (payload.root_turn_id !== rootTurn || payload.session_id !== ownerSession))
      || (payload.parent_turn_id !== undefined && payload.parent_turn_id !== (startLink?.parent_turn_id ?? null))
      || (link && (link.root_turn_id !== rootTurn || link.turn_id !== turn
        || link.parent_turn_id !== (startLink?.parent_turn_id ?? null)))) {
      ownershipGap = true;
      continue;
    }
    records.push({ ...payload, timestamp });
  }
  const reconciled = reconcileResponses(records, [{ key: session, label: 'root' }]).streams[0];
  if (ownershipGap) reconciled.gaps.push('Conflicting native request root or owner session.');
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
      || !['spawnAgent', 'spawn_agent', 'sendInput', 'send_input', 'resumeAgent', 'resume_agent'].includes(item.tool)) return [];
    const receivers = item.receiverThreadIds ?? item.receiver_thread_ids;
    const sender = item.senderThreadId ?? item.sender_thread_id;
    return sender === session && Array.isArray(receivers) ? receivers.filter(uuid) : [];
  }));
}

function linksDirectory(store, session, turn) {
  return path.join(store, 'links', id(session, turn));
}

// The link records the parent prompt, the child agent (both opaque digests) and the model the hook
// reports, so a link is never an empty marker. Existing links are immutable and stay readable.
export function recordChildLink(store, session, turn, child, model = null) {
  if (!uuid(session) || !label(turn) || !uuid(child) || child === session) throw Error('Invalid child receipt.');
  const links = path.join(store, 'links');
  const directory = linksDirectory(store, session, turn);
  for (const part of [store, links, directory]) privateDirectory(part);
  const agent = id('child-thread', child);
  const record = path.join(directory, agent + '.json');
  try {
    atomicWrite(record, { source: 'SubagentStop', provider: 'codex', parentPrompt: id(session, turn), agent,
      model: label(model) }, false);
  }
  catch (error) {
    if (error.code !== 'EEXIST' || privateFile(record).source !== 'SubagentStop') throw error;
  }
}

export function childLinkDigests(store, session, turn) {
  const directory = linksDirectory(store, session, turn);
  if (!fs.existsSync(directory)) return new Set();
  privateDirectory(path.join(store, 'links'));
  privateDirectory(directory);
  return new Set(fs.readdirSync(directory).filter((name) => /^[a-f0-9]{64}\.json$/.test(name)
    && privateFile(path.join(directory, name)).source === 'SubagentStop').map((name) => name.slice(0, -5)));
}

export function attributedTurn(payload, root, parent) {
  const link = payload?.turn_attribution;
  return label(payload?.turn_id) && link?.root_turn_id === root && link.parent_turn_id === parent
    && (link.turn_id === undefined || link.turn_id === payload.turn_id)
    && (payload.root_turn_id === undefined || payload.root_turn_id === root);
}

export function captureTree(rows, session, turn, signal, readChild, hookTime = null, linkedChildren = () => [], observe = () => {}) {
  const root = snapshot(rows, session, turn, signal, hookTime);
  if (!root) return null;
  observe(root.id, rows, session, turn);
  if (!readChild) return root;
  const owners = new Map(root.requests.map((request) => [request.id, root]));
  function quarantine(node, request) {
    node.own_usage = null;
    node.coverage.responses = 'partial';
    const requests = new Set(node.coverage.ambiguous_requests ?? []);
    requests.add(request);
    node.coverage.ambiguous_requests = [...requests].sort();
    const reason = 'Overlapping native response identities remain unallocated.';
    if (!node.coverage.gaps.includes(reason)) node.coverage.gaps.push(reason);
  }
  function visit(parent, streamRows, stream, streamTurn, ancestors) {
    const linked = new Set([...delegationIds(streamRows, stream, streamTurn), ...linkedChildren(stream, streamTurn, turn)]);
    for (const child of [...linked].sort()) {
      if (ancestors.has(child)) throw Error('Cyclic rollouts.');
      const spawn_ref = id(root.id, parent.id, child);
      const childRows = readChild(child, stream) ?? [];
      const turns = new Set(childRows.filter(({ type, payload }) => type === 'event_msg'
        && payload?.type === 'task_started' && attributedTurn(payload, turn, streamTurn)).map(({ payload }) => payload.turn_id));
      if (!turns.size) {
        root.delegates.push({ id: spawn_ref, spawn_ref, parent_id: parent.id, type: 'delegate',
          source: 'codex_rollout', coverage: { responses: 'unavailable' }, own_usage: null,
          inclusive_usage: null, requests: [], tools: [] });
      }
      for (const childTurn of turns) {
        const node = snapshot(childRows, child, childTurn, null, null, session);
        if (!node) continue;
        const childNode = { ...node, spawn_ref, parent_id: parent.id, type: 'delegate' };
        delete childNode.delegates;
        delete childNode.schema_version;
        childNode.requests = childNode.requests.filter(({ id }) => {
          const owner = owners.get(id);
          if (!owner) {
            owners.set(id, childNode);
            return true;
          }
          // Keep one historical identity in the v1 registry, but neither scope may claim it.
          quarantine(owner, id);
          quarantine(childNode, id);
          return false;
        });
        observe(node.id, childRows, child, childTurn);
        root.delegates.push(childNode);
        visit(childNode, childRows, child, childTurn, new Set([...ancestors, child]));
      }
    }
  }
  visit(root, rows, session, turn, new Set([session]));
  if (root.delegates.length) root.coverage.delegates = 'observed_links_only';
  return root;
}

const captureEvents = new Set(['Stop', 'UserPromptSubmit', 'Interrupt', 'SubagentStop']);

export function collect(event, rows, store, readChild, receivedAt = null, linkedChildren, hasNewAttempt = () => false, onSaved = () => {}) {
  const { hook_event_name: name, session_id: session, turn_id: turn } = event;
  if (!label(session) || !label(turn) || !captureEvents.has(name)) {
    throw Error('Unsupported hook identity or event.');
  }
  if (name === 'SubagentStop') {
    // A nested parent is itself a delegate. Only its link belongs here, never another owner prompt.
    recordChildLink(store, session, turn, event.agent_id, event.model ?? null);
    return null;
  }
  if (name === 'Interrupt') return markInterruption(store, id(session, turn));
  function save(candidate, signal, startTime, existingOnly) {
    const observed = new Map();
    const value = captureTree(rows, session, candidate, signal, signal === 'UserPromptSubmit' ? undefined : readChild,
      startTime, linkedChildren, (id, records, stream, attempt) => observed.set(id, codexAttempt(records, stream, attempt)));
    if (!value) return null;
    privateDirectory(store);
    const schema = path.join(store, 'schema.json');
    try { atomicWrite(schema, fileData(schemaFile), false); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
    if (JSON.stringify(privateFile(schema)) !== JSON.stringify(fileData(schemaFile))) {
      throw Error('Installed execution schema differs. Explicit migration required.');
    }
    const file = storeSnapshot(store, value, { existingOnly });
    if (file) {
      const evidence = agentTraceEvidence(value, observed);
      appendAgentTrace(store, evidence);
      onSaved(file, signal, evidence);
    }
    return file;
  }
  // Only recover prompts already tracked in this store. This is not a history importer.
  if (name === 'UserPromptSubmit') {
    const terminalTurns = rows.filter((row) => row.type === 'event_msg' && terminal.has(row.payload?.type)
      && row.payload.turn_id !== turn).map((row) => row.payload.turn_id);
    const previous = terminalTurns.at(-1);
    const tracked = new Map([...canonicalFiles(path.join(store, 'prompts'))].map((file) =>
      [path.basename(path.dirname(file)).slice(-64), file]));
    const prior = new Set(terminalTurns.filter((candidate) => {
      const key = id(session, candidate);
      if (!tracked.has(key)) return false;
      const saved = privateFile(tracked.get(key));
      if (!saved.finished_at || saved.delegates.some((delegate) => !delegate.finished_at)) return true;
      if (!fs.existsSync(path.join(store, 'agent-traces', key))) return false;
      return candidate === previous || hasNewAttempt(session, candidate, saved);
    }));
    for (const candidate of prior) save(candidate, null, null, true);
  }
  return save(turn, name, receivedAt, false);
}

export function nativeAgentLinks(sessions, workspace, metadata, store) {
  const links = codexRolloutLinks(sessions, workspace, metadata, rolloutRows);
  const linkedChildren = (stream, streamTurn, rootTurn) => {
    const digests = childLinkDigests(store, stream, streamTurn);
    return links.children(stream).filter((child) => digests.has(id('child-thread', child))
      || links.read(child, stream)?.some(({ type, payload }) => type === 'event_msg'
        && payload?.type === 'task_started' && attributedTurn(payload, rootTurn, streamTurn)));
  };
  function hasNewAttempt(session, rootTurn, recorded) {
    const saved = new Map(recorded.delegates.map((node) => [node.id, node]));
    const visited = new Set([session]);
    function examine(stream, parentTurn) {
      for (const child of linkedChildren(stream, parentTurn, rootTurn)) {
        if (visited.has(child)) continue;
        const rows = links.read(child, stream) ?? [];
        const visits = rows.filter(({ type, payload }) => type === 'event_msg'
          && payload?.type === 'task_started' && attributedTurn(payload, rootTurn, parentTurn));
        visited.add(child);
        for (const { payload } of visits) {
          const attempt = saved.get(id(child, payload.turn_id));
          if (!attempt || !attempt.finished_at) return true;
          const cutoff = attempt.coverage.cutoff;
          const hasLaterRequest = rows.some((row) => row.type === 'token_usage_record'
            && row.payload?.turn_id === payload.turn_id && row.payload.thread_id === child
            && (row.payload.root_turn_id === undefined
              || row.payload.root_turn_id === rootTurn && row.payload.session_id === session)
            && iso(Date.parse(row.timestamp)) && (!cutoff || row.timestamp > cutoff));
          if (hasLaterRequest || examine(child, payload.turn_id)) return true;
        }
        visited.delete(child);
      }
      return false;
    }
    return examine(session, rootTurn);
  }
  return { read: links.read, children: linkedChildren, hasNewAttempt };
}

async function main(event) {
  if (!captureEvents.has(event.hook_event_name)) return;
  const home = os.homedir();
  if (!uuid(event.session_id) || !label(event.turn_id)) return;
  const actualWorktree = fs.realpathSync(event.cwd);
  const project = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
  if (actualWorktree !== project) return;
  const store = externalPath(process.env.FACTORY_TELEMETRY_ROOT ?? path.join(home, '.software-factory', 'telemetry'));
  if (event.hook_event_name === 'SubagentStop') return collect(event, [], store);
  const receivedAt = new Date().toISOString();
  // Persist the signal within the short Interrupt budget. A later submit reconciles the native terminal record.
  if (event.hook_event_name === 'Interrupt') return collect(event, [], store);
  const submit = event.hook_event_name === 'UserPromptSubmit';
  const { captureManifest, indexCapture } = await import('./factory-manifest.mjs');
  let indexed = null;
  const index = (file, signal, evidence) => {
    indexed = indexCapture(store, file, event.session_id,
      signal === 'UserPromptSubmit' ? captureManifest(project) : null, evidence,
      signal === 'UserPromptSubmit' ? event.prompt : undefined);
  };
  const recordReceipt = () => {
    if (submit) collect(event, [], store, undefined, receivedAt, undefined, undefined, index);
  };
  if (!event.transcript_path) return recordReceipt();
  let sessions;
  let file;
  try {
    sessions = fs.realpathSync(path.join(process.env.CODEX_HOME ?? path.join(home, '.codex'), 'sessions'));
    file = fs.realpathSync(event.transcript_path);
  } catch (error) {
    if (error.code === 'ENOENT') return recordReceipt();
    throw error;
  }
  const relative = path.relative(sessions, file);
  if (!relative || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)
    || !path.basename(file).endsWith('-' + event.session_id + '.jsonl')) throw Error('Invalid transcript scope.');
  const rows = rolloutRows(fs.readFileSync(file, 'utf8'));
  const metadata = rows.find((row) => row.type === 'session_meta');
  if (!metadata && submit) return recordReceipt();
  if (metadata?.payload?.id !== event.session_id) throw Error('Transcript identity unavailable.');
  if (typeof metadata.payload.cwd !== 'string' || fs.realpathSync(metadata.payload.cwd) !== project) {
    throw Error('Transcript workspace differs from the collector checkout.');
  }
  if (metadata.payload.parent_thread_id || metadata.payload.source?.subagent) return;
  const links = nativeAgentLinks(sessions, project, metadata.payload, store);
  collect(event, rows, store, links.read, receivedAt, links.children, links.hasNewAttempt, index);
  if (event.hook_event_name === 'Stop' && indexed) await writeCodexSummary(store, indexed, project);
}

// Zero-token closeout for Codex: the ledger totals plus the instruction share of telemetry self-cost, written
// to a private file. Tool arguments are encrypted, so tool-level self-cost is unavailable. Never fails the capture.
async function writeCodexSummary(store, prompt, project) {
  try {
    const { writeStopSummary } = await import('./prompt-summary.mjs');
    const { instructionSelfCost, instructionShare, loadTelemetryRules, persistSelfCost } = await import('./self-cost.mjs');
    const rules = loadTelemetryRules(project);
    const instructionTokens = instructionShare(rules, 'codex', project).tokens;
    let cost = null;
    const summary = writeStopSummary(store, prompt, {
      selfCost: (document) => (cost = instructionSelfCost({ requests: document.requests, instructionTokens })) });
    // The gate reads self-cost from telemetry.sqlite.
    if (summary && cost) persistSelfCost(store, { id: summary.id, client: 'codex', provider: 'openai', started: summary.started, cost, rules });
  } catch {
    countCaptureFailure('summary-failed', store);
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const event = JSON.parse(fs.readFileSync(0, 'utf8'));
    await main(event);
    if (['Stop', 'SubagentStop'].includes(event.hook_event_name)) process.stdout.write('{}\n');
  }
  catch {
    // Never block the agent. The private failure counter lets the health check refuse a silent loss.
    process.stderr.write('Factory capture unavailable. Check the hook, rollout and private store.\n');
    countCaptureFailure('capture-failed');
  }
}

export function countCaptureFailure(reason, store = process.env.FACTORY_TELEMETRY_ROOT
  ?? path.join(os.homedir(), '.software-factory', 'telemetry'), client = 'codex') {
  try {
    fs.mkdirSync(store, { recursive: true, mode: 0o700 });
    fs.appendFileSync(path.join(store, 'capture-errors.log'), new Date().toISOString().slice(0, 19) + 'Z '
      + reason + ' ' + client + '\n', { mode: 0o600 });
  } catch { /* The health check also compares native turns with captured records. */ }
}
