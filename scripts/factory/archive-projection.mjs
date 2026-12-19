import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { reconcileResponses } from './usage.mjs';
import { codexSkillObservations } from './codex-skill-evidence.mjs';
import { rolloutRows } from './capture-prompt.mjs';
import { externalPath } from '../factory-telemetry.mjs';
import { reconcileCanonical } from './canonical-accounting.mjs';
import { atomicWrite, canonicalFiles, privateFile } from './execution-store.mjs';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const digest = (...parts) => hash(JSON.stringify(parts));
const knownReceiptPhases = new Map([
  ['D03 live-capture checkpoint verification', 'Testing'],
  ['Automatic receipt verification and rebase', 'Testing'],
  ['Merged-main verification and seed acceptance', 'Testing'],
  ['Read-only acceptance audit', 'Review'],
  ['Audit repairs and first tests', 'Corrective work'],
  ['D06 review corrections and push', 'Corrective work'],
  ['D03 hook loader diagnosis and session configuration', 'Telemetry development'],
]);
const content = new URL('../../content/factory/', import.meta.url);
const inventory = JSON.parse(fs.readFileSync(new URL('inventory-v1.1.0.json', content)));
const registered = new Set(inventory.entities.map(({ kind, slug }) => kind + '/' + slug));
const models = new Set(['gpt-6-luna', 'gpt-6.2-sol', 'gpt-5.5', 'gpt-5.4', 'gpt-5.4-mini',
  'gpt-5.3-codex', 'gpt-5.2-codex', 'gpt-5.2', 'gpt-5.1-codex-max', 'gpt-5.1-codex-mini',
  'gpt-5.1-codex', 'gpt-5.1', 'gpt-5-codex', 'codex-auto-review', 'Unattributed']);
const phases = ['Discovery', 'Implementation', 'Testing', 'Review', 'Corrective work',
  'Telemetry development', 'Unattributed'];
const toolKinds = ['Shell', 'Browser', 'File edit', 'Web search', 'Delegation', 'Other MCP', 'Other'];
const lanes = ['root', 'delegate'];
const results = ['completed', 'failed', 'interrupted'];
const keys = ['count', 'measured', 'tokens', 'timed', 'milliseconds', ...results];
const count = (value) => Number.isSafeInteger(value) && value >= 0;
const safeMillis = (value) => count(value) && value <= 8.64e15;
const validDay = (value) => /^\d{4}-\d\d-\d\d$/.test(value) && safeMillis(Date.parse(value))
  && new Date(value).toISOString().startsWith(value);
const isoDay = (value) => new Date(value).toISOString().slice(0, 10);
const metrics = () => Object.fromEntries(keys.map((key) => [key, 0]));

function add(map, group, { tokens = null, elapsed = null, status = null, count: total = 1 } = {}) {
  if (!map.has(group)) map.set(group, metrics());
  const row = map.get(group);
  row.count += total;
  if (tokens !== null) {
    row.measured++;
    row.tokens += tokens;
  }
  if (elapsed !== null) {
    row.timed++;
    row.milliseconds += elapsed;
  }
  if (results.includes(status)) row[status]++;
}

function output(map, columns) {
  return [...map].sort(([a], [b]) => a.localeCompare(b)).map(([id, value]) => ({
    ...Object.fromEntries(id.split('|').map((part, index) => [columns[index], part])), ...value,
  }));
}

function roleSlug(thread) {
  if (!thread.role) return null;
  const slug = thread.role.replaceAll('_', '-');
  return registered.has('agents/' + slug) ? 'agents/' + slug : null;
}

function factoryPhase(thread, agent) {
  if (agent === 'agents/evidence-scout' || thread.role === 'feature_explorer') return 'Discovery';
  if (agent?.endsWith('-reviewer') || thread.role === 'feature_reviewer') return 'Review';
  if (/factory-(?:acceptance-repair|contrast)/.test(thread.branch ?? '')) return 'Corrective work';
  if (/factory-(?:evolution-d0[2-5]|per-prompt|telemetry)/.test(thread.branch ?? '')) return 'Telemetry development';
  return 'Unattributed';
}

export function receiptPhaseWindows(receipts) {
  const index = new Map();
  for (const receipt of receipts) {
    for (const run of receipt.bundle?.runs ?? []) {
      const phase = knownReceiptPhases.get(run.phase);
      if (!phase || run.coverage !== 'complete_core' || run.included_in_aggregate !== false) continue;
      for (const window of receipt.windows ?? []) {
        if (window.scope !== run.counter_scope_id || window.after !== run.started_at || window.through !== run.ended_at
          || !Array.isArray(window.responses) || !window.responses.length || !window.responses.every((id) => /^[a-f0-9]{64}$/.test(id))) continue;
        const list = index.get(window.scope) ?? [];
        list.push({ phase, responses: new Set(window.responses) });
        index.set(window.scope, list);
      }
    }
  }
  return index;
}

function confirmedPhase(windows, thread, records) {
  if (!records.length || !windows.size) return null;
  const phases = new Set();
  const chargeIds = records.map(({ response_id }) => hash(response_id));
  for (const window of windows.get(hash(thread.toLowerCase())) ?? []) {
    if (chargeIds.every((id) => window.responses.has(id))) phases.add(window.phase);
  }
  return phases.size === 1 ? [...phases][0] : null;
}

function toolGroup(type, tool, server) {
  if (type === 'commandExecution') return 'Shell';
  if (type === 'fileChange') return 'File edit';
  if (type === 'webSearch') return 'Web search';
  if (type === 'collabAgentToolCall') return 'Delegation';
  if (type === 'mcpToolCall') return /^(?:mcp__)?(?:cua_repl|browser|playwright)(?:__|$)/.test(server ?? tool ?? '')
    ? 'Browser' : 'Other MCP';
  return 'Other';
}

const projectionKeys = ['version', 'through', 'first', 'threads', 'workflows', 'prompts', 'rollouts',
  'duplicates', 'quarantined', 'factoryThreads', 'canonicalRecovered', 'itemDated', 'days', 'models', 'development', 'capabilities', 'tools',
  'workflowRows'];
const dimensions = {
  days: { day: validDay, lane: (value) => lanes.includes(value) },
  models: { day: validDay, lane: (value) => lanes.includes(value), model: (value) => models.has(value) },
  development: { day: validDay, lane: (value) => lanes.includes(value), phase: (value) => phases.includes(value) },
  capabilities: { day: validDay, capability: (value) => registered.has(value) },
  tools: { day: validDay, tool: (value) => toolKinds.includes(value) },
};

function sameKeys(object, expected) {
  return object && typeof object === 'object' && Object.keys(object).length === expected.length
    && expected.every((key) => Object.hasOwn(object, key));
}

export function validateArchive(value) {
  if (!sameKeys(value, projectionKeys) || value.version !== 1 || !validDay(value.through)
    || (value.first !== null && (!validDay(value.first) || value.first > value.through))
    || !projectionKeys.slice(3, 12).every((key) => count(value[key]))
    || value.rollouts > value.threads || value.workflows > value.threads || value.factoryThreads > value.threads) {
    throw Error('Invalid public archive header.');
  }
  for (const [key, dimension] of Object.entries(dimensions)) {
    if (!Array.isArray(value[key])) throw Error('Invalid archive dimension.');
    const seen = new Set();
    for (const row of value[key]) {
      const dimensions = Object.keys(dimension);
      const id = JSON.stringify(dimensions.map((part) => row?.[part]));
      if (!sameKeys(row, [...dimensions, ...keys]) || seen.has(id)
        || !dimensions.every((part) => dimension[part](row[part]))
        || !value.first || row.day < value.first || row.day > value.through
        || !keys.every((part) => count(row[part]))
        || row.measured > row.count || row.timed > row.count || (!row.measured && row.tokens)
        || (!row.timed && row.milliseconds) || results.reduce((sum, status) => sum + row[status], 0) > row.count) {
        throw Error('Invalid or duplicate public archive row.');
      }
      seen.add(id);
    }
  }
  const byDay = new Map(value.days.map((row) => [row.day + '|' + row.lane, row]));
  const modelSums = new Map();
  for (const row of value.models) {
    if (row.count !== row.measured || row.timed || results.some((status) => row[status])) {
      throw Error('Model aggregates require reconciled request usage.');
    }
    const group = row.day + '|' + row.lane;
    modelSums.set(group, (modelSums.get(group) ?? 0) + row.tokens);
    if (!byDay.has(group)) throw Error('Model aggregate has no execution group.');
  }
  if (value.days.some((row) => (modelSums.get(row.day + '|' + row.lane) ?? 0) !== row.tokens)
    || (value.first !== ([...value.days].sort((a, b) => a.day.localeCompare(b.day))[0]?.day ?? null))
    || value.prompts > value.days.filter((row) => row.lane === 'root').reduce((sum, row) => sum + row.count, 0)) {
    throw Error('Archive totals do not reconcile.');
  }
  const developmentSums = new Map();
  for (const row of value.development) {
    const id = row.day + '|' + row.lane;
    const sum = developmentSums.get(id) ?? metrics();
    for (const key of keys) sum[key] += row[key];
    developmentSums.set(id, sum);
  }
  for (const [id, sum] of developmentSums) {
    const group = byDay.get(id);
    if (!group || keys.some((key) => sum[key] > group[key])) throw Error('Invalid or overlapping Factory development scope.');
  }
  if (!Array.isArray(value.workflowRows) || value.workflowRows.length !== value.workflows) {
    throw Error('Workflow rows and coverage do not reconcile.');
  }
  const workflowTotals = metrics();
  for (const row of value.workflowRows) {
    if (!sameKeys(row, ['day', ...keys]) || !validDay(row.day) || row.day < value.first || row.day > value.through
      || !keys.every((key) => count(row[key])) || row.measured > row.count || row.timed > row.count
      || (!row.measured && row.tokens) || (!row.timed && row.milliseconds)
      || results.reduce((sum, status) => sum + row[status], 0) !== row.count) {
      throw Error('Invalid workflow scope.');
    }
    for (const key of keys) workflowTotals[key] += row[key];
  }
  const roots = value.days.filter((row) => row.lane === 'root');
  const delegates = value.days.filter((row) => row.lane === 'delegate');
  const agentCount = value.capabilities.filter(({ capability }) => capability.startsWith('agents/'))
    .reduce((sum, row) => sum + row.count, 0);
  if (agentCount > delegates.reduce((sum, row) => sum + row.count, 0)) throw Error('Agent attribution exceeds delegate executions.');
  if (keys.some((key) => workflowTotals[key] > roots.reduce((sum, row) => sum + row[key], 0))) {
    throw Error('Workflow attribution overlaps primary execution totals.');
  }
  return value;
}

const native = (type) => ['commandExecution', 'fileChange', 'webSearch', 'collabAgentToolCall',
  'mcpToolCall', 'imageView', 'imageGeneration'].includes(type);
const toolStatus = (status, code) => status === 'completed' && Number.isInteger(code) && code !== 0
  ? 'failed' : status === 'cancelled' || status === 'declined' ? 'interrupted' : status;
function factoryTool(command) {
  if (typeof command !== 'string') return null;
  const invocation = command.replace(/^\/bin\/(?:ba|z)?sh\s+-[a-z]*c\s+['"]?/, '').trimStart();
  if (/^(?:\S*\/)?node\s+scripts\/factory\/capture-prompt\.mjs(?:\s|['"]|$)/.test(invocation)) return 'collector';
  if (/^(?:\S*\/)?node\s+scripts\/factory\/verify-capture\.mjs(?:\s|['"]|$)/.test(invocation)) return 'verifier';
  if (/^(?:(?:\S*\/)?node\s+scripts\/factory-telemetry\.mjs|(?:\S*\/)?npm\s+run\s+factory:report)(?:\s|['"]|$)/.test(invocation)) return 'report';
  return null;
}

const repository = /^(?:https:\/\/github\.com\/|git@github\.com:)eduardoac\/eduardo-cv-frontend-web(?:\.git)?\/?$/i;

export function projectArchive({ threads, readRows, readTurns, readTools, through, until, canonical = new Map(), phaseWindows = new Map(), verifySkills = codexSkillObservations, observePrompt }) {
  if (!validDay(through)) throw Error('Provide a fixed UTC end date.');
  const cutoff = until === undefined ? Date.parse(through) + 86_400_000 : Date.parse(until);
  if (!safeMillis(cutoff) || (until && (cutoff % 1000 !== 0 || new Date(cutoff).toISOString() !== until || isoDay(cutoff) !== through))) {
    throw Error('Use a whole-second UTC archive cutoff.');
  }
  const accepted = threads.filter(({ origin, created }) => repository.test(origin) && safeMillis(created) && created < cutoff);
  const rollouts = new Map();
  const responseOwners = new Map();
  const uncertainTurns = new Set();
  const seenSkills = new Set();
  const scopes = { days: new Map(), models: new Map(), development: new Map(), capabilities: new Map(), tools: new Map() };
  let duplicates = 0;
  const remember = (id, key, fingerprint) => {
    const previous = responseOwners.get(id);
    if (!previous) {
      responseOwners.set(id, { key, fingerprint });
      return;
    }
    duplicates++;
    if (previous.key !== key || previous.fingerprint !== fingerprint) {
      uncertainTurns.add(previous.key);
      uncertainTurns.add(key);
    }
  };
  for (const thread of accepted) {
    const source = readRows(thread);
    if (!source) continue;
    const rows = source.filter(({ timestamp }) => {
      const time = Date.parse(timestamp);
      return safeMillis(time) && time < cutoff;
    });
    const nativeTurns = new Map();
    const requests = new Map();
    for (const row of rows) {
      const time = Date.parse(row.timestamp);
      const p = row.payload;
      if (row.type === 'event_msg' && p?.turn_id) {
        const turn = nativeTurns.get(p.turn_id) ?? {};
        if (p.type === 'task_started') {
          turn.start = time;
          turn.root = p.turn_attribution?.root_turn_id ?? p.root_turn_id;
        }
        if (p.type === 'task_complete' || p.type === 'turn_aborted') {
          turn.status = p.type === 'turn_aborted' ? 'interrupted' : p.error == null ? 'completed' : 'failed';
          turn.finish = time;
          turn.elapsed = count(p.duration_ms) ? p.duration_ms : null;
        }
        if (p.item?.type === 'UserMessage' && p.thread_id === thread.id) turn.user = true;
        nativeTurns.set(p.turn_id, turn);
      }
      if (row.type !== 'token_usage_record' || p?.thread_id !== thread.id || !p.response_id || !p.turn_id) continue;
      const key = thread.id + '|' + p.turn_id;
      const fingerprint = JSON.stringify([p.session_id, p.root_turn_id, p.usage, p.model ?? null]);
      remember(digest('response', p.response_id), key, fingerprint);
      if (!requests.has(p.turn_id)) requests.set(p.turn_id, []);
      requests.get(p.turn_id).push({ ...p, timestamp: row.timestamp });
    }
    rollouts.set(thread.id, { rows, nativeTurns, requests });
  }

  const indexedTurns = new Map();
  for (const thread of accepted) {
    indexedTurns.set(thread.id, readTurns(thread));
  }
  const fallback = new Map();
  for (const thread of accepted) {
    if (thread.delegate || rollouts.has(thread.id)) continue;
    for (const turn of indexedTurns.get(thread.id)) {
      if (turn.status !== 'completed' || !safeMillis(turn.finish) || turn.finish >= cutoff) continue;
      const id = digest(thread.id, turn.id);
      const execution = canonical.get(id);
      if (!execution || execution.project !== 'eduardo-cv-frontend-web' || execution.outcome !== 'completed') continue;
      const finish = Date.parse(execution.finished_at);
      if (!safeMillis(finish) || Math.abs(finish - turn.finish) >= 1000) continue;
      const usage = reconcileCanonical(execution).get(id).exclusive;
      if (!usage) continue;
      const key = thread.id + '|' + turn.id;
      for (const { id } of execution.requests) remember(id, key, 'canonical');
      fallback.set(key, execution.requests);
    }
  }
  let canonicalRecovered = 0;
  let itemDated = 0;
  let prompts = 0;
  const workflows = [];
  let factoryThreads = 0;
  let quarantined = 0;
  for (const thread of accepted) {
    const rollout = rollouts.get(thread.id);
    const lane = thread.delegate ? 'delegate' : 'root';
    const agent = lane === 'delegate' ? roleSlug(thread) : null;
    const isFactory = /(?:^|\/)factory(?:-|$)/.test(thread.branch ?? '') || thread.factory === 1;
    const phase = isFactory ? factoryPhase(thread, agent) : null;
    const turns = new Map();
    for (const turn of indexedTurns.get(thread.id)) {
      if (safeMillis(turn.start) && turn.start < cutoff) turns.set(turn.id, turn);
    }
    for (const [id, turn] of rollout?.nativeTurns ?? []) {
      if (safeMillis(turn.start)) {
        const indexed = turns.get(id);
        turns.set(id, indexed ? { ...turn, ...indexed, finish: indexed.finish ?? turn.finish,
          status: results.includes(indexed.status) ? indexed.status : turn.status,
          elapsed: indexed.elapsed ?? turn.elapsed, user: indexed.user || turn.user } : turn);
      }
    }
    let hasPrompt = false;
    let hasTerminal = false;
    let phaseObserved = false;
    const threadTotals = new Map();
    for (const [id, turn] of turns) {
      const archivedAt = turn.finish ?? turn.activity;
      if (!results.includes(turn.status) || !safeMillis(archivedAt) || archivedAt < turn.start || archivedAt >= cutoff) {
        if (lane === 'root' && turn.user) observePrompt?.({
          id: digest(thread.id, id), workflow: digest('workflow', thread.id),
          started: new Date(turn.start).toISOString(), cutoff: new Date(cutoff).toISOString(),
          outcome: 'unresolved', provider: 'codex', repositoryCommit: thread.repositoryCommit,
        });
        continue;
      }
      if (!safeMillis(turn.finish)) itemDated++;
      hasTerminal = true;
      if (lane === 'root' && turn.user) { prompts++; hasPrompt = true; }
      const day = isoDay(archivedAt);
      const records = rollout?.requests.get(id) ?? [];
      const key = thread.id + '|' + id;
      const conflicted = uncertainTurns.has(key);
      if (conflicted) quarantined++;
      let tokens = null;
      let usage = null;
      let contextFootprint = null;
      let measuredRequests = null;
      let reportedModel = null;
      const nativeTurn = rollout?.nativeTurns.get(id);
      if (safeMillis(turn.finish) && records.length && !conflicted && records.every(({ usage, timestamp, session_id, root_turn_id }) =>
        Date.parse(timestamp) >= turn.start - 999 && Date.parse(timestamp) <= turn.finish + 999
        && (!nativeTurn?.root || root_turn_id === nativeTurn.root)
        && (lane === 'delegate' || session_id === thread.id)
        && count(usage?.input_tokens) && count(usage.output_tokens)
        && usage.input_tokens + usage.output_tokens === usage.total_tokens
        && !(usage.cached_input_tokens > usage.input_tokens || usage.reasoning_output_tokens > usage.output_tokens))) {
        const stream = reconcileResponses(records, [{ key: thread.id, label: lane }]).streams[0];
        if (!stream.gaps.length) {
          tokens = stream.usage.total_tokens;
          usage = stream.usage;
          contextFootprint = stream.input_per_response.maximum;
          measuredRequests = stream.response_count;
          const served = new Set(records.map(({ model }) => model));
          if (served.size === 1) reportedModel = [...served][0];
          for (const request of new Map(records.map((record) => [record.response_id, record])).values()) {
            const model = models.has(request.model) ? request.model : 'Unattributed';
            add(scopes.models, day + '|' + lane + '|' + model, { tokens: request.usage.total_tokens });
          }
        }
      }
      const snapshots = fallback.get(key);
      if (tokens === null && !conflicted && snapshots) {
        canonicalRecovered++;
        tokens = 0;
        for (const request of snapshots) {
          const model = models.has(request.served_model) ? request.served_model : 'Unattributed';
          tokens += request.usage.total_tokens;
          add(scopes.models, day + '|' + lane + '|' + model, { tokens: request.usage.total_tokens });
        }
      }
      const stats = { tokens, elapsed: count(turn.elapsed) ? turn.elapsed : null, status: turn.status };
      add(scopes.days, day + '|' + lane, stats);
      if (lane === 'root') add(threadTotals, day, stats);
      const attributedPhase = tokens !== null ? confirmedPhase(phaseWindows, thread.id, records) : null;
      if (phase || attributedPhase) {
        phaseObserved = true;
        add(scopes.development, day + '|' + lane + '|' + (attributedPhase ?? phase), stats);
      }
      if (agent) add(scopes.capabilities, day + '|' + agent, stats);
      const capabilities = [];
      let skills = 0;
      for (const { invocation } of rollout ? verifySkills(rollout.rows, thread.id, id) : []) {
        const capability = 'skills/' + invocation?.skill;
        const observed = Date.parse(invocation?.observed);
        if (!invocation || seenSkills.has(invocation.invocation) || !registered.has(capability)
          || !safeMillis(observed) || observed < turn.start - 999 || !safeMillis(turn.finish)
          || observed > turn.finish + 999 || observed >= cutoff) continue;
        seenSkills.add(invocation.invocation);
        add(scopes.capabilities, day + '|' + capability, { status: 'completed' });
        capabilities.push(capability);
        skills++;
      }
      if (lane === 'root' && turn.user) observePrompt?.({
        id: digest(thread.id, id), workflow: digest('workflow', thread.id), provider: 'codex',
        started: new Date(turn.start).toISOString(),
        finished: safeMillis(turn.finish) ? new Date(turn.finish).toISOString() : null,
        cutoff: new Date(cutoff).toISOString(), outcome: turn.status,
        category: attributedPhase ?? phase, reportedModel, repositoryCommit: thread.repositoryCommit,
        usage: usage ?? (tokens === null ? null : { total_tokens: tokens }), requests: measuredRequests,
        contextFootprint, duration: stats.elapsed, capabilities, skills: skills || null,
      });
    }
    if (hasPrompt) {
      const day = [...threadTotals.keys()].sort()[0];
      const total = metrics();
      for (const row of threadTotals.values()) for (const key of keys) total[key] += row[key];
      workflows.push({ day, ...total });
    }
    if (hasTerminal && phaseObserved) factoryThreads++;
    for (const item of readTools(thread)) {
      const turn = turns.get(item.turn);
      const archivedAt = turn?.finish ?? turn?.activity;
      if (!turn || !results.includes(turn.status) || !safeMillis(archivedAt) || archivedAt < turn.start || archivedAt >= cutoff
        || !safeMillis(item.finish) || item.finish >= cutoff || !native(item.type)) continue;
      const group = toolGroup(item.type, item.tool, item.server);
      const stats = { elapsed: safeMillis(item.start) && item.start <= item.finish ? item.finish - item.start : null,
        status: toolStatus(item.status, item.exitCode) };
      const day = isoDay(archivedAt);
      add(scopes.tools, day + '|' + group, stats);
      if (group === 'Shell' || group === 'Browser') add(scopes.capabilities, day + '|tools/' + group.toLowerCase(), stats);
      const named = group === 'Shell' ? factoryTool(item.command) : null;
      if (named) add(scopes.capabilities, day + '|tools/' + named, stats);
    }
  }
  const days = output(scopes.days, ['day', 'lane']);
  return validateArchive({
    version: 1, through, first: days[0]?.day ?? null, threads: accepted.length, workflows: workflows.length, prompts,
    rollouts: rollouts.size, duplicates, quarantined, factoryThreads, canonicalRecovered, itemDated, days,
    models: output(scopes.models, ['day', 'lane', 'model']),
    development: output(scopes.development, ['day', 'lane', 'phase']),
    capabilities: output(scopes.capabilities, ['day', 'capability']),
    tools: output(scopes.tools, ['day', 'tool']),
    workflowRows: workflows.sort((a, b) => b.tokens - a.tokens || a.day.localeCompare(b.day)
      || keys.reduce((order, key) => order || (b[key] - a[key]), 0)),
  });
}

export async function nativeSources(root) {
  const { DatabaseSync } = await import('node:sqlite');
  const state = new DatabaseSync(path.join(root, 'state_5.sqlite'), { readOnly: true });
  const history = new DatabaseSync(path.join(root, 'thread_history_1.sqlite'), { readOnly: true });
  const turns = history.prepare(`SELECT t.turn_id AS id,
    coalesce(t.started_at * 1000, u.created_at_ms) AS start,
    t.completed_at * 1000 AS finish, t.duration_ms AS elapsed, t.status,
    t.first_user_item_id IS NOT NULL AS user, coalesce(a.created_at_ms, u.created_at_ms) AS activity
    FROM thread_turns t
    LEFT JOIN thread_items u ON u.thread_id = t.thread_id AND u.turn_id = t.turn_id AND u.item_id = t.first_user_item_id
    LEFT JOIN thread_items a ON a.thread_id = t.thread_id AND a.turn_id = t.turn_id AND a.item_id = t.final_agent_item_id
    WHERE t.thread_id = ?`);
  const tools = history.prepare(`SELECT turn_id AS turn, item_type AS type, started_at_ms AS start,
    completed_at_ms AS finish, json_extract(item_json, '$.status') AS status,
    coalesce(json_extract(item_json, '$.exitCode'), json_extract(item_json, '$.exit_code')) AS exitCode,
    json_extract(item_json, '$.tool') AS tool, json_extract(item_json, '$.server') AS server,
    CASE WHEN item_type = 'commandExecution' THEN json_extract(item_json, '$.command') END AS command
    FROM thread_items WHERE thread_id = ? AND completed_at_ms IS NOT NULL`);
  return {
    threads: state.prepare(`SELECT id, rollout_path AS rollout, created_at * 1000 AS created, git_sha AS repositoryCommit,
      git_origin_url AS origin, git_branch AS branch, agent_role AS role,
      source LIKE '%subagent%' AS delegate,
      (lower(title) LIKE '%software factory%' OR lower(title) LIKE '%factory evolution%') AS factory
      FROM threads WHERE lower(git_origin_url) LIKE '%eduardo-cv-frontend-web%'`).all(),
    readRows: ({ rollout }) => {
      if (!rollout || !fs.existsSync(rollout)) return null;
      const file = fs.realpathSync(rollout);
      if (!file.startsWith(fs.realpathSync(root) + path.sep)) return null;
      return rolloutRows(fs.readFileSync(file, 'utf8'));
    },
    readTurns: ({ id }) => turns.all(id),
    readTools: ({ id }) => tools.all(id),
    close: () => { history.close(); state.close(); },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, through, destination] = process.argv.slice(2);
  if (mode === '--check') {
    validateArchive(JSON.parse(fs.readFileSync(new URL('archive-v1.json', content))));
  } else if (mode === '--project' && through && destination) {
    const file = externalPath(destination);
    const nativeRoot = process.env.FACTORY_CODEX_ROOT ?? path.join(os.homedir(), '.codex');
    const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
    const canonical = new Map();
    for (const source of canonicalFiles(path.join(store, 'prompts'))) {
      const record = privateFile(source);
      if (canonical.has(record.id)) throw Error('Duplicate canonical prompt identity.');
      canonical.set(record.id, record);
    }
    const reports = process.env.FACTORY_REPORT_ROOT ?? path.join(os.homedir(), '.software-factory', 'reports');
    const receipts = [];
    if (fs.existsSync(reports)) {
      for (const directory of fs.readdirSync(reports, { withFileTypes: true })) {
        if (!directory.isDirectory() || !/^evolution-[a-z0-9-]+$/.test(directory.name)) continue;
        const exchange = path.join(reports, directory.name, 'exchange');
        if (!fs.existsSync(exchange)) continue;
        for (const entry of fs.readdirSync(exchange, { withFileTypes: true })) {
          if (entry.isFile() && entry.name.endsWith('.json')) receipts.push(privateFile(path.join(exchange, entry.name)));
        }
      }
    }
    const day = through.slice(0, 10);
    const value = projectArchive({ ...(await nativeSources(nativeRoot)), through: day,
      until: day === through ? undefined : through, canonical, phaseWindows: receiptPhaseWindows(receipts) });
    atomicWrite(file, value, true);
  } else {
    throw Error('Run --check or --project <UTC date or whole-second ISO cutoff> /absolute/private/output.json.');
  }
}
