import path from 'node:path';
import { createHash } from 'node:crypto';
import { atomicWrite, privateDirectory, privateFile } from './execution-store.mjs';
import { traceFromCodexReceipt } from './codex-trace-adapter.mjs';
import { reconcileTrace } from './trace-accounting.mjs';
import { codexToolObservations } from './codex-tool-evidence.mjs';
import { toolEvidence } from './tool-evidence.mjs';
import { codexSkillObservations, skillEvidence } from './codex-skill-evidence.mjs';

const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const label = (value) => typeof value === 'string' && /^[\w.:-]{1,180}$/.test(value) ? value : null;

export function codexAttempt(rows, session, turn) {
  const meta = rows.find((row) => row.type === 'session_meta')?.payload;
  const records = rows.filter(({ payload }) => payload?.turn_id === turn);
  const start = rows.findIndex(({ type, payload }) => type === 'event_msg'
    && payload?.type === 'task_started' && payload.turn_id === turn);
  const next = start < 0 ? -1 : rows.findIndex(({ type, payload }, index) => index > start
    && type === 'event_msg' && payload?.type === 'task_started');
  const delegationCalls = start < 0 ? 0 : rows.slice(start + 1, next < 0 ? undefined : next)
    .filter(({ type, payload }) => type === 'response_item' && payload?.type === 'function_call'
      && ['spawn_agent', 'followup_task'].includes(payload.name)).length;
  const ended = records.findLast(({ type, payload }) => type === 'event_msg'
    && ['task_complete', 'turn_aborted'].includes(payload.type));
  const status = ended?.payload.type === 'turn_aborted'
    ? (ended.payload.reason === 'user_cancelled' ? 'cancelled' : 'interrupted')
    : ended ? (ended.payload.error ? 'failed' : 'completed') : null;
  const models = new Map(records.filter(({ type, payload }) => type === 'token_usage_record'
    && payload.thread_id === session && payload.session_id && payload.response_id)
    .map(({ payload }) => [digest(['response', payload.response_id]), label(payload.model)]));
  return { status, models, delegationCalls, skills: codexSkillObservations(records, session, turn),
    tools: codexToolObservations(records, session, digest([session, turn])), role: label(meta?.agent_role ?? meta?.source?.subagent?.thread_spawn?.agent_role) };
}

export function agentTraceEvidence(execution, attempts) {
  function withoutAmbiguousRequests(node) {
    const blocked = new Set(node.coverage.ambiguous_requests ?? []);
    return { ...node, requests: node.requests.filter(({ id }) => !blocked.has(id)) };
  }
  const trace = traceFromCodexReceipt({ ...withoutAmbiguousRequests(execution),
    delegates: execution.delegates.map(withoutAmbiguousRequests) }, null, { includeTools: false });
  const spans = new Map(trace.spans.map((span) => [span.id, span]));
  const agents = new Map();
  const children = new Map();
  for (const node of execution.delegates) children.set(node.parent_id, (children.get(node.parent_id) ?? 0) + 1);
  for (const node of [execution, ...execution.delegates]) {
    const native = attempts.get(node.id);
    const span = spans.get(node.id);
    if (native?.status) span.status = native.status;
    if (native && native.delegationCalls > (children.get(node.id) ?? 0)) {
      span.descendants_reason = 'native_delegation_attempt_without_turn_link';
    }
    if (native?.role && span.kind === 'agent') span.capability = { id: native.role, version: null };
    if (node.coverage.ambiguous_requests?.length) {
      span.coverage = { status: 'partial', reason: 'overlapping_native_response_identities' };
    }
    for (const request of node.requests) {
      const model = spans.get(request.id)?.runtime;
      if (model) model.reported_model = native?.models.get(request.id) ?? null;
    }
    if (node.spawn_ref) {
      if (!agents.has(node.spawn_ref)) agents.set(node.spawn_ref, []);
      agents.get(node.spawn_ref).push(span);
    }
  }
  for (const group of agents.values()) {
    group.sort((left, right) => {
      const a = left.started_at ?? '';
      const b = right.started_at ?? '';
      return a < b ? -1 : a > b ? 1 : 0;
    });
    // A native follow-up is an attempt. Only an explicit retry relation would justify retry_of.
    group.forEach((span, index) => { span.attempt = index + 1; });
  }
  const usage = reconcileTrace(trace);
  const skills = skillEvidence(trace, attempts);
  const tools = toolEvidence(execution, trace, attempts);
  return { schema_version: '1.0.0', trace, usage, ...(skills.invocations.length ? { skill_evidence: skills } : {}),
    ...(tools.invocations.length ? { tool_evidence: tools } : {}) };
}

export function appendAgentTrace(store, evidence) {
  privateDirectory(store);
  const directory = path.join(store, 'agent-traces');
  privateDirectory(directory);
  const traceId = evidence.trace.id;
  if (!/^[a-f0-9]{64}$/.test(traceId)) throw Error('Invalid private trace identity.');
  const versions = path.join(directory, traceId);
  privateDirectory(versions);
  const file = path.join(versions, digest(evidence) + '.json');
  try { atomicWrite(file, evidence, false); }
  catch (error) {
    if (error.code !== 'EEXIST' || JSON.stringify(privateFile(file)) !== JSON.stringify(evidence)) throw error;
  }
  return file;
}
