import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { prepareCloseoutDashboard, externalPath } from '../factory-telemetry.mjs';
import { findOwnRollout, readContextEvidence, readRollout, reconcileResponses } from './usage.mjs';

const digest = (value) => createHash('sha256').update(value).digest('hex');
const utc = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString() === value;
const knownStatuses = ['completed', 'failed', 'interrupted', 'unavailable'];
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const serialise = (value) => JSON.stringify(value, null, 2) + '\n';
const privateMode = { mode: 0o600, flag: 'wx' };

function captureSegment(segment, participant, readNative) {
  if (!utc(segment.after) || !utc(segment.through) || segment.after >= segment.through
    || !Number.isInteger(segment.attempt) || segment.attempt < 1 || !segment.phase
    || !knownStatuses.includes(segment.status)) throw Error('Invalid attempt, phase, status or UTC boundary.');
  const key = participant.rollout;
  if (key !== null && (typeof key !== 'string' || !/^[a-f0-9-]{36}$/i.test(key))) throw Error('Invalid rollout identity.');
  const native = key === null ? null : readNative(key, segment.after, segment.through);
  const observed = native?.records?.length > 0;
  const stream = observed ? reconcileResponses(native.records, [{ key, label: participant.role }], { preceding: native.preceding }).streams[0] : null;
  const usage = stream?.usage ?? {};
  const gaps = [...(stream?.gaps ?? [native?.missing ?? 'Native response records unavailable.'])];
  if (stream?.cutoff !== segment.through && observed) gaps.push('Trailing work through the requested boundary is unmeasured.');
  return {
    scope: key && digest(key.toLowerCase()), stream, usage, gaps,
    responses: [...new Set((native?.records ?? []).filter(({ response_id }) => response_id).map(({ response_id }) => digest(response_id)))].sort(),
    tools: native?.tools ?? null,
    after: segment.after, through: segment.through,
  };
}

export function observation(manifest, readNative) {
  const { task_id: id, label, task_class: taskClass, revision, participants, quality_evidence: evidence } = manifest;
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,95}$/.test(id)
    || ![label, taskClass, revision, evidence].every((value) => typeof value === 'string' && value.trim())
    || typeof manifest.accepted !== 'boolean' || !Array.isArray(participants) || !participants.length
    || !['one_time_learning', 'steady_state'].includes(manifest.investment_type)) throw Error('Incomplete closeout manifest.');
  if (manifest.canonical_execution_id !== undefined
    && (typeof manifest.canonical_execution_id !== 'string' || !/^[a-f0-9]{64}$/.test(manifest.canonical_execution_id))) {
    throw Error('Canonical execution ID must identify one private prompt.');
  }
  const agents = new Map(participants.map((participant) => [participant.id, participant]));
  if (agents.size !== participants.length) throw Error('Duplicate participant ID.');
  const windows = [];
  const registered_agents = [];
  const runs = [];
  const context = {};
  for (const participant of participants) {
    if (typeof participant.id !== 'string' || !participant.id.trim()
      || typeof participant.role !== 'string' || !participant.role.trim()
      || typeof participant.model !== 'string' || !participant.model.trim()
      || (participant.effort !== null && typeof participant.effort !== 'string')
      || !Array.isArray(participant.segments) || !participant.segments.length) throw Error('Incomplete participant registration.');
    const parents = new Set([participant.id]);
    for (let parent = participant.parent; parent !== null; parent = agents.get(parent).parent) {
      if (!agents.has(parent) || parents.has(parent)) throw Error('Unknown or cyclic parent registration.');
      parents.add(parent);
    }
    const agent = `${id}:${participant.id}`;
    registered_agents.push({ agent_id: agent, role: participant.role, model: participant.model, reasoning_effort: participant.effort });
    for (const [index, segment] of participant.segments.entries()) {
      const capture = captureSegment(segment, participant, readNative);
      const { stream, usage, gaps } = capture;
      const runId = `${agent}:${index + 1}`;
      if (capture.scope) windows.push({ scope: capture.scope, after: capture.after, through: capture.through, responses: capture.responses });
      context[runId] = { responses: stream?.response_count ?? null, first_input: stream?.input_per_response?.first ?? null,
        peak_input: stream?.input_per_response?.maximum ?? null };
      runs.push({
        experiment_id: id, run_id: runId, agent_id: agent, role: participant.role, phase: segment.phase,
        model: participant.model, outcome: segment.status, accounting_scope: 'unknown',
        coverage: stream ? gaps.length ? 'partial' : 'complete_core' : 'unavailable',
        source_kind: stream ? 'provider_response' : 'unavailable',
        parent_agent_id: participant.parent === null ? null : `${id}:${participant.parent}`, parent_run_id: null,
        provider_event_id: null, counter_scope_id: capture.scope, reasoning_effort: participant.effort,
        started_at: capture.after, ended_at: stream?.cutoff ?? null, evidence_locator: null,
        missing_reason: [...gaps, 'Task-wide inclusion, approval-service usage, bills and credits unavailable.'].join(' '),
        cost_currency: null, cost_basis: null, rates_source: null, rates_effective_date: null,
        input_tokens: usage.input_tokens ?? null, cached_input_tokens: usage.cached_input_tokens ?? null,
        uncached_input_tokens: stream?.uncached_input_tokens ?? null, output_tokens: usage.output_tokens ?? null,
        reasoning_tokens: usage.reasoning_output_tokens ?? null, total_tokens: usage.total_tokens ?? null,
        tool_calls: capture.tools, builds: segment.builds ?? null, actual_billed_cost: null, estimated_rate_cost: null,
        credits: null, elapsed_seconds: stream?.cutoff ? (Date.parse(stream.cutoff) - Date.parse(capture.after)) / 1000 : null,
        attempt: segment.attempt, included_in_aggregate: false,
        reported_field_semantics: { cache_write_input_tokens: String(usage.cache_write_input_tokens ?? 'unavailable') },
        extra_billable_categories: {},
      });
    }
  }
  const dates = participants.flatMap(({ segments }) => segments.map(({ through }) => through)).sort();
  const requiredBudget = { narrow: 64000, scoped: 120000, cross_cutting: 180000 }[manifest.context_class];
  if (!Number.isInteger(requiredBudget)) throw Error('Choose narrow, scoped or cross_cutting context class.');
  const exceeds = Object.values(context).some(({ first_input, peak_input }) => Math.max(first_input, peak_input) > requiredBudget);
  if (exceeds && !manifest.context_budget_action?.trim()) throw Error('Record the action taken for the advisory context-budget exceedance.');
  const outcome = {
    ...manifest.comparison,
    ...(manifest.canonical_execution_id ? { canonical_execution_id: manifest.canonical_execution_id } : {}),
    ...(manifest.canonical_inclusion ? { canonical_inclusion: manifest.canonical_inclusion } : {}),
    ...(manifest.canonical_attribution ? { canonical_attribution: manifest.canonical_attribution } : {}),
    task_id: id, date: dates.at(-1).slice(0, 10), label, task_class: taskClass, public: false, accepted: manifest.accepted,
    investment_type: manifest.investment_type, actual_billed_cost: null, estimated_rate_cost: null, cost_currency: null,
    matched_case_id: manifest.comparison?.matched_case_id ?? null, comparison_group: manifest.comparison?.comparison_group ?? null,
    quality_score: manifest.comparison?.quality_score ?? null, quality_coverage: manifest.comparison?.quality_coverage ?? null,
    critical_recall: manifest.comparison?.critical_recall ?? null,
    high_priority_false_positives: manifest.comparison?.high_priority_false_positives ?? null,
    required_gates: manifest.required_gates ?? null, passed_gates: manifest.passed_gates ?? null, run_ids: runs.map((run) => run.run_id),
    retry_count: manifest.retry_count ?? null, elapsed_seconds: manifest.elapsed_seconds ?? null,
    configuration: {
      model: participants[0].model, effort: participants[0].effort, agent_roles: participants.map(({ role }) => role),
      skill_labels: [], skill_strategy: 'unrecorded', topology: 'unrecorded', rubric: 'unrecorded',
      harness_version: 'unrecorded', tool_state: 'unrecorded', cache_state: 'unrecorded', ...manifest.comparison?.configuration,
      factory_version: revision,
    },
    observation: { source_heading: id, quality_evidence: evidence, boundary: 'Exclusive start and inclusive requested end. Native cutoffs are shown per run. Cross-stream inclusion is unverified.',
      context, ...(manifest.context_budget_action ? { context_budget_action: manifest.context_budget_action } : {}) },
  };
  return { windows, bundle: { schema_version: '1.1.0', registered_agents, runs, outcomes: [outcome] } };
}

function assertNonOverlapping(records) {
  const scopes = new Map();
  const responses = new Set();
  for (const { windows } of records) {
    for (const { scope, after, through, responses: segmentResponses } of windows) {
      for (const id of segmentResponses) {
        if (!/^[0-9a-f]{64}$/.test(id) || responses.has(id)) throw Error('Conflicting response identity across registered windows.');
        responses.add(id);
      }
      if (!/^[0-9a-f]{64}$/.test(scope) || !utc(after) || !utc(through) || after >= through) throw Error('Invalid registered window.');
      const known = scopes.get(scope) ?? [];
      if (known.some((window) => after < window.through && window.after < through)) throw Error('Overlapping rollout windows.');
      known.push({ after, through });
      scopes.set(scope, known);
    }
  }
}

export function register(store, id, candidate) {
  const lock = path.join(store, '.closeout.lock');
  fs.mkdirSync(lock, { mode: 0o700 });
  let temp;
  try {
    if (!/^[a-z0-9][a-z0-9-]{0,95}$/.test(id)) throw Error('Invalid observation ID.');
    const file = path.join(store, id + '.json');
    const records = fs.readdirSync(store).filter((name) => /^[a-z0-9-]+\.json$/.test(name)).sort()
      .map((name) => {
        const recordFile = path.join(store, name);
        if (!fs.lstatSync(recordFile).isFile()) throw Error('Private observation must be a regular file.');
        return [name, read(recordFile)];
      });
    const previous = records.find(([name]) => name === path.basename(file));
    if (previous && serialise(previous[1]) !== serialise(candidate)) throw Error('Conflicting immutable observation ID.');
    if (!previous) records.push([path.basename(file), candidate]);
    records.sort(([a], [b]) => a.localeCompare(b));
    assertNonOverlapping(records.map(([, record]) => record));
    const bundle = { schema_version: '1.1.0', registered_agents: [], runs: [], outcomes: [] };
    for (const [name, record] of records) {
      if (record.bundle.outcomes.length !== 1 || record.bundle.outcomes[0].public !== false
        || name !== record.bundle.outcomes[0].task_id + '.json') throw Error('Invalid private observation or filename.');
      for (const field of ['registered_agents', 'runs', 'outcomes']) bundle[field].push(...record.bundle[field]);
    }
    const dashboard = prepareCloseoutDashboard(bundle);
    temp = path.join(lock, randomUUID());
    if (!previous) {
      fs.writeFileSync(temp, serialise(candidate), { ...privateMode, mode: 0o400 });
      fs.linkSync(temp, file);
      fs.unlinkSync(temp);
    }
    fs.writeFileSync(temp, dashboard, privateMode);
    fs.renameSync(temp, path.join(store, 'dashboard.html'));
    return { file, dashboard: path.join(store, 'dashboard.html'), replay: !!previous };
  } finally {
    if (temp && fs.existsSync(temp)) fs.unlinkSync(temp);
    fs.rmdirSync(lock);
  }
}

function readNative(key, after, through) {
  let file;
  try {
    file = findOwnRollout(os.homedir(), key);
  } catch (error) {
    if (error.message !== 'Expected exactly one matching native rollout.' && !['ENOENT', 'EACCES', 'EPERM'].includes(error.code)) throw error;
    return { missing: 'Matching native rollout unavailable or ambiguous.' };
  }
  try {
    const records = readRollout(file, after, through);
    const cutoff = records.at(-1)?.timestamp;
    const activeTurns = new Set(records.map(({ turn_id }) => turn_id));
    const preceding = readRollout(file, undefined, after).filter(({ turn_id }) => activeTurns.has(turn_id));
    return { records, preceding, tools: cutoff ? readContextEvidence(file, after, cutoff).tool_calls : null };
  } catch (error) {
    if (!['ENOENT', 'EACCES', 'EPERM'].includes(error.code)) throw error;
    return { missing: 'Matching native rollout could not be read.' };
  }
}

function main([storeArg, manifestArg, ...extra]) {
  if (!storeArg || !manifestArg || extra.length) throw Error('Usage: npm run factory:closeout -- <private-exchange-dir> <private-manifest.json>');
  const store = externalPath(storeArg);
  const manifest = read(externalPath(manifestArg));
  fs.mkdirSync(store, { recursive: true, mode: 0o700 });
  if (fs.statSync(store).mode & 0o077) throw Error('Exchange directory must be private (chmod 700).');
  const record = observation(manifest, readNative);
  process.stdout.write(serialise(register(store, manifest.task_id, record)));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`factory-closeout: ${error.message}\n`);
    process.exitCode = 1;
  }
}
