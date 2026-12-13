import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { activationRef, committedSkill, contentDigest, skillGit, skillId, skillMarker, skillMode, skillRevision } from './load-skill.mjs';

function workspaceRoot(cwd) {
  try {
    const [top, common] = skillGit(cwd, ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir'])
      .trimEnd().split('\n');
    return fs.realpathSync(cwd) === fs.realpathSync(top) ? fs.realpathSync(common) : null;
  } catch {
    return null;
  }
}

const project = fileURLToPath(new URL('../../', import.meta.url));
const reference = (parts) => contentDigest(JSON.stringify(parts));

function invocationArgs(command) {
  if (!Array.isArray(command)) return null;
  let argv = command;
  if (['/bin/bash', '/bin/sh', '/bin/zsh'].includes(argv[0]) && ['-c', '-lc'].includes(argv[1])
    && argv.length === 3 && typeof argv[2] === 'string') {
    argv = argv[2].trim().split(/ +/);
  }
  const [node, file, mode, skill, parent = null, ...extra] = argv;
  if (typeof node !== 'string' || !/^(?:\/[\w./-]+\/)?node$/.test(node) || file !== 'scripts/factory/load-skill.mjs'
    || !skillMode(mode) || typeof skill !== 'string' || !skillId.test(skill)
    || (parent !== null && (typeof parent !== 'string' || !activationRef.test(parent))) || extra.length) return null;
  return { mode, skill, parent };
}

function observation(row) {
  const { payload } = row;
  const item = payload?.item;
  if (row.type !== 'event_msg' || payload?.type !== 'item_completed' || item?.type !== 'CommandExecution'
    || item.status !== 'completed' || item.exit_code !== 0 || typeof item.id !== 'string'
    || typeof item.aggregated_output !== 'string') return null;
  const args = invocationArgs(item.command);
  if (!args) return null;
  const output = item.aggregated_output;
  const eol = output.indexOf('\n');
  if (!output.startsWith(skillMarker) || eol < 0) return null;
  let marker;
  try { marker = JSON.parse(output.slice(skillMarker.length, eol)); } catch { return null; }
  if (!marker || marker.mode !== args.mode || marker.skill !== args.skill || marker.parent !== args.parent
    || typeof marker.invocation !== 'string' || !activationRef.test(marker.invocation)
    || typeof marker.revision !== 'string' || !skillRevision.test(marker.revision)
    || marker.version !== contentDigest(output.slice(eol + 1))) return null;
  const completed = payload.completed_at_ms;
  if (!Number.isSafeInteger(completed) || completed < 0 || completed > 8.64e15) return null;
  const observed = new Date(completed).toISOString();
  return { ...args, revision: marker.revision, version: marker.version, invocation: marker.invocation, nativeId: item.id, observed };
}

export function codexSkillObservations(rows, session, turn) {
  const entries = [];
  const workspaces = new Map();
  const versions = new Map();
  let projectDirectory;
  for (const row of rows) {
    const p = row.payload;
    if (p?.thread_id !== session || p.turn_id !== turn) continue;
    if (row.type === 'token_usage_record' && typeof p.response_id === 'string') {
      entries.push({ request: reference(['response', p.response_id]), observed: row.timestamp });
      continue;
    }
    const invocation = observation(row);
    if (!invocation) continue;
    const recorded = p.item.cwd;
    if (typeof recorded !== 'string') continue;
    let workspace;
    try { workspace = recorded.startsWith('file:') ? fileURLToPath(recorded) : recorded; } catch { continue; }
    if (!path.isAbsolute(workspace)) continue;
    if (!workspaces.has(workspace)) {
      projectDirectory ??= workspaceRoot(project);
      workspaces.set(workspace, Boolean(projectDirectory && workspaceRoot(workspace) === projectDirectory));
    }
    if (!workspaces.get(workspace)) continue;
    const key = JSON.stringify([workspace, invocation.revision, invocation.skill]);
    if (!versions.has(key)) {
      let version = null;
      try { version = contentDigest(committedSkill(workspace, invocation.revision, invocation.skill)); } catch {}
      versions.set(key, version);
    }
    if (versions.get(key) === invocation.version) entries.push({ invocation });
  }
  return entries;
}

// This evidence layer never participates in D03 accounting.
export function skillEvidence(trace, attempts) {
  const invocations = [];
  const requests = new Map();
  for (const event of trace.usage_events) {
    if (!requests.has(event.owner_span_id)) requests.set(event.owner_span_id, new Map());
    requests.get(event.owner_span_id).set(event.identity.value, event.observed_at);
  }
  const associations = new Map();
  for (const [owner, attempt] of attempts) {
    const entries = attempt.skills ?? [];
    const byNative = new Map();
    const byMarker = new Map();
    const conflicts = new Set();
    for (const { invocation } of entries) {
      if (!invocation) continue;
      const previous = byNative.get(invocation.nativeId);
      const otherNative = byMarker.get(invocation.invocation);
      if (previous && JSON.stringify(previous) !== JSON.stringify(invocation)) conflicts.add(invocation.nativeId);
      if (otherNative && otherNative !== invocation.nativeId) {
        conflicts.add(invocation.nativeId);
        conflicts.add(otherNative);
      }
      byNative.set(invocation.nativeId, invocation);
      byMarker.set(invocation.invocation, invocation.nativeId);
    }
    const accepted = new Map();
    const seenRequests = new Set();
    let waiting = [];
    for (const { invocation, request, observed } of entries) {
      if (invocation) {
        if (conflicts.has(invocation.nativeId) || accepted.has(invocation.invocation)) continue;
        const previous = accepted.get(invocation.parent);
        const parent = previous && previous.observed_at <= invocation.observed ? previous : null;
        const id = reference([owner, 'skill-invocation', invocation.nativeId]);
        const evidence = { id, owner_span_id: owner, skill: invocation.skill, version: invocation.version, source_revision: invocation.revision,
          event: invocation.mode === 'activate' ? 'activated' : 'loaded', observed_at: invocation.observed,
          parent_invocation_id: parent?.id ?? null,
          parent_reason: invocation.parent && !parent ? 'parent_activation_unverified' : null,
          exclusive_tokens: null, exclusive_reason: 'native_skill_request_ownership_unavailable',
          context_tokens: null, context_reason: 'provider_skill_context_footprint_unavailable' };
        accepted.set(invocation.invocation, evidence);
        invocations.push(evidence);
        waiting.push(evidence);
      } else if (typeof observed === 'string' && requests.get(owner)?.get(request) === observed && !seenRequests.has(request)) {
        seenRequests.add(request);
        const eligible = waiting.filter((entry) => observed >= entry.observed_at);
        if (!eligible.length) continue;
        const refs = associations.get(request) ?? new Set();
        for (const entry of eligible) refs.add(entry.id);
        associations.set(request, refs);
        waiting = waiting.filter((entry) => !refs.has(entry.id));
      }
    }
  }
  const request_associations = [...associations].map(([request_id, refs]) => ({
    request_id, invocation_ids: [...refs], evidence: 'next_observed_request_in_same_attempt',
    allocation: refs.size > 1 ? 'shared_unattributed' : 'unattributed',
  }));
  return {
    schema_version: '1.0.0', invocations, request_associations,
    coverage: { source: 'explicit_project_skill_loader', complete: false,
      automatic_injected_skills: 'unavailable', request_ownership: 'unavailable', context_footprint: 'unavailable' },
  };
}
