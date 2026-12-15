#!/usr/bin/env node
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { atomicWrite, canonicalFiles, privateDirectory, privateFile } from './factory/execution-store.mjs';
import { reconcileCanonical } from './factory/canonical-accounting.mjs';
import { estimateRequest, loadRateCards } from './factory/pricing.mjs';
import { promptBreakdown, reviewedAllocations } from './factory/prompt-breakdown.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicPath = path.join(root, 'content/factory/telemetry-v1.0.0.json');
const monetaryApprovalsPath = path.join(root, 'content/factory/telemetry-money-approvals.json');
const publicSchemaPath = path.join(root, 'schemas/factory-telemetry-public-v1.0.0.schema.json');
const upstreamRunSchemaPath = path.join(root, 'schemas/upstream/agent-run.v1.1.0.schema.json');
const historicalPath = path.join(root, 'docs/software-factory/benchmarks/historical-observations-v1.1.0.json');
const dashboardPath = path.join(root, 'generated/factory-telemetry/dashboard.html');
const publicOutputPath = path.join(root, 'generated/factory-telemetry/v1.0.0.json');
const dimensions = ['overall', 'model', 'agent', 'skill', 'phase', 'experiment', 'outcome', 'effort', 'task', 'factory', 'attempt', 'agent_instance'];
const attributionValues = ['exclusive', 'authoritative', 'shared', 'association_only', 'unknown'];
const knownUsageFields = ['input_tokens', 'cached_input_tokens', 'uncached_input_tokens', 'output_tokens', 'total_tokens'];

function fail(message) {
  throw new Error(message);
}

function typeMatches(value, type) {
  if (type === 'null') return value === null;
  if (type === 'array') return Array.isArray(value);
  if (type === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (type === 'string') return typeof value === 'string';
  if (type === 'boolean') return typeof value === 'boolean';
  return false;
}

function validateSchema(value, schema, pointer = '$', document = schema) {
  if (schema.$ref) {
    const definition = /^#\/\$defs\/(\w+)$/.exec(schema.$ref)?.[1];
    if (!definition || !Object.hasOwn(document.$defs ?? {}, definition)) fail('Unsupported schema reference.');
    validateSchema(value, document.$defs[definition], pointer, document);
  }
  for (const part of schema.allOf ?? []) validateSchema(value, part, pointer, document);
  if (schema.const !== undefined && value !== schema.const) fail(`${pointer} must equal ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) fail(`${pointer} is not an allowed value`);
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((type) => typeMatches(value, type))) fail(`${pointer} has the wrong type`);
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) fail(`${pointer} is below its minimum`);
    if (schema.maximum !== undefined && value > schema.maximum) fail(`${pointer} is above its maximum`);
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) fail(`${pointer} is too short`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) fail(`${pointer} does not match its required format`);
  }
  if (Array.isArray(value) && schema.items) {
    value.forEach((item, index) => validateSchema(item, schema.items, `${pointer}[${index}]`, document));
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const required of schema.required ?? []) {
      if (!Object.hasOwn(value, required)) fail(`${pointer}.${required} is required`);
    }
    if (schema.additionalProperties === false) {
      const allowed = new Set(Object.keys(schema.properties ?? {}));
      for (const key of Object.keys(value)) if (!allowed.has(key)) fail(`${pointer}.${key} is not allowed`);
    }
    for (const [key, childSchema] of Object.entries(schema.properties ?? {})) {
      if (Object.hasOwn(value, key)) validateSchema(value[key], childSchema, `${pointer}.${key}`, document);
    }
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function validPublicProjection(projection, schema) {
  validateSchema(projection, schema);
  const { measurement } = projection;
  if (measurement.estimated_rate_cost !== null
    && (!measurement.rate_evidence_runs || measurement.rate_evidence_runs !== measurement.registered_runs
      || !/^[A-Z]{3}$/.test(measurement.cost_currency ?? ''))) fail('Public estimate lacks reconciled rate evidence.');
  for (const row of projection.comparisons) {
    if (row.estimated_cost_per_accepted_task !== null
      && (row.estimated_rate_evidence !== true || !/^[A-Z]{3}$/.test(row.cost_currency ?? ''))) {
      fail('Public comparison estimate lacks reconciled rate evidence.');
    }
  }
  const evidence = projection.historical_evidence;
  if (evidence && (evidence.measured_observations > evidence.observations
    || evidence.earlier_first_k > evidence.earlier_peak_k
    || evidence.later_first_k > evidence.later_peak_k)) fail('Historical evidence bounds do not reconcile.');
  const observationIds = new Set();
  const greaterThan = (part, whole) => part !== null && whole !== null && part > whole;
  for (const row of projection.observations ?? []) {
    const inputFromParts = row.cached !== null && row.uncached !== null ? row.cached + row.uncached : null;
    const knownInput = row.input ?? inputFromParts;
    const completeCore = [row.input, inputFromParts, row.output, row.total].every((value) => value !== null);
    const minimumInput = Math.max(knownInput ?? 0, (row.cached ?? 0) + (row.uncached ?? 0), row.peakInput ?? 0, row.firstInput ?? 0);
    const minimumOutput = Math.max(row.output ?? 0, row.reasoning ?? 0);
    if (observationIds.has(row.id)
      || (row.coverage === 'complete_core' && !completeCore)
      || (row.input !== null && inputFromParts !== null && row.input !== inputFromParts)
      || (knownInput !== null && row.output !== null && row.total !== null && row.total !== knownInput + row.output)
      || greaterThan(row.cached, row.input) || greaterThan(row.uncached, row.input)
      || greaterThan(minimumInput + minimumOutput, row.total)
      || greaterThan(row.reasoning, row.output)
      || greaterThan(row.firstInput, row.peakInput) || greaterThan(row.firstInput, knownInput)
      || greaterThan(row.peakInput, knownInput) || greaterThan(row.passedGates, row.requiredGates)) {
      fail('Historical observation bounds do not reconcile.');
    }
    observationIds.add(row.id);
  }
  const experimentIds = new Set();
  for (const experiment of projection.experiments) {
    if (experiment.windows && !experiment.id) fail('Experiment windows require a stable identity.');
    if (experiment.id && experimentIds.has(experiment.id)) fail('Duplicate experiment identity.');
    experimentIds.add(experiment.id);
    if (greaterThan(experiment.planningPromptsWithUsage ?? null, experiment.planningPromptsMatched ?? null)) {
      fail('Experiment planning coverage does not reconcile.');
    }
    const cutoff = new Map();
    for (const row of [...(experiment.windows ?? [])].sort((a, b) => a.after.localeCompare(b.after))) {
      const known = [row.input, row.cached, row.output, row.reasoning, row.total].every((value) => value !== null);
      if (!Number.isFinite(Date.parse(row.after)) || !Number.isFinite(Date.parse(row.through)) ||
        row.after >= row.through || (cutoff.has(row.stream) && cutoff.get(row.stream) > row.after) ||
        (row.coverage === 'complete_core' && !known) ||
        (row.input !== null && row.output !== null && row.total !== null && row.input + row.output !== row.total) ||
        greaterThan(row.cached, row.input) || greaterThan(row.reasoning, row.output)) {
        fail('Experiment window bounds do not reconcile.');
      }
      cutoff.set(row.stream, row.through);
    }
    if (greaterThan(cutoff.size, experiment.verification?.requiredStreams ?? null)) {
      fail('Experiment stream coverage does not reconcile.');
    }
  }
  if (projection.series.some((series) => series.dimension === 'skill'
      && series.points.some((point) => point.attribution === 'association_only' && point.tokens !== null))) {
    fail('Skill associations cannot carry token attribution.');
  }
  return projection;
}

// A released amount must match a separately reviewed record. A flag within the projection is insufficient.
export function requireApprovedPublicMoney(projection, approvals) {
  if (!Array.isArray(approvals) || approvals.some((digest) => typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest))
    || new Set(approvals).size !== approvals.length) fail('Invalid public monetary approval list.');
  const measured = projection.measurement;
  const entries = [];
  if (measured.estimated_rate_cost !== null || measured.actual_billed_cost !== null) entries.push(['measurement', measured]);
  for (const row of projection.comparisons) {
    if (row.estimated_cost_per_accepted_task !== null || row.actual_cost_per_accepted_task !== null) {
      entries.push(['comparison', row]);
    }
  }
  const approved = new Set(approvals);
  for (const entry of entries) {
    const digest = createHash('sha256').update(JSON.stringify(entry)).digest('hex');
    if (!approved.delete(digest)) fail('Public monetary figures require a matching reviewed approval.');
  }
  if (approved.size > 0) fail('Reviewed monetary approval has no matching public figure.');
}

// This allowlist publishes individual evidence windows, never the private bundle.
const publicHistory = [
  ['speaking-ecosystem', 'speaking-ecosystem-stream-1', 'Speaking discovery delivery', '6b91a13',
    'Primary stream from task start through final acceptance replay. Benchmark write, Git checks and closeout are excluded.',
    '98 of 98 final checks passed. All 24 protected captures matched.'],
  ['seo-verified', 'seo-verified-stream-1', 'SEO verification workflow', '9746fb1 (measurement), 8268592 (accepted)',
    'Primary prompt delta for the verification task. Approval review and closeout are excluded.',
    '113 of 113 tests passed. All 24 protected captures matched. One held-out failure was corrected and re-audited.'],
  ['showcase-initial', 'showcase-initial-stream-2', 'Showcase reissued prompt', 'c6e7b59 (starting baseline), dde0a22 (follow-up baseline)',
    'Primary reissued prompt window. The earlier interrupted prompt and reviewer streams are outside this row.',
    'Export, lint and SEO smoke passed. Six viewport and theme combinations passed scoped accessibility after correction.'],
  ['showcase-follow-up', 'showcase-follow-up-stream-1', 'Showcase follow-up prompt', 'cc8abad (tested)',
    'Separate primary prompt window. Reviewer usage is shown independently because full inclusion is unverified.',
    '12 telemetry tests passed. The 103-page local export had no native SEO findings. Six protected captures matched.'],
  ['showcase-follow-up', 'showcase-follow-up-stream-2', 'Showcase follow-up review', 'cc8abad (tested)',
    'Reviewer counter across three passes. The full billing relationship with the primary stream is unavailable.',
    'The final skill-accounting correction passed. Full participant accounting remained open.'],
];

export function projectHistoricalObservations(history) {
  return publicHistory.map(([taskId, runId, label, revision, boundary, qualityEvidence]) => {
    const outcome = history.outcomes.find((entry) => entry.task_id === taskId);
    const segments = history.runs.get(runId);
    if (!outcome?.run_ids.includes(runId) || segments?.length !== 1) {
      fail('A public historical window must map to one ledger entry.');
    }
    const [run] = segments;
    const context = outcome.observation.context?.[runId];
    return {
      id: runId, date: outcome.date, label, taskClass: outcome.task_class, revision,
      accepted: outcome.accepted, qualityEvidence, requiredGates: outcome.required_gates,
      passedGates: outcome.passed_gates, elapsedSeconds: outcome.elapsed_seconds, boundary,
      role: run.role, model: run.model === 'Unavailable' ? null : run.model,
      effort: run.reasoning_effort, accountingScope: run.accounting_scope, coverage: run.coverage,
      input: run.input_tokens, cached: run.cached_input_tokens, uncached: run.uncached_input_tokens,
      output: run.output_tokens, reasoning: run.reasoning_tokens, total: run.total_tokens,
      tools: run.tool_calls, responses: context?.responses ?? null,
      firstInput: context?.first_input ?? null, peakInput: context?.peak_input ?? null,
    };
  });
}

export function validateUpstreamBundle(bundle, runSchema) {
  if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) fail('Upstream export must be a JSON object.');
  if (bundle.schema_version !== '1.1.0') fail('Unsupported upstream telemetry schema. Expected 1.1.0.');
  if (bundle.generated_at !== undefined && bundle.generated_at !== null && typeof bundle.generated_at !== 'string') fail('generated_at must be a string or null.');
  const allowed = ['schema_version', 'generated_at', 'registered_agents', 'runs', 'outcomes'];
  const extras = Object.keys(bundle).filter((key) => !allowed.includes(key));
  if (extras.length) fail(`Unsupported upstream envelope field: ${extras[0]}.`);
  if (!Array.isArray(bundle.registered_agents) || !Array.isArray(bundle.runs) || !Array.isArray(bundle.outcomes)) {
    fail('Upstream export requires registered_agents, runs and outcomes arrays.');
  }
  const registryIds = new Set();
  for (const [index, agent] of bundle.registered_agents.entries()) {
    if (!agent || typeof agent.agent_id !== 'string' || !agent.agent_id || typeof agent.role !== 'string'
      || typeof agent.model !== 'string' || (agent.reasoning_effort !== null && typeof agent.reasoning_effort !== 'string')) {
      fail(`registered_agents[${index}] is missing its private ID, role, model or effort.`);
    }
    if (registryIds.has(agent.agent_id)) fail('registered_agents contains a duplicate agent ID.');
    registryIds.add(agent.agent_id);
  }
  const runs = new Map();
  const eventKeys = new Set();
  for (const [index, run] of bundle.runs.entries()) {
    validateSchema(run, runSchema, `runs[${index}]`);
    if (run.cached_input_tokens > run.input_tokens && run.input_tokens !== null
      || run.reasoning_tokens > run.output_tokens && run.output_tokens !== null
      || [run.cached_input_tokens, run.uncached_input_tokens, run.input_tokens].every((value) => value !== null)
        && run.cached_input_tokens + run.uncached_input_tokens !== run.input_tokens) fail('Usage subsets do not reconcile.');
    if (!registryIds.has(run.agent_id)) fail(`runs[${index}] references an agent missing from registered_agents.`);
    const eventKey = `${run.run_id}\u0000${run.agent_id}\u0000${run.attempt}\u0000${run.accounting_scope}\u0000${run.provider_event_id ?? `${run.counter_scope_id ?? 'unidentified'}:${run.ended_at ?? run.started_at ?? 'untimed'}`}`;
    if (eventKeys.has(eventKey)) fail(`runs[${index}] duplicates an event/counter segment.`);
    eventKeys.add(eventKey);
    if (run.provider_event_id) {
      const providerKey = 'provider:' + run.provider_event_id;
      if (eventKeys.has(providerKey)) fail('Provider event IDs must be unique across the export.');
      eventKeys.add(providerKey);
    }
    runs.set(run.run_id, [...(runs.get(run.run_id) ?? []), run]);
  }
  const outcomes = [];
  const taskIds = new Set();
  const assignedRuns = new Set();
  for (const [index, outcome] of bundle.outcomes.entries()) {
    const required = ['task_id', 'matched_case_id', 'date', 'label', 'task_class', 'public', 'accepted', 'quality_score', 'quality_coverage',
      'critical_recall', 'high_priority_false_positives', 'required_gates', 'passed_gates', 'run_ids', 'comparison_group',
      'configuration', 'elapsed_seconds', 'retry_count', 'actual_billed_cost', 'estimated_rate_cost', 'cost_currency'];
    for (const field of required) if (!Object.hasOwn(outcome, field)) fail(`outcomes[${index}].${field} is required.`);
    if (typeof outcome.task_id !== 'string' || !outcome.task_id || taskIds.has(outcome.task_id)) fail(`outcomes[${index}].task_id must be unique.`);
    taskIds.add(outcome.task_id);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(outcome.date)) fail(`outcomes[${index}].date must be YYYY-MM-DD.`);
    if (typeof outcome.public !== 'boolean' || typeof outcome.accepted !== 'boolean') fail(`outcomes[${index}] public and accepted must be booleans.`);
    if (outcome.matched_case_id !== null && (typeof outcome.matched_case_id !== 'string' || !outcome.matched_case_id)) fail(`outcomes[${index}].matched_case_id must be a non-empty string or null.`);
    if (!['one_time_learning', 'steady_state'].includes(outcome.investment_type)) fail(`outcomes[${index}].investment_type must be one_time_learning or steady_state.`);
    for (const field of ['quality_score', 'quality_coverage', 'critical_recall']) {
      const value = outcome[field];
      if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100)) fail(`outcomes[${index}].${field} must be 0–100 or null.`);
    }
    for (const field of ['high_priority_false_positives', 'required_gates', 'passed_gates', 'retry_count']) {
      if (outcome.public === false && outcome[field] === null) continue;
      if (!Number.isInteger(outcome[field]) || outcome[field] < 0) fail(`outcomes[${index}].${field} must be a non-negative integer.`);
    }
    for (const field of ['elapsed_seconds', 'actual_billed_cost', 'estimated_rate_cost']) {
      if (outcome[field] !== null && (typeof outcome[field] !== 'number' || !Number.isFinite(outcome[field]) || outcome[field] < 0)) fail(`outcomes[${index}].${field} must be a non-negative number or null.`);
    }
    if (outcome.cost_currency !== null && typeof outcome.cost_currency !== 'string') fail(`outcomes[${index}].cost_currency must be a string or null.`);
    if (!Array.isArray(outcome.run_ids) || outcome.run_ids.some((id) => !runs.has(id)) || new Set(outcome.run_ids).size !== outcome.run_ids.length) fail(`outcomes[${index}].run_ids references an unknown or duplicate run.`);
    for (const id of outcome.run_ids) {
      if (assignedRuns.has(id)) fail('A run cannot contribute to multiple task outcomes.');
      assignedRuns.add(id);
    }
    if (outcome.passed_gates > outcome.required_gates) fail(`outcomes[${index}] has more passed than required gates.`);
    if (!outcome.configuration || typeof outcome.configuration !== 'object') fail(`outcomes[${index}].configuration is required.`);
    for (const field of ['model', 'effort', 'agent_roles', 'skill_labels', 'skill_strategy', 'topology', 'rubric', 'harness_version', 'tool_state', 'cache_state']) {
      if (!Object.hasOwn(outcome.configuration, field)) fail(`outcomes[${index}].configuration.${field} is required.`);
    }
    if (!Array.isArray(outcome.configuration.agent_roles) || !Array.isArray(outcome.configuration.skill_labels)) fail(`outcomes[${index}].configuration role and skill labels must be arrays.`);
    const config = outcome.configuration;
    for (const field of ['model', 'skill_strategy', 'topology', 'rubric', 'harness_version', 'tool_state', 'cache_state']) {
      if (typeof config[field] !== 'string' || !config[field]) fail('Configuration identity fields must be non-empty strings.');
    }
    if (![...config.agent_roles, ...config.skill_labels].every((label) => typeof label === 'string' && label)) fail('Invalid configuration labels.');
    if (outcome.skill_associations !== undefined && (!Array.isArray(outcome.skill_associations)
      || outcome.skill_associations.some((association) => !association || !config.skill_labels.includes(association.label)
        || !Array.isArray(association.run_ids) || association.run_ids.some((id) => !outcome.run_ids.includes(id))))) {
      fail('Skill associations must link approved labels to run IDs in the same task.');
    }
    const attribution = outcome.skill_exclusive_attribution;
    if (attribution !== undefined) {
      if (!Array.isArray(attribution) || attribution.some((claim) => !claim
        || !config.skill_labels.includes(claim.label) || !outcome.run_ids.includes(claim.run_id)
        || claim.basis !== 'verified_dedicated_run')) fail('Invalid exclusive skill attribution.');
      if (new Set(attribution.map((claim) => claim.run_id)).size !== attribution.length) {
        fail('A measured run cannot be attributed exclusively to more than one skill.');
      }
    }
    if (outcome.observation !== undefined) {
      if (outcome.public) fail('Historical observations require a private outcome.');
      validateSchema(outcome.observation, {
        type: 'object', additionalProperties: false, required: ['source_heading', 'quality_evidence', 'boundary'],
        properties: {
          source_heading: { type: 'string', minLength: 1 },
          quality_evidence: { type: 'string', minLength: 1 },
          boundary: { type: 'string', minLength: 1 },
          context: { type: 'object' },
          context_budget_action: { type: 'string', minLength: 1 },
        },
      });
      for (const [runId, context] of Object.entries(outcome.observation.context ?? {})) {
        if (!outcome.run_ids.includes(runId)) fail('Context counters require a run in the same observation.');
        validateSchema(context, {
          type: 'object', additionalProperties: false,
          properties: Object.fromEntries(['responses', 'first_input', 'peak_input'].map((field) =>
            [field, { type: ['integer', 'null'], minimum: 0 }])),
        });
        if (context.peak_input != null && context.first_input > context.peak_input) fail('First response input exceeds peak input.');
      }
    }
    outcomes.push(outcome);
  }
  return { runs, outcomes, generatedAt: bundle.generated_at ?? null };
}

function runUsage(run) {
  if (!['exclusive_event', 'exclusive_segment'].includes(run.accounting_scope) || !run.included_in_aggregate) return undefined;
  return run.total_tokens;
}

function normalizeCounterSnapshots(runs) {
  const normalized = new Map();
  const counterScopes = new Map();
  for (const [id, entries] of runs) {
    for (const entry of entries.filter((item) => item.counter_scope_id && item.included_in_aggregate)) {
      const scope = entry.counter_scope_id;
      if (counterScopes.has(scope) && counterScopes.get(scope) !== id) {
        fail('A counter scope cannot be split across runs without a reconciled export.');
      }
      counterScopes.set(scope, id);
    }
  }
  for (const [runId, records] of runs) {
    const snapshots = new Map();
    const ordinary = [];
    for (const record of records) {
      if (record.accounting_scope !== 'cumulative_snapshot') {
        ordinary.push(record);
        continue;
      }
      if (!record.counter_scope_id || !(record.ended_at || record.started_at)) {
        ordinary.push({ ...record, accounting_scope: 'unknown', included_in_aggregate: false });
        continue;
      }
      snapshots.set(record.counter_scope_id, [...(snapshots.get(record.counter_scope_id) ?? []), record]);
    }
    const converted = [];
    for (const [scopeId, group] of snapshots) {
      const ordered = [...group].sort((a, b) => (a.ended_at ?? a.started_at).localeCompare(b.ended_at ?? b.started_at));
      let previous = null;
      for (const [index, snapshot] of ordered.entries()) {
        const reset = previous && knownUsageFields.some((field) => snapshot[field] !== null && previous[field] !== null && snapshot[field] < previous[field]);
        const delta = { ...snapshot, accounting_scope: 'exclusive_segment', provider_event_id: `cumulative:${scopeId}:${index}` };
        for (const field of knownUsageFields) {
          if (snapshot[field] === null) delta[field] = null;
          else if (!previous || reset) delta[field] = snapshot[field];
          else delta[field] = previous[field] === null ? null : snapshot[field] - previous[field];
        }
        for (const field of ['actual_billed_cost', 'estimated_rate_cost', 'credits', 'reasoning_tokens']) {
          delta[field] = null;
        }
        converted.push(delta);
        previous = snapshot;
      }
      const hasOrdinaryCounter = ordinary.some((record) => record.counter_scope_id === scopeId
        && ['exclusive_event', 'exclusive_segment'].includes(record.accounting_scope) && record.included_in_aggregate);
      if (hasOrdinaryCounter && converted.some((record) => record.counter_scope_id === scopeId && record.included_in_aggregate)) {
        fail(`Run ${runId} includes both leaf events and cumulative snapshots for counter scope ${scopeId}.`);
      }
    }
    normalized.set(runId, [...ordinary, ...converted]);
  }
  return normalized;
}

function taskUsage(outcome, runs) {
  const records = outcome.run_ids.flatMap((id) => runs.get(id));
  const events = records.filter((record) => runUsage(record) !== undefined);
  const rollups = records.filter((record) => record.accounting_scope === 'inclusive_rollup' && record.included_in_aggregate);
  if (events.length && rollups.length) fail('Select either inclusive usage or leaf events for a task.');
  if (rollups.length > 1) fail('Multiple authoritative rollups for one task.');
  if (records.some((record) => record.accounting_scope === 'unknown')) return null;
  if (rollups.length) return rollups[0].coverage === 'complete_core' ? rollups[0].total_tokens : null;
  if (!events.length || events.some((event) => event.coverage !== 'complete_core'
    || knownUsageFields.some((field) => event[field] === null))) return null;
  return events.reduce((sum, event) => sum + event.total_tokens, 0);
}

function groupedRunTokens(events) {
  const additive = events.filter((event) => runUsage(event) !== undefined);
  if (!additive.length || events.some((event) => event.accounting_scope === 'unknown')
    || additive.some((event) => event.coverage !== 'complete_core'
      || knownUsageFields.some((field) => event[field] === null))) return null;
  return additive.reduce((sum, event) => sum + event.total_tokens, 0);
}

function makeSeries(outcomes, runs, internal) {
  const buckets = new Map();
  const agentAliases = new Map();
  const add = (dimension, label, outcome, tokens, attribution, linkedRuns = null) => {
    const cohort = dimension === 'skill' && label !== 'Shared / unattributed'
      ? (attribution === 'exclusive' ? 'Verified dedicated runs' : 'Linked skill use')
      : internal ? 'Private outcome history' : 'Public outcome history';
    const key = `${dimension}\u0000${label}\u0000${cohort}\u0000${outcome.date}`;
    if (!buckets.has(key)) buckets.set(key, { dimension, label, cohort, date: outcome.date, tokens: 0, tokensKnown: true, accepted: 0, quality: [], coverage: [], attribution, linkedRuns: 0, linkedKnown: true });
    const bucket = buckets.get(key);
    if (tokens === null) bucket.tokensKnown = false;
    else bucket.tokens += tokens;
    if (outcome.accepted) bucket.accepted += 1;
    if (linkedRuns === null) bucket.linkedKnown = false;
    else bucket.linkedRuns += linkedRuns;
    if (outcome.quality_score !== null) bucket.quality.push(outcome.quality_score);
    if (outcome.quality_coverage !== null) bucket.coverage.push(outcome.quality_coverage);
    if (bucket.attribution !== attribution) bucket.attribution = 'shared';
  };
  for (const outcome of outcomes) {
    const tokens = taskUsage(outcome, runs);
    add('overall', internal ? 'All registered tasks' : 'All public tasks', outcome, tokens, tokens === null ? 'unknown' : 'exclusive');
    add('experiment', outcome.label, outcome, tokens, tokens === null ? 'unknown' : 'exclusive');
    add('outcome', outcome.accepted ? 'Accepted' : 'Not accepted', outcome, tokens, tokens === null ? 'unknown' : 'exclusive');
    const taskRuns = outcome.run_ids.flatMap((id) => runs.get(id));
    add('task', outcome.task_class, outcome, tokens, tokens === null ? 'unknown' : 'exclusive');
    add('factory', outcome.configuration.factory_version ?? 'Factory revision unavailable', outcome, tokens, tokens === null ? 'unknown' : 'exclusive');
    for (const [dimension, key] of [['effort', 'reasoning_effort'], ['attempt', 'outcome'], ['agent_instance', 'agent_id']]) {
      for (const value of new Set(taskRuns.map((run) => run[key]))) {
        const selected = taskRuns.filter((run) => run[key] === value);
        if (dimension === 'agent_instance' && !agentAliases.has(value)) agentAliases.set(value, 'Agent ' + (agentAliases.size + 1));
        const label = dimension === 'agent_instance' ? agentAliases.get(value) : value ?? 'Unavailable';
        const measured = groupedRunTokens(selected);
        add(dimension, label, outcome, measured, measured === null ? 'unknown' : 'exclusive');
      }
    }
    for (const role of new Set([...outcome.configuration.agent_roles, ...taskRuns.map((run) => run.role)])) {
      const roleRuns = taskRuns.filter((run) => run.role === role);
      const roleTokens = groupedRunTokens(roleRuns);
      add('agent', role, outcome, roleTokens, roleTokens === null ? 'unknown' : 'exclusive');
    }
    for (const phase of new Set(taskRuns.map((run) => run.phase))) {
      const phaseRuns = taskRuns.filter((run) => run.phase === phase);
      const phaseTokens = groupedRunTokens(phaseRuns);
      add('phase', phase, outcome, phaseTokens, phaseTokens === null ? 'unknown' : 'exclusive');
    }
    for (const model of new Set(taskRuns.map((run) => `${run.model} · ${run.reasoning_effort ?? 'effort unavailable'}`))) {
      const modelRuns = taskRuns.filter((run) => `${run.model} · ${run.reasoning_effort ?? 'effort unavailable'}` === model);
      const modelTokens = groupedRunTokens(modelRuns);
      add('model', model, outcome, modelTokens, modelTokens === null ? 'unknown' : 'exclusive');
    }
    const exclusive = new Map();
    if (tokens !== null) {
      for (const claim of outcome.skill_exclusive_attribution ?? []) {
        const usage = groupedRunTokens(runs.get(claim.run_id));
        if (usage === null) continue;
        const item = exclusive.get(claim.label) ?? { usage: 0, runs: 0 };
        exclusive.set(claim.label, { usage: item.usage + usage, runs: item.runs + 1 });
      }
    }
    const allocated = [...exclusive.values()].reduce((sum, item) => sum + item.usage, 0);
    add('skill', 'Shared / unattributed', outcome, tokens === null ? null : tokens - allocated,
      tokens === null ? 'unknown' : 'shared');
    for (const skill of new Set(outcome.configuration.skill_labels)) {
      const links = outcome.skill_associations?.filter((association) => association.label === skill);
      const measured = exclusive.get(skill);
      add('skill', skill, outcome, measured?.usage ?? null, measured ? 'exclusive' : 'association_only',
        measured?.runs ?? (links?.length ? new Set(links.flatMap((association) => association.run_ids)).size : null));
    }
  }
  const grouped = new Map();
  for (const point of buckets.values()) {
    const id = `${point.dimension}\u0000${point.label}\u0000${point.cohort}`;
    if (!grouped.has(id)) grouped.set(id, { dimension: point.dimension, label: point.label, cohort: point.cohort, comparable: false, points: [] });
    grouped.get(id).points.push({
      date: point.date,
      tokens: !point.tokensKnown ? null : point.tokens,
      accepted_tasks: ['overall', 'experiment', 'outcome', 'task', 'factory'].includes(point.dimension) ? point.accepted : null,
      quality: point.quality.length ? point.quality.reduce((a, b) => a + b, 0) / point.quality.length : null,
      coverage: point.coverage.length ? point.coverage.reduce((a, b) => a + b, 0) / point.coverage.length : null,
      attribution: point.attribution,
      ...(point.dimension === 'skill' && point.label !== 'Shared / unattributed' ? { linked_runs: point.linkedKnown ? point.linkedRuns : null } : {}),
    });
  }
  return [...grouped.values()].sort((a, b) => dimensions.indexOf(a.dimension) - dimensions.indexOf(b.dimension) || a.label.localeCompare(b.label));
}

const comparisonBoundaries = ['provider', 'runtime', 'acceptance_contract', 'rubric', 'harness_version', 'tool_state', 'cache_state'];
const knownComparisonValue = (value) => typeof value === 'string' && value.trim().length > 0
  && !['unknown', 'unrecorded', 'unavailable'].includes(value.trim().toLowerCase());

function countLinkedRetries(records) {
  const scopes = new Map();
  for (const record of records) {
    const key = JSON.stringify([record.experiment_id, record.run_id, record.agent_id, record.phase]);
    if (!scopes.has(key)) scopes.set(key, new Map());
    const attempts = scopes.get(key);
    const started = record.started_at == null ? Infinity : Date.parse(record.started_at);
    const ended = record.ended_at == null ? -Infinity : Date.parse(record.ended_at);
    if (Number.isNaN(started) || Number.isNaN(ended) || (started !== Infinity && ended !== -Infinity && ended < started)) return null;
    const previous = attempts.get(record.attempt);
    attempts.set(record.attempt, {
      earliest: Math.min(started, ended === -Infinity ? Infinity : ended, previous?.earliest ?? Infinity),
      latest: Math.max(ended, started === Infinity ? -Infinity : started, previous?.latest ?? -Infinity),
    });
  }
  let retries = 0;
  for (const attempts of scopes.values()) {
    let latest = -Infinity;
    for (let ordinal = 1; ordinal <= attempts.size; ordinal++) {
      const attempt = attempts.get(ordinal);
      if (!attempt || latest > attempt.earliest) return null;
      latest = Math.max(latest, attempt.latest);
    }
    retries += attempts.size - 1;
  }
  return retries;
}

function completeComparison(task, runs) {
  const config = task.configuration;
  if (task.attempt_coverage !== 'complete' || !Number.isSafeInteger(task.retry_count)
    || !knownComparisonValue(config.model) || !knownComparisonValue(config.effort)
    || !comparisonBoundaries.every((field) => knownComparisonValue(config[field]))
    || taskUsage(task, runs) === null) return false;
  const records = task.run_ids.flatMap((id) => runs.get(id));
  // The existing rollup contract has no independently verifiable retry inventory.
  const rollup = records.length === 1 && records[0].accounting_scope === 'inclusive_rollup';
  if (rollup) {
    if (task.retry_count !== 0 || (records[0].attempt ?? 1) !== 1) return false;
  } else if (records.some((record) => runUsage(record) === undefined)
    || countLinkedRetries(records) !== task.retry_count) return false;
  return records.every((record) => knownUsageFields.every((field) => Number.isSafeInteger(record[field]) && record[field] >= 0)
      && record.cached_input_tokens + record.uncached_input_tokens === record.input_tokens
      && record.input_tokens + record.output_tokens === record.total_tokens);
}

function perAcceptedUsage(sample, runs, field) {
  const values = sample.flatMap((task) => {
    const records = task.run_ids.flatMap((id) => runs.get(id));
    return records.filter((record) => runUsage(record) !== undefined
      || (record.accounting_scope === 'inclusive_rollup' && record.included_in_aggregate)).map((record) => record[field]);
  });
  return values.length && values.every((value) => Number.isSafeInteger(value) && value >= 0)
    ? values.reduce((sum, value) => sum + value, 0) / sample.length : null;
}

const verifiedRateAtRun = (record) => record.cost_basis === 'api_equivalent_rate'
  && knownComparisonValue(record.rates_source) && Number.isFinite(Date.parse(record.rates_effective_date))
  && Number.isFinite(Date.parse(record.started_at)) && Date.parse(record.rates_effective_date) <= Date.parse(record.started_at);

function comparisonCost(sample, runs, field, currency) {
  if (!/^[A-Z]{3}$/.test(currency ?? '')) return null;
  const estimated = field === 'estimated_rate_cost';
  const basis = estimated ? 'api_equivalent_rate' : 'provider_reported_bill';
  const amounts = sample.map((task) => {
    const records = task.run_ids.flatMap((id) => runs.get(id));
    if (records.some((record) => record.cost_currency !== currency || record.cost_basis !== basis
      || !Number.isFinite(record[field]) || record[field] < 0
      || (estimated && !verifiedRateAtRun(record)))) return null;
    const total = records.reduce((sum, record) => sum + record[field], 0);
    return task[field] !== null && Math.abs(total - task[field]) <= Number.EPSILON * Math.max(1, total) * records.length
      ? total : null;
  });
  return amounts.every((value) => value !== null) ? amounts.reduce((sum, value) => sum + value, 0) / sample.length : null;
}

function makeComparisons(outcomes, runs, savings = []) {
  const cohorts = new Map();
  for (const outcome of outcomes) {
    if (!outcome.comparison_group) continue;
    const key = `${outcome.task_class}\u0000${outcome.comparison_group}`;
    if (!cohorts.has(key)) cohorts.set(key, []);
    cohorts.get(key).push(outcome);
  }
  const results = [];
  for (const [key, tasks] of cohorts) {
    const taskClass = key.split('\u0000')[0];
    const byCandidate = new Map();
    for (const task of tasks) {
      const config = task.configuration;
      const name = `${config.factory_version ?? 'Factory revision unavailable'} · ${config.skill_version ?? 'Skill revision unavailable'} · ${config.model} · ${config.effort ?? 'effort unavailable'} · ${config.topology} · ${config.skill_strategy} · ${[...config.agent_roles].sort().join(', ')} · ${[...config.skill_labels].sort().join(', ')}`;
      if (!byCandidate.has(name)) byCandidate.set(name, []);
      byCandidate.get(name).push(task);
    }
    if (byCandidate.size < 2) continue;
    const marked = [...byCandidate.entries()].filter(([, sample]) => sample.every((task) => task.comparison_reference === true));
    if (marked.length > 1) fail('Comparison cohort has multiple designated reference configurations.');
    const [referenceCandidate, reference] = marked[0] ?? [...byCandidate.entries()][0];
    const allMatched = [...byCandidate.values()].every((sample) => sample.length === reference.length
      && sample.every((task) => task.matched_case_id !== null)
      && new Set(sample.map((task) => task.matched_case_id)).size === sample.length
      && sample.every((task) => reference.some((base) => base.matched_case_id === task.matched_case_id)));
    const compatible = (task, base) => base && task.required_gates === base.required_gates
      && comparisonBoundaries.every((field) => knownComparisonValue(task.configuration[field])
        && task.configuration[field] === base.configuration[field]);
    const referenceCoherent = reference.every((task) => compatible(task, reference[0]));
    const refQuality = referenceCoherent && reference.every((task) => task.accepted && task.required_gates > 0 && task.passed_gates === task.required_gates
      && task.quality_score !== null && task.quality_score >= 95 && task.quality_coverage === 100
      && task.critical_recall !== null);
    const cohortResults = [];
    for (const [candidate, sample] of byCandidate) {
      const completeUsage = sample.every((task) => completeComparison(task, runs)) && reference.every((task) => completeComparison(task, runs));
      const pairs = sample.map((task) => [task, reference.find((base) => base.matched_case_id === task.matched_case_id)]);
      const sameGates = pairs.every(([task, base]) => compatible(task, base)
        && task.task_complexity === base.task_complexity);
      const qualityEquivalent = candidate !== referenceCandidate && allMatched && refQuality && sameGates
        && pairs.every(([task, base]) => task && base && task.accepted && task.passed_gates === task.required_gates
          && task.quality_score !== null && task.quality_score >= 95 && task.quality_score >= base.quality_score
          && task.quality_coverage === 100 && task.critical_recall !== null && task.critical_recall >= base.critical_recall
          && task.high_priority_false_positives !== null && base.high_priority_false_positives !== null
          && task.high_priority_false_positives <= base.high_priority_false_positives);
      const sizesMatch = allMatched && sample.length === reference.length;
      const eligible = marked.length === 1 && (candidate === referenceCandidate ? refQuality && allMatched : qualityEquivalent) && sizesMatch && sample.length >= 2 && completeUsage;
      const verdict = eligible ? 'eligible' : 'insufficient evidence';
      const tokenValues = sample.map((task) => taskUsage(task, runs));
      const currencies = new Set(sample.map((task) => task.cost_currency));
      const currency = currencies.size === 1 ? [...currencies][0] : null;
      const actualCost = eligible ? comparisonCost(sample, runs, 'actual_billed_cost', currency) : null;
      const estimatedCost = eligible ? comparisonCost(sample, runs, 'estimated_rate_cost', currency) : null;
      cohortResults.push({
        task_class: taskClass,
        candidate,
        sample_size: sample.length,
        quality_equivalent: qualityEquivalent && sizesMatch,
        coverage_percent: sample.length ? sample.reduce((sum, task) => sum + (task.quality_coverage ?? 0), 0) / sample.length : null,
        tokens_per_accepted_task: eligible ? tokenValues.reduce((a, b) => a + b, 0) / sample.length : null,
        actual_cost_per_accepted_task: actualCost,
        estimated_cost_per_accepted_task: estimatedCost,
        ...(estimatedCost !== null && { estimated_rate_evidence: true }),
        cost_currency: actualCost !== null || estimatedCost !== null ? [...currencies][0] : null,
        cost_basis: actualCost !== null ? 'actual billed cost; rate estimate reported separately' : estimatedCost !== null ? 'rate estimate only; not an actual bill' : 'cost unavailable',
        ...(eligible && {
          cached_input_per_accepted_task: perAcceptedUsage(sample, runs, 'cached_input_tokens'),
          uncached_input_per_accepted_task: perAcceptedUsage(sample, runs, 'uncached_input_tokens'),
        }),
        elapsed_seconds: eligible && sample.every((task) => task.elapsed_seconds !== null) ? sample.reduce((sum, task) => sum + task.elapsed_seconds, 0) / sample.length : null,
        retries: eligible && sample.every((task) => task.retry_count !== null) ? sample.reduce((sum, task) => sum + task.retry_count, 0) : null,
        verdict,
        reason: verdict === 'eligible' ? 'Matched cohort meets the current quality and usage gates; compare cost and tokens before retaining a task-specific recommendation.' : 'Matched sample, quality, coverage or exclusive usage evidence is incomplete.',
      });
    }
    const eligible = cohortResults.filter((entry) => entry.verdict === 'eligible');
    if (marked.length === 1 && eligible.length === 2 && byCandidate.size === 2
      && tasks.every((task) => task.investment_type === 'steady_state')) {
      const base = eligible.find((entry) => entry.candidate === referenceCandidate);
      const variant = eligible.find((entry) => entry.candidate !== referenceCandidate);
      if (base && variant && base.tokens_per_accepted_task > variant.tokens_per_accepted_task) savings.push({
        group: tasks[0].comparison_group,
        realised: reference.reduce((sum, task) => sum + taskUsage(task, runs), 0)
          - byCandidate.get(variant.candidate).reduce((sum, task) => sum + taskUsage(task, runs), 0),
        perTask: base.tokens_per_accepted_task - variant.tokens_per_accepted_task,
      });
    }
    if (eligible.length === 1) {
      // A reference alone does not supply a comparison.
      delete eligible[0].estimated_rate_evidence;
      Object.assign(eligible[0], {
        tokens_per_accepted_task: null, cached_input_per_accepted_task: null, uncached_input_per_accepted_task: null,
        actual_cost_per_accepted_task: null, estimated_cost_per_accepted_task: null, cost_currency: null,
        cost_basis: 'cost unavailable', elapsed_seconds: null, retries: null, verdict: 'insufficient evidence',
        reason: 'No other configuration met the matched quality and usage gates.',
      });
    }
    if (eligible.length > 1) {
      const useCost = eligible.every((entry) => entry.actual_cost_per_accepted_task !== null && entry.cost_currency)
        && new Set(eligible.map((entry) => entry.cost_currency)).size === 1;
      const dimensionsFor = (entry) => [
        ...(useCost ? [entry.actual_cost_per_accepted_task] : []),
        entry.tokens_per_accepted_task,
        entry.elapsed_seconds,
        entry.retries,
      ];
      for (const entry of eligible) {
        const metrics = dimensionsFor(entry);
        const dominated = eligible.some((other) => {
          const alternate = dimensionsFor(other);
          return other !== entry && metrics.every((value, index) =>
            value !== null && alternate[index] !== null && alternate[index] <= value)
            && metrics.some((value, index) => alternate[index] < value);
        });
        if (!dominated) entry.verdict = 'non-dominated';
      }
    }
    results.push(...cohortResults);
  }
  return results;
}

function projectUpstream(bundle, schema, runSchema, { internal = false } = {}) {
  const { runs: importedRuns, outcomes: allOutcomes, generatedAt } = validateUpstreamBundle(bundle, runSchema);
  const runs = normalizeCounterSnapshots(importedRuns);
  const outcomes = allOutcomes.filter((outcome) => outcome.public === !internal);
  const publicRunIds = new Set(outcomes.flatMap((outcome) => outcome.run_ids));
  const mappedRuns = new Map([...runs.entries()].filter(([runId]) => publicRunIds.has(runId)));
  const uniqueEvents = new Set();
  for (const events of mappedRuns.values()) for (const run of events) {
    if (run.provider_event_id && uniqueEvents.has(run.provider_event_id)) fail('Provider event IDs must be unique across additive telemetry records.');
    if (run.provider_event_id) uniqueEvents.add(run.provider_event_id);
  }
  const measured = [...mappedRuns.values()].flat();
  const runIdsWithUnknownUsage = new Set(measured.filter((run) => run.accounting_scope === 'unknown').map((run) => run.run_id));
  const completeRuns = measured.filter((run) => run.coverage === 'complete_core' && knownUsageFields.every((field) => run[field] !== null));
  const usageCoverage = measured.length ? (completeRuns.length / measured.length) * 100 : null;
  const acceptedOutcomes = outcomes.filter((outcome) => outcome.accepted);
  const taskTokens = outcomes.map((outcome) => taskUsage(outcome, runs));
  const fullyKnown = outcomes.length > 0 && taskTokens.every((tokens) => tokens !== null);
  const tokenSumFor = (kind) => {
    const selected = outcomes.map((task) => ({ task, tokens: taskUsage(task, runs) })).filter(({ task }) => task.investment_type === kind);
    return selected.length && selected.every(({ tokens }) => tokens !== null)
      ? selected.reduce((sum, entry) => sum + entry.tokens, 0) : null;
  };
  const additive = measured.filter((run) => ['exclusive_event', 'exclusive_segment'].includes(run.accounting_scope) && run.included_in_aggregate);
  const componentTotals = fullyKnown && !runIdsWithUnknownUsage.size && additive.length > 0
    && measured.every((run) => run.accounting_scope !== 'inclusive_rollup' || !run.included_in_aggregate);
  const verifiedCredits = componentTotals && additive.every((run) =>
    run.credits !== null && run.cost_basis === 'provider_reported_credits');
  const costBasisComplete = additive.every((run) => !!run.cost_currency && !!run.cost_basis);
  const costBasis = new Set(additive.map((run) => run.cost_basis));
  const actualCosts = additive.map((run) => run.actual_billed_cost);
  const estimateCosts = additive.map((run) => run.estimated_rate_cost);
  const verifiedEstimates = componentTotals && measured.length === additive.length && costBasisComplete
    && additive.every(verifiedRateAtRun) && estimateCosts.every((value) => value !== null);
  const currencies = new Set(additive.map((run) => run.cost_currency).filter(Boolean));
  const acceptedDurations = acceptedOutcomes.map((task) => task.elapsed_seconds).filter((value) => value !== null);
  const sortedDurations = acceptedDurations.toSorted((a, b) => a - b);
  const medianDuration = sortedDurations.length
    ? (sortedDurations.length % 2 ? sortedDurations[(sortedDurations.length - 1) / 2] : (sortedDurations[sortedDurations.length / 2 - 1] + sortedDurations[sortedDurations.length / 2]) / 2)
    : null;
  const savings = [];
  const comparisons = makeComparisons(outcomes, runs, savings);
  const learning = outcomes.filter((task) => task.investment_type === 'one_time_learning');
  const linked = savings.length === 1 && learning.length > 0
    && learning.every((task) => task.learning_comparison_group === savings[0].group && completeComparison(task, runs));
  const investment = tokenSumFor('one_time_learning');
  const breakEven = linked && investment !== null && savings[0].perTask > 0
    ? Math.ceil(investment / savings[0].perTask) : null;
  const projection = {
    schema_version: '1.0.0',
    methodology_version: '1.0.0',
    generated_at: generatedAt,
    scope: internal ? 'Private registered factory observations. Usage remains per stream when inclusion is unverified.' : outcomes.length ? 'Public, validated, sanitised task outcomes from the supplied v1.1.0 export.' : 'No public task outcomes were marked safe to publish.',
    measurement: {
      registered_agents: new Set(measured.map((run) => run.agent_id)).size,
      registered_runs: measured.length,
      usage_coverage_percent: usageCoverage,
      accepted_tasks: acceptedOutcomes.length,
      total_tokens: fullyKnown ? taskTokens.reduce((sum, value) => sum + value, 0) : null,
      cached_input_tokens: componentTotals && additive.every((run) => run.cached_input_tokens !== null) ? additive.reduce((sum, run) => sum + run.cached_input_tokens, 0) : null,
      uncached_input_tokens: componentTotals && additive.every((run) => run.uncached_input_tokens !== null) ? additive.reduce((sum, run) => sum + run.uncached_input_tokens, 0) : null,
      output_tokens: componentTotals && additive.every((run) => run.output_tokens !== null) ? additive.reduce((sum, run) => sum + run.output_tokens, 0) : null,
      reasoning_tokens: componentTotals && additive.every((run) => run.reasoning_tokens !== null)
        ? additive.reduce((sum, run) => sum + run.reasoning_tokens, 0) : null,
      retries: outcomes.length && outcomes.every((task) => task.retry_count !== null) ? outcomes.reduce((sum, task) => sum + task.retry_count, 0) : null,
      rework_seconds: outcomes.length && outcomes.every((task) => Number.isFinite(task.rework_seconds) && task.rework_seconds >= 0)
        ? outcomes.reduce((sum, task) => sum + task.rework_seconds, 0) : null,
      provider_credits: verifiedCredits ? additive.reduce((sum, run) => sum + run.credits, 0) : null,
      actual_billed_cost: componentTotals && costBasisComplete && costBasis.size === 1 && actualCosts.every((value) => value !== null) && currencies.size === 1 ? actualCosts.reduce((sum, value) => sum + value, 0) : null,
      estimated_rate_cost: verifiedEstimates && currencies.size === 1 ? estimateCosts.reduce((sum, value) => sum + value, 0) : null,
      ...(verifiedEstimates && currencies.size === 1 && { rate_evidence_runs: additive.length }),
      cost_currency: currencies.size === 1 ? [...currencies][0] : null,
      median_seconds_to_acceptance: medianDuration,
      quality_gate_rate_percent: outcomes.length ? (outcomes.filter((task) => task.required_gates > 0 && task.passed_gates === task.required_gates).length / outcomes.length) * 100 : null,
    },
    learning_roi: {
      one_time_learning_tokens: investment,
      steady_state_tokens: tokenSumFor('steady_state'),
      comparable_savings_tokens: savings.length === 1 ? savings[0].realised : null,
      break_even_accepted_tasks: breakEven,
      verdict: savings.length === 1 ? 'Observed matched comparison; future savings remain unproven' : 'insufficient evidence',
    },
    series: makeSeries(outcomes, runs, internal),
    comparisons,
    experiments: outcomes.map((task) => ({ date: task.date, label: task.label, task_class: task.task_class, status: task.accepted ? 'accepted' : 'incomplete', result: task.accepted ? 'Accepted outcome; see the benchmark comparison for evidence and scope.' : 'No accepted outcome recorded.' })),
    limitations: internal ? ['Incomplete participant or inclusion evidence prevents end-to-end accounting. Review observed windows individually.', 'Approval-service usage, attributable bills and provider credits are unavailable from native rollouts.'] : outcomes.length ? ['Private run IDs, agent IDs, paths, prompts and tool traces are excluded from this projection.', 'Shared skill labels are association counts and do not receive measured token attribution.'] : ['No provider usage counters or public outcomes are present in this export.', 'No matched quality-equivalent configuration has been established.', 'Shared skill use is not attributed as measured token consumption.'],
  };
  return validPublicProjection(projection, schema);
}

function escapeJsonForHtml(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (char) => ({ '<': '\\u003c', '>': '\\u003e', '&': '\\u0026', '\u2028': '\\u2028', '\u2029': '\\u2029' })[char]);
}

function escapeText(value) {
  return String(value ?? 'Unavailable').replace(/[&<>"']/g, (character) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

const formatCount = new Intl.NumberFormat('en-GB');

function reportCells(cells) {
  return cells.map((cell) => '<td>' + escapeText(typeof cell === 'number' ? formatCount.format(cell) : cell) + '</td>').join('');
}

function renderHistory({ runs, outcomes }, registered = false) {
  const observations = outcomes.filter((outcome) => outcome.observation);
  const entries = observations.map((outcome) => {
    const observation = outcome.observation;
    const heading = escapeText(outcome.label);
    const rows = outcome.run_ids.flatMap((id) => runs.get(id)).map((run) => {
      const context = observation.context?.[run.run_id];
      return '<tr><th scope="row">' + escapeText(run.role) + '</th>' + reportCells([
        run.phase, run.model, run.reasoning_effort, run.attempt, run.outcome, run.started_at, run.ended_at, run.elapsed_seconds,
        run.total_tokens, run.input_tokens, run.cached_input_tokens, run.uncached_input_tokens,
        run.output_tokens, run.reasoning_tokens, run.tool_calls, context?.responses, context?.first_input,
        context?.peak_input, run.missing_reason,
      ]) + '</tr>';
    }).join('');
    return `<details><summary>${heading}</summary>
<p>${escapeText(outcome.date)} · ${escapeText(outcome.task_class)}</p>
<p><strong>Factory revision and evidence</strong> ${escapeText(outcome.configuration.factory_version)}. ${escapeText(observation.quality_evidence)}</p>
<p><strong>Measurement boundary</strong> ${escapeText(observation.boundary)}</p>
<p class="muted">${registered ? "Observation" : "Ledger entry"} “${escapeText(observation.source_heading)}”</p>
${observation.context_budget_action ? `<p>${escapeText(observation.context_budget_action)}</p>` : ""}
<div class="scroll" tabindex="0" role="region" aria-label="${heading} usage"><table><caption>Reported usage windows</caption><thead><tr><th>Stream</th><th>Phase</th><th>Model</th><th>Effort</th><th>Attempt</th><th>Status</th><th>Start UTC</th><th>Cutoff UTC</th><th>Elapsed seconds</th><th>Total</th><th>Input</th><th>Cached</th><th>Uncached</th><th>Output</th><th>Reasoning</th><th>Tool calls</th><th>Responses</th><th>First input</th><th>Peak input</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }).join('');
  return `<section class="panel"><h2>${registered ? "Registered task observations" : "Historical observations"}</h2><p>${observations.length} task records ${registered ? "from the private exchange." : "from the tracked benchmark ledger."} Usage windows can overlap. The table shows each boundary as reported and does not sum across tasks or streams. Dedicated factory learning appears as its own phase where measured. Attribution for embedded learning and maintenance is unavailable.</p>${entries}</section>`;
}

function renderRuntime(capture) {
  if (!capture) return '';
  const rows = capture.streams.map((stream) => {
    const cells = [stream.label, stream.parent, stream.response_count, stream.turn_count, stream.tool_calls, stream.input_per_response?.first,
      stream.input_per_response?.maximum, stream.usage.input_tokens,
      stream.usage.cached_input_tokens, stream.uncached_input_tokens, stream.usage.output_tokens,
      stream.usage.reasoning_output_tokens, stream.usage.total_tokens, stream.cutoff, stream.gaps.join(' ') || 'Reconciled to turn counters'];
    return '<tr>' + reportCells(cells) + '</tr>';
  }).join('');
  return '<section class="panel"><h2>Private runtime capture</h2><p>' + escapeText(capture.aggregate_reason)
    + '</p><div class="scroll" tabindex="0" role="region" aria-label="Provider stream counters"><table><caption>Observed streams at their individual cutoffs</caption>'
    + '<thead><tr><th>Stream</th><th>Parent</th><th>Responses</th><th>Turns</th><th>Tool calls</th><th>First input</th><th>Peak input</th><th>Input</th><th>Cached</th><th>Uncached</th><th>Output</th><th>Reasoning</th><th>Total</th><th>Cutoff UTC</th><th>Coverage</th></tr></thead><tbody>'
    + rows + '</tbody></table></div></section>';
}

function readCanonical(store, evidence) {
  const outcomes = new Map();
  for (const outcome of evidence?.outcomes ?? []) {
    const key = outcome.canonical_execution_id;
    if (!key || !/^[a-f0-9]{64}$/.test(key) || outcome.public || !outcome.observation || outcomes.has(key)) {
      fail('Canonical quality evidence requires one private closeout outcome per execution ID.');
    }
    outcomes.set(key, outcome);
  }
  const comparisons = { outcomes: [], runs: new Map() };
  const schema = readJson(path.join(root, 'schemas/factory-execution-v1.0.0.schema.json'));
  const executionIds = new Set();
  const requestIds = new Set();
  const files = [...canonicalFiles(path.join(store, 'prompts'))].sort().reverse();
  const rates = loadRateCards(store);
  const observations = files.map((file) => {
    const value = privateFile(file);
    validateSchema(value, schema);
    if (!Number.isFinite(Date.parse(value.started_at))) fail('Invalid canonical UTC start.');
    if (executionIds.has(value.id)) fail('Duplicate canonical execution identity.');
    executionIds.add(value.id);
    const outcome = outcomes.get(value.id);
    if (outcome) outcomes.delete(value.id);
    const accounting = reconcileCanonical(value, outcome?.canonical_inclusion);
    const skills = outcome?.configuration.skill_labels ?? [];
    const allocations = reviewedAllocations(value, outcome?.canonical_attribution, skills);
    const inclusive = accounting.get(value.id).inclusive;
    const knownConfiguration = outcome && ['rubric', 'harness_version', 'tool_state', 'cache_state']
      .every((field) => !['unknown', 'unrecorded', 'unavailable'].includes(outcome.configuration[field].toLowerCase()));
    if (outcome?.comparison_group && knownConfiguration) {
      comparisons.outcomes.push({ ...outcome, run_ids: [value.id],
        actual_billed_cost: null, estimated_rate_cost: null, cost_currency: null });
      comparisons.runs.set(value.id, [{
        accounting_scope: 'inclusive_rollup', included_in_aggregate: true,
        coverage: inclusive ? 'complete_core' : 'unavailable', total_tokens: inclusive?.total_tokens ?? null,
        input_tokens: inclusive?.input_tokens ?? null, output_tokens: inclusive?.output_tokens ?? null,
        cached_input_tokens: inclusive?.cached_input_tokens ?? null,
        uncached_input_tokens: inclusive && Number.isSafeInteger(inclusive.input_tokens)
          && Number.isSafeInteger(inclusive.cached_input_tokens) ? inclusive.input_tokens - inclusive.cached_input_tokens : null,
      }]);
    }
    const nodes = [value, ...value.delegates];
    const depths = new Map([[value.id, 0]]);
    const streams = nodes.map((node) => {
      if (node !== value) {
        if (depths.has(node.id) || !depths.has(node.parent_id)) fail('Invalid canonical delegate parent.');
        depths.set(node.id, depths.get(node.parent_id) + 1);
      }
      for (const request of node.requests) {
        if (requestIds.has(request.id) || request.parent_id !== node.id) fail('Duplicate or misplaced canonical request.');
        requestIds.add(request.id);
      }
      const estimates = node.requests.map((request) => estimateRequest(request, rates));
      const currency = estimates[0]?.currency;
      const priced = !!currency && estimates.every((estimate) => estimate?.currency === currency);
      const input = node.requests.map((request) => request.usage.input_tokens);
      const numeric = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;
      const inputTotal = numeric(node.own_usage?.input_tokens);
      const cachedTotal = numeric(node.own_usage?.cached_input_tokens);
      const uncached = inputTotal !== null && cachedTotal !== null ? numeric(inputTotal - cachedTotal) : null;
      const runtimeLabel = (value) => typeof value === 'string' && /^[\w.:-]{1,180}$/.test(value) ? value : 'Unavailable';
      const cells = [
        node === value ? 'Owner prompt' : 'Delegate, depth ' + depths.get(node.id),
        runtimeLabel(node.outcome),
        runtimeLabel(node.configured_model), runtimeLabel(node.configured_effort),
        node.requests.length || 'Unavailable', node.tools.length || 'Unavailable',
        numeric(input[0]), input.length && input.every((amount) => numeric(amount) !== null) ? Math.max(...input) : null,
        inputTotal, cachedTotal, uncached,
        ...['output_tokens', 'reasoning_output_tokens', 'total_tokens']
          .map((field) => numeric(node.own_usage?.[field])),
        runtimeLabel(node.coverage.responses),
        priced ? currency + ' ' + estimates.reduce((sum, estimate) => sum + estimate.amount, 0).toFixed(6) : 'Unavailable',
        'Unavailable', 'Unavailable',
      ].map((cell) => cell ?? 'Unavailable');
      const breakdown = promptBreakdown({
        requests: node.requests, tools: node.tools, skills: node === value ? skills : [],
        allocations: allocations.get(node.id), exclusiveTokens: accounting.get(node.id).exclusive?.total_tokens ?? null,
      });
      return { cells, breakdown, id: node.id, parent: node.parent_id, filters: {
        model: cells[2], effort: cells[3], role: cells[0], lifecycle: cells[1],
        task: outcome?.task_class, revision: outcome?.configuration.factory_version,
        attempt: Number.isSafeInteger(node.attempt) ? String(node.attempt) : null,
        quality: outcome ? (outcome.accepted ? 'Accepted' : 'Rejected') : null,
        skill: breakdown.skills.map(({ name }) => name).join(' '),
        tool: node.tools.map(({ category, name }) => [category, name].map(runtimeLabel).join(' ')).join(' '),
        cost: cells[15], coverage: cells[14],
      } };
    });
    const quality = outcome ? {
      label: outcome.accepted ? 'Accepted' : 'Rejected', passed: outcome.passed_gates,
      required: outcome.required_gates, task: outcome.task_class, revision: outcome.configuration.factory_version,
      score: outcome.quality_score, evidence: outcome.observation.quality_evidence,
    } : null;
    return { label: value.id.slice(0, 12), started_at: new Date(value.started_at).toISOString(),
      streams, quality, inclusive: inclusive?.total_tokens ?? null, report: {
        version: '1.0.0', id: value.id, started: value.started_at, finished: value.finished_at,
        cutoff: value.coverage.cutoff ?? null, inclusive: inclusive ?? null,
        streams: streams.map(({ id, parent, breakdown, filters }) => ({
          id, parent, role: filters.role, model: filters.model, effort: filters.effort,
          outcome: filters.lifecycle, coverage: filters.coverage, usage: accounting.get(id).exclusive, ...breakdown,
        })),
      } };
  });
  if (outcomes.size) fail('Canonical quality evidence references an execution missing from the selected store.');
  return { observations, comparisons: makeComparisons(comparisons.outcomes, comparisons.runs) };
}

function renderBreakdown(stream) {
  const { promptTokens, unallocatedTokens, skills, tools } = stream.breakdown;
  const rows = [
    ['Prompt', 'Verified prompt-only requests', 'Unavailable', 'Unavailable', promptTokens],
    ...skills.map(({ name, tokens }) => ['Skill', name, 'Unavailable', 'Unavailable', tokens]),
    ...tools.map(({ name, category, invocations, durationMs, tokens }) =>
      ['Tool', name === category ? name : category + ' · ' + name, invocations, durationMs, tokens]),
    ['Unallocated', 'Remaining model requests', 'Unavailable', 'Unavailable', unallocatedTokens],
  ];
  return `<div class="scroll" tabindex="0" role="region" aria-label="Scrollable stream attribution" data-canonical-breakdown="${escapeText(stream.id)}">
<table><caption>${escapeText(stream.cells[0])} · ${escapeText(stream.id.slice(0, 12))}</caption>
<thead><tr><th scope="col">Category</th><th scope="col">Activity</th><th scope="col">Invocations</th><th scope="col">Duration (ms)</th><th scope="col">Allocated tokens</th></tr></thead>
<tbody>${rows.map((row) => '<tr>' + reportCells(row.map((cell) => cell ?? 'Unavailable')) + '</tr>').join('')}</tbody></table></div>`;
}

function renderCanonical(canonical) {
  if (!canonical) return '';
  const { observations, comparisons } = canonical;
  const filters = new Map([['model', 'Configured model'], ['effort', 'Configured effort'], ['role', 'Stream role'],
    ['lifecycle', 'Lifecycle'], ['task', 'Task class'], ['revision', 'Factory revision'], ['attempt', 'Attempt'],
    ['quality', 'Acceptance'], ['skill', 'Associated skill'], ['tool', 'Tool or category'], ['cost', 'API estimate'],
    ['coverage', 'Response coverage']]);
  const entries = observations.map(({ label, started_at, streams, quality, inclusive, reportHref }) => `<details data-canonical-date="${escapeText(started_at.slice(0, 10))}">
<summary>${escapeText(started_at)} · ${escapeText(label)}</summary>
${reportHref ? `<p><a href="${escapeText(reportHref)}" download>Download prompt telemetry JSON</a></p>` : ''}
<p>Inclusive tokens ${escapeText(inclusive ?? 'Unavailable')}. Acceptance ${escapeText(quality?.label ?? 'Unavailable')}.${quality
    ? ' ' + escapeText([quality.task, quality.revision, 'Gates ' + (quality.passed ?? 'unknown') + '/' + (quality.required ?? 'unknown'),
      'Quality ' + (quality.score ?? 'unavailable')].filter(Boolean).join(' · ')) : ''}</p>
${quality ? '<p>' + escapeText(quality.evidence) + '</p>' : ''}
<div class="scroll" tabindex="0" role="region" aria-label="Canonical prompt usage"><table><caption>Exclusive native usage at observed boundaries</caption>
<thead><tr><th>Stream</th><th>Lifecycle</th><th>Configured model</th><th>Configured effort</th><th>Responses</th><th>Tool items</th><th>First input</th><th>Peak input</th><th>Input</th><th>Cached</th><th>Uncached</th><th>Output</th><th>Reasoning</th><th>Total</th><th>Coverage</th><th>API equivalent</th><th>Credits</th><th>Actual charge</th></tr></thead>
<tbody>${streams.map(({ id, cells, filters: values }) => '<tr data-canonical-stream="' + escapeText(id) + '" ' + [...filters.keys()].map((key) =>
    `data-filter-${key}="${escapeText(values[key] || 'Unavailable')}"`).join(' ') + '>' + reportCells(cells) + '</tr>').join('')}</tbody></table></div>
${streams.map(renderBreakdown).join('')}</details>`).join('');
  const compared = comparisons.map((entry) => '<tr>' + reportCells([entry.task_class, entry.candidate, entry.sample_size,
    entry.quality_equivalent ? 'Yes' : 'No', entry.tokens_per_accepted_task ?? 'Unavailable', entry.verdict]) + '</tr>').join('');
  return `<section class="panel" id="canonical-prompts"><h2>Canonical prompt observations</h2>
<p>Each prompt has its own report. Allocations require reviewed model-request evidence. Skills and tools without an allocation can still have observed activity. Canonical windows are non-additive with legacy observations.</p>
<div class="controls"><label>From date<input id="canonical-from" type="date"></label>
<label>To date<input id="canonical-to" type="date"></label>
<label>Filter by<select id="canonical-field">${[...filters].map(([field, title]) =>
    `<option value="${field}">${title}</option>`).join('')}</select></label>
<label>Contains<input id="canonical-query" type="search"></label></div>
<p id="canonical-count" role="status">${observations.length} prompts</p>${entries}
<div class="scroll" tabindex="0" role="region" aria-label="Canonical configuration comparison"><table>
<caption>Canonical matched configuration evidence</caption><thead><tr><th>Task class</th><th>Candidate</th><th>Samples</th><th>Quality equivalent</th>
<th>Tokens / accepted task</th><th>Verdict</th></tr></thead><tbody>${compared}</tbody></table></div>
${compared ? '' : '<p>No verified matched evidence.</p>'}</section>`;
}

const canonicalFilterScript = `(() => {
  const panel = document.getElementById('canonical-prompts');
  if (!panel) return;
  const [from, to, field, query] = ['from', 'to', 'field', 'query'].map((id) => document.getElementById('canonical-' + id));
  const records = [...panel.querySelectorAll('[data-canonical-date]')];
  function filter() {
    let shown = 0;
    const term = query.value.trim().toLowerCase();
    for (const record of records) {
      const date = record.dataset.canonicalDate;
      let matches = false;
      const breakdowns = new Map([...record.querySelectorAll('[data-canonical-breakdown]')]
        .map((detail) => [detail.dataset.canonicalBreakdown, detail]));
      for (const row of record.querySelectorAll('[data-canonical-stream]')) {
        row.hidden = !(row.getAttribute('data-filter-' + field.value) ?? '').toLowerCase().includes(term);
        const detail = breakdowns.get(row.dataset.canonicalStream);
        if (detail) detail.hidden = row.hidden;
        if (!row.hidden) matches = true;
      }
      record.hidden = !matches || Boolean(from.value && date < from.value) || Boolean(to.value && date > to.value);
      if (!record.hidden) shown += 1;
    }
    document.getElementById('canonical-count').textContent = shown + ' of ' + records.length + ' prompts';
  }
  for (const control of [from, to, field, query]) control.addEventListener('input', filter);
})();`;

export function renderDashboard(projection, schema, capture, history, registered, canonical) {
  const embedded = escapeJsonForHtml(projection);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>Software Factory · Token and outcome analytics</title><style>
:root{color-scheme:light dark;--bg:#f7f8fa;--panel:#fff;--ink:#17212e;--muted:#526274;--line:#d5dde5;--accent:#087365;--focus:#c34824}@media(prefers-color-scheme:dark){:root{--bg:#111820;--panel:#19232e;--ink:#f0f4f7;--muted:#b4c1cd;--line:#3c4b59;--accent:#75d7c7;--focus:#ffb28f}}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 system-ui,sans-serif}main{max-width:1180px;margin:auto;padding:clamp(20px,4vw,48px) 20px 70px}h1{font-size:clamp(2rem,4vw,3rem);line-height:1.1;margin:.35em 0}h2{font-size:1.25rem;line-height:1.25;margin:0 0 12px}p{margin:.4em 0 1em}.muted,small{color:var(--muted)}.eyebrow{font-size:.78rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}.panel{border:1px solid var(--line);border-radius:14px;background:var(--panel);padding:clamp(16px,2.4vw,24px);margin:18px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px}.metric{border:1px solid var(--line);border-radius:10px;padding:14px}.metric strong{display:block;font-size:1.45rem;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px}label{font-weight:650}select,input{display:block;width:100%;margin-top:5px;padding:10px;border:1px solid var(--line);border-radius:7px;background:var(--panel);color:var(--ink);font:inherit}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}caption{text-align:left;font-weight:650;padding:8px 0}th,td{text-align:left;vertical-align:top;border-bottom:1px solid var(--line);padding:10px 12px}svg{display:block;width:100%;height:auto;min-height:190px}svg text{fill:var(--muted);font:12px system-ui,sans-serif}.notice{border-left:3px solid var(--accent);padding:10px 14px;background:color-mix(in srgb,var(--accent) 8%,transparent)}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}:focus-visible{outline:3px solid var(--focus);outline-offset:3px}button{font:inherit}details{border-top:1px solid var(--line);padding:10px 0}summary{cursor:pointer;font-weight:650}.panel p,.panel summary{overflow-wrap:anywhere}details[open] summary{margin-bottom:12px}@media(max-width:600px){th,td{padding:8px;white-space:normal}.panel{border-radius:10px}}
</style></head><body><main><header><p class="eyebrow">Engineering evidence · Offline report</p><h1>Software Factory analytics</h1><p>Token use, measurement coverage and comparable accepted outcomes. Views by model, agent, phase and skill are alternate breakdowns; their values are not additive.</p><p id="scope" class="muted"></p></header>
${renderHistory(history)}
${registered ? renderHistory(registered, true) : ""}
<section class="panel" aria-labelledby="experiment-title"><h2 id="experiment-title">Experiments</h2><div id="experiment-windows"></div></section>
<section class="panel" aria-labelledby="import-title"><h2 id="import-title">Load a sanitised projection</h2><div class="controls"><label for="import">Dashboard projection JSON · schema 1.0.0<input id="import" type="file" accept="application/json,.json"></label><label for="from-date">From date<input id="from-date" type="date"></label><label for="to-date">To date<input id="to-date" type="date"></label><label for="dimension">Breakdown<select id="dimension">${dimensions.map((dimension) => `<option value="${dimension}">${dimension === 'model' ? 'Model and effort' : dimension[0].toUpperCase() + dimension.slice(1)}</option>`).join('')}</select></label><label for="series">Series<select id="series"></select></label><label for="metric">Measure<select id="metric"><option value="tokens">Total tokens</option><option value="per_task">Tokens per accepted task</option><option value="quality">Quality score</option><option value="coverage">Quality coverage</option></select></label></div><p id="status" role="status" class="muted">No observations loaded. Import validates structure; it cannot establish evidence provenance.</p></section>
<section class="panel" aria-labelledby="summary-title"><h2 id="summary-title">Selected scope</h2><div class="grid"><div class="metric"><small>Total tokens</small><strong id="tokens">Unavailable</strong></div><div class="metric"><small>Cached input</small><strong id="cached">Unavailable</strong></div><div class="metric"><small>Uncached input</small><strong id="uncached">Unavailable</strong></div><div class="metric"><small>Output</small><strong id="output">Unavailable</strong></div><div class="metric"><small>Accepted tasks</small><strong id="accepted">Unavailable</strong></div><div class="metric"><small>Usage coverage</small><strong id="coverage">Unavailable</strong></div><div class="metric"><small>Actual billed cost</small><strong id="actual-cost">Unavailable</strong></div><div class="metric"><small>Rate estimate</small><strong id="estimated-cost">Unavailable</strong></div></div><p id="extended-usage"></p><p id="comparison-note" class="notice">No verified comparison available.</p></section>
<section class="panel" aria-labelledby="historical-public-title"><h2 id="historical-public-title">Published historical windows</h2><p>Each window follows its own accounting boundary. Input includes cached input and output includes reasoning.</p><div class="scroll" tabindex="0" role="region" aria-label="Scrollable published historical windows"><table><caption>Recorded token counters and context</caption><thead><tr><th scope="col">Window</th><th scope="col">Input</th><th scope="col">Cached</th><th scope="col">Uncached</th><th scope="col">Output</th><th scope="col">Reasoning</th><th scope="col">Total</th><th scope="col">First input</th><th scope="col">Peak input</th><th scope="col">Boundary</th></tr></thead><tbody id="public-history"></tbody></table></div><p id="public-history-empty">No historical windows in this projection.</p></section>
<section class="panel" aria-labelledby="trend-heading"><h2 id="trend-heading">Observed trend</h2><div id="chart" aria-describedby="chart-note"></div><p id="chart-note" class="muted">No measured values. Missing counters are unavailable, not zero.</p><div class="scroll" tabindex="0" role="region" aria-label="Scrollable report table"><table><caption>Selected series observations</caption><thead><tr><th>Date</th><th>Tokens</th><th>Accepted tasks</th><th>Tokens per accepted task</th><th>Quality</th><th>Coverage</th><th>Attribution</th><th>Linked skill runs</th></tr></thead><tbody id="rows"></tbody></table></div></section>
<section class="panel"><h2>Configuration comparison</h2><p>Quality gates and coverage determine eligibility before cost or token ranking. A single sample remains preliminary. Actual bills and rate estimates use separate bases.</p><div class="scroll" tabindex="0" role="region" aria-label="Scrollable report table"><table><caption>${registered ? "Private" : "Public"} matched configuration evidence</caption><thead><tr><th>Task class</th><th>Candidate</th><th>Samples</th><th>Quality equivalent</th><th>Coverage</th><th>Tokens / accepted task</th><th>Actual cost / accepted task</th><th>Rate estimate / accepted task</th><th>Cost basis</th><th>Verdict</th></tr></thead><tbody id="comparisons"></tbody></table></div><p id="comparison-empty" class="muted">Insufficient evidence to select a configuration.</p></section>
${renderRuntime(capture)}
${renderCanonical(canonical)}
<section class="panel"><h2>Learning investment and return</h2><div class="grid"><div class="metric"><small>One-time learning tokens</small><strong id="learning-tokens">Unavailable</strong></div><div class="metric"><small>Steady-state tokens</small><strong id="steady-tokens">Unavailable</strong></div><div class="metric"><small>Comparable realised savings</small><strong id="savings-tokens">Unavailable</strong></div><div class="metric"><small>Break-even accepted tasks</small><strong id="break-even">Unavailable</strong></div></div><p id="roi-verdict" class="muted">No matched savings evidence.</p></section>
<section class="panel"><h2>Method and limitations</h2><p>Totals include failed attempts, retries, review and learning only when supplied as exclusive, non-overlapping events. Inclusive parent totals and child events are never added together. Reasoning is treated as an output subset. Cached input is an input subset. Shared skills are associations, not measured token attribution. Model, agent, phase, skill, experiment and outcome views are alternate projections.</p><ul id="limitations"></ul><p class="muted">Schema <span id="schema-version"></span> · Methodology <span id="method-version"></span> · Generated <span id="generated"></span></p></section></main>
<script type="application/json" id="initial-data">${embedded}</script><script>
'use strict';const $=id=>document.getElementById(id),dims=${JSON.stringify(dimensions)},attrib=${JSON.stringify(attributionValues)};let data=JSON.parse($('initial-data').textContent);const fmt=x=>x===null||x===undefined?'Unavailable':new Intl.NumberFormat('en-GB',{maximumFractionDigits:1}).format(x),money=(value,currency)=>value===null?'Unavailable':String(value)+' '+(currency??'(currency unavailable)'),per=p=>p.tokens!==null&&p.accepted_tasks>0?p.tokens/p.accepted_tasks:null,metric=(p,name)=>name==='per_task'?per(p):p[name];
${fail.toString()}
${typeMatches.toString()}
${validateSchema.toString()}
${validPublicProjection.toString()}
const projectionSchema = ${escapeJsonForHtml(schema)};
function renderPublicHistory() {
  const experiments = $('experiment-windows');
  experiments.replaceChildren();
  if (!data.experiments.length) experiments.textContent = 'No published experiments in this projection.';
  const element = (name, label) => Object.assign(document.createElement(name), { textContent: label });
  for (const experiment of data.experiments) {
    experiments.append(element('h3', experiment.label), element('p', experiment.result));
    const verification = experiment.verification;
    if (verification) {
      const streams = new Set(experiment.windows?.map(({ stream }) => stream)).size;
      const account = verification.accountEvidence === 'shared_allowance_only'
        ? 'Shared allowance observed. Task-attributable account consumption is unavailable.'
        : 'Account evidence unavailable.';
      experiments.append(element('p', verification.scope), element('p', verification.evidence),
        element('p', 'Native streams observed: ' + fmt(streams) + ' of ' + fmt(verification.requiredStreams) + '. ' + account));
    }
    if (!experiment.windows?.length) continue;
    const summary = experiment.pendingTail ? 'Final reporting tail pending.' : 'See the individual capture boundaries.';
    experiments.append(element('p', summary + ' Planning turns matched: ' + fmt(experiment.planningPromptsMatched) +
      '. With native usage: ' + fmt(experiment.planningPromptsWithUsage) + '. Parent and reviewer streams remain separate.'));
    const scroll = document.createElement('div');
    scroll.className = 'scroll';
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', experiment.label + ' measurement windows');
    const table = document.createElement('table');
    table.append(element('caption', 'Native response windows (UTC)'));
    const headings = table.createTHead().insertRow();
    for (const label of ['Phase', 'Stream', 'Cutoff', 'Model', 'Effort', 'Outcome', 'Attempt', 'Input', 'Cached', 'Uncached', 'Output', 'Reasoning', 'Total', 'Tools', 'Responses', 'Coverage']) {
      const heading = element('th', label);
      heading.scope = 'col';
      headings.append(heading);
    }
    const body = table.createTBody();
    for (const row of experiment.windows) {
      const tr = body.insertRow();
      const heading = element('th', row.phase);
      heading.scope = 'row';
      tr.append(heading);
      const uncached = row.input === null || row.cached === null ? null : row.input - row.cached;
      for (const value of [row.stream, row.through, row.model, row.effort, row.outcome, row.attempt, row.input, row.cached, uncached,
        row.output, row.reasoning, row.total, row.tools, row.responses, row.coverage.replaceAll('_', ' ')]) {
        tr.append(element('td', typeof value === 'string' ? value : fmt(value)));
      }
    }
    scroll.append(table);
    experiments.append(scroll);
  }
  const windows = data.observations ?? [];
  $('public-history-empty').hidden = windows.length > 0;
  $('public-history').replaceChildren(...windows.map(row => {
    const entry = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = row.label;
    entry.append(heading);
    for (const value of [row.input, row.cached, row.uncached, row.output, row.reasoning, row.total, row.firstInput, row.peakInput].map(fmt).concat(row.boundary)) {
      const cell = document.createElement('td');
      cell.textContent = value;
      entry.append(cell);
    }
    return entry;
  }));
}
function picked(){return data.series.filter(s=>s.dimension===$('dimension').value)}function reset(){renderPublicHistory();const list=picked();$('series').replaceChildren();$('series').disabled=!list.length;if(!list.length)$('series').add(new Option('No observations',''));else list.forEach((s,i)=>$('series').add(new Option(s.label+' · '+s.cohort,String(i))));render()}function svgEl(name,attrs={},label=''){const n=document.createElementNS('http://www.w3.org/2000/svg',name);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(label)n.textContent=label;return n}function render(){const list=picked(),s=list[Number($('series').value)],points=s?[...s.points].sort((a,b)=>a.date.localeCompare(b.date)).filter(p=>(!$('from-date').value||p.date>=$('from-date').value)&&(!$('to-date').value||p.date<=$('to-date').value)):[],last=points.at(-1),m=$('metric').value,usage=data.measurement;$('scope').textContent=data.scope+ (data.generated_at?' · Generated '+data.generated_at:'');$('extended-usage').textContent='Reasoning: '+fmt(usage.reasoning_tokens)+' · Retries: '+fmt(usage.retries)+' · Rework seconds: '+fmt(usage.rework_seconds)+' · Provider credits: '+fmt(usage.provider_credits)+' · Summary covers the full projection.';$('tokens').textContent=fmt(usage.total_tokens);$('cached').textContent=fmt(usage.cached_input_tokens);$('uncached').textContent=fmt(usage.uncached_input_tokens);$('output').textContent=fmt(usage.output_tokens);$('accepted').textContent=fmt(usage.accepted_tasks);$('coverage').textContent=usage.usage_coverage_percent===null?'Unavailable':fmt(usage.usage_coverage_percent)+'%';$('actual-cost').textContent=money(usage.actual_billed_cost,usage.cost_currency);$('estimated-cost').textContent=money(usage.estimated_rate_cost,usage.cost_currency);$('comparison-note').textContent=!s?'No verified comparison available.':points.length<2?'Baseline only; no trend or savings claim is established.':!s.comparable?'Observational series; this is not a controlled comparison.':'Inspect quality and coverage before drawing a comparison.';$('rows').replaceChildren();for(const p of points){const tr=document.createElement('tr');[p.date,fmt(p.tokens),fmt(p.accepted_tasks),fmt(per(p)),fmt(p.quality),p.coverage===null?'Unavailable':fmt(p.coverage)+'%',p.attribution,fmt(p.linked_runs)].forEach(v=>{const td=document.createElement('td');td.textContent=v;tr.append(td)});$('rows').append(tr)}$('chart').replaceChildren();const known=points.map((p,i)=>({p,i,value:metric(p,m)})).filter(x=>x.value!==null);if(!known.length){$('chart-note').textContent='No measured values for this series and measure. Missing values are unavailable, not zero.';return}const w=820,h=250,L=80,R=24,T=18,B=48,max=Math.max(1,...known.map(x=>x.value)),x=i=>L+(w-L-R)*(points.length===1?.5:i/(points.length-1)),y=v=>h-B-(h-T-B)*v/max,svg=svgEl('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':'Observed values; use the table for exact values'});for(let i=0;i<=4;i++){const value=max*i/4;svg.append(svgEl('line',{x1:L,x2:w-R,y1:y(value),y2:y(value),stroke:'var(--line)'}),svgEl('text',{x:L-8,y:y(value)+4,'text-anchor':'end'},fmt(value)))}for(const q of known){svg.append(svgEl('circle',{cx:x(q.i),cy:y(q.value),r:5,fill:'var(--accent)'}));if(q.i===0||q.i===points.length-1||points.length<=5)svg.append(svgEl('text',{x:x(q.i),y:h-19,'text-anchor':'middle'},q.p.date))}if(s.comparable)for(let i=1;i<known.length;i++){const a=known[i-1],b=known[i];if(b.i===a.i+1)svg.prepend(svgEl('line',{x1:x(a.i),y1:y(a.value),x2:x(b.i),y2:y(b.value),stroke:'var(--accent)','stroke-width':2}))}$('chart').append(svg);$('chart-note').textContent='Points are date ordered. Missing values are not bridged; trend lines appear only for series marked comparable.'}function renderMeta(){const m=data.measurement,r=data.learning_roi;$('schema-version').textContent=data.schema_version;$('method-version').textContent=data.methodology_version;$('generated').textContent=data.generated_at??'Unavailable';$('learning-tokens').textContent=fmt(r.one_time_learning_tokens);$('steady-tokens').textContent=fmt(r.steady_state_tokens);$('savings-tokens').textContent=fmt(r.comparable_savings_tokens);$('break-even').textContent=fmt(r.break_even_accepted_tasks);$('roi-verdict').textContent=r.verdict;$('limitations').replaceChildren(...data.limitations.map(v=>{const li=document.createElement('li');li.textContent=v;return li}));$('comparisons').replaceChildren(...data.comparisons.map(c=>{const tr=document.createElement('tr');[c.task_class,c.candidate,String(c.sample_size),c.quality_equivalent?'Yes':'No',c.coverage_percent===null?'Unavailable':fmt(c.coverage_percent)+'%',fmt(c.tokens_per_accepted_task),money(c.actual_cost_per_accepted_task,c.cost_currency),money(c.estimated_cost_per_accepted_task,c.cost_currency),c.cost_basis,c.verdict].forEach(v=>{const td=document.createElement('td');td.textContent=v;tr.append(td)});return tr}));$('comparison-empty').hidden=data.comparisons.some(c=>c.verdict==='eligible'||c.verdict==='non-dominated')}$('import').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>5000000)throw Error('File exceeds 5 MB.');const candidate=JSON.parse(await f.text());validPublicProjection(candidate,projectionSchema);data=candidate;$('status').textContent='Imported '+f.name+'; '+data.series.length+' series. Evidence provenance remains a separate review.';renderMeta();reset()}catch(error){$('status').textContent='Import rejected: '+error.message}});$('dimension').addEventListener('change',reset);$('series').addEventListener('change',render);$('metric').addEventListener('change',render);$('from-date').addEventListener('change',render);$('to-date').addEventListener('change',render);renderMeta();reset();
</script>${canonical ? `<script>${canonicalFilterScript}</script>` : ''}</body></html>`;
}

function parseArgs(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--input') options.input = args[++index];
    else if (args[index] === '--canonical-evidence') options.canonicalEvidence = args[++index];
    else if (args[index] === '--canonical-store') options.canonical = args[++index];
    else if (args[index] === '--capture') options.capture = args[++index];
    else if (args[index] === '--out-public') options.outPublic = args[++index];
    else if (args[index] === '--out-dashboard') options.outDashboard = args[++index];
    else if (args[index] === '--validate-public') options.validatePublic = true;
    else if (args[index] === '--check') options.check = true;
    else if (args[index] === '--help') options.help = true;
    else fail(`Unknown argument: ${args[index]}`);
  }
  return options;
}

export function resolveOutput(file) {
  const absolute = path.resolve(file);
  try {
    return fs.realpathSync(absolute);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    try {
      if (fs.lstatSync(absolute).isSymbolicLink()) fail('Output must not use a dangling symlink.');
    } catch (linkError) {
      if (linkError.code !== 'ENOENT') throw linkError;
    }
    return path.join(resolveOutput(path.dirname(absolute)), path.basename(absolute));
  }
}

export function externalPath(requested) {
  const target = resolveOutput(requested);
  const worktrees = execFileSync('git', ['worktree', 'list', '--porcelain', '-z'], { cwd: root, encoding: 'utf8' })
    .split('\0').filter((entry) => entry.startsWith('worktree ')).map((entry) => resolveOutput(entry.slice(9)));
  if (worktrees.some((tree) => {
    const relative = path.relative(tree, target);
    return !relative || (!relative.startsWith('..' + path.sep) && !path.isAbsolute(relative) && relative !== '..');
  })) throw Error('Explicit review paths must be outside the worktree and any linked worktrees.');
  return target;
}

function writePromptReports(canonical, dashboard, check) {
  if (!canonical) return;
  const directory = dashboard + '.prompts';
  if (externalPath(directory) !== directory) fail('Prompt report directory must not be a symlink.');
  if (!check) privateDirectory(directory);
  const directoryName = encodeURIComponent(path.basename(directory));
  for (const observation of canonical.observations) {
    const { report } = observation;
    const basename = report.id + '.json';
    const file = path.join(directory, basename);
    observation.reportHref = directoryName + '/' + basename;
    if (check) {
      if (!fs.existsSync(file) || JSON.stringify(privateFile(file)) !== JSON.stringify(report)) {
        fail('Private prompt JSON is stale; regenerate the canonical report.');
      }
    } else {
      atomicWrite(file, report, true);
    }
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    process.stdout.write('Usage: node scripts/factory-telemetry.mjs [--input <v1.1.0-export.json>] [--capture <allowlisted-capture.json>] [--canonical-store <private-dir>] [--canonical-evidence <private-closeout.json>] [--out-public <file>] [--out-dashboard <file>] [--check]\n');
    return;
  }
  const publicSchema = readJson(publicSchemaPath);
  const runSchema = readJson(upstreamRunSchemaPath);
  const existing = validPublicProjection(readJson(publicPath), publicSchema);
  if (options.validatePublic) {
    requireApprovedPublicMoney(existing, readJson(monetaryApprovalsPath));
    const history = validateUpstreamBundle(readJson(historicalPath), runSchema);
    const expected = projectHistoricalObservations(history);
    if (existing.observations?.length && JSON.stringify(existing.observations) !== JSON.stringify(expected)) {
      fail('Public observations must match the allowlisted historical windows.');
    }
    return;
  }
  if ((options.input || options.capture || options.canonical) && (!options.outPublic || !options.outDashboard)) fail('Imports require explicit review output paths outside the worktree.');
  const publicOutput = options.outPublic ? externalPath(options.outPublic) : resolveOutput(publicOutputPath);
  const dashboardOutput = options.outDashboard ? externalPath(options.outDashboard) : resolveOutput(dashboardPath);
  for (const [requested, resolved, expected] of [
    [options.outPublic, publicOutput, publicOutputPath],
    [options.outDashboard, dashboardOutput, dashboardPath],
  ]) {
    if (!requested && resolved !== expected) fail('Default review outputs must remain in generated/factory-telemetry.');
  }
  if (dashboardOutput === publicOutput) fail('Dashboard and projection outputs must be distinct.');
  const projection = options.input ? projectUpstream(readJson(options.input), publicSchema, runSchema) : existing;
  const outputJson = `${JSON.stringify(projection, null, 2)}\n`;
  const localCapture = options.capture ? readJson(externalPath(options.capture)) : null;
  const history = validateUpstreamBundle(readJson(historicalPath), runSchema);
  if (history.outcomes.some((outcome) => outcome.public || !outcome.observation)
    || [...history.runs.values()].flat().some((run) => run.included_in_aggregate)) {
    fail('Raw historical ledger entries must remain outside aggregates. Public windows use the allowlisted projection.');
  }
  if (options.canonicalEvidence && !options.canonical) fail('Canonical evidence requires a canonical store.');
  const receipt = options.canonicalEvidence ? privateFile(externalPath(options.canonicalEvidence)) : null;
  const evidence = receipt ? validateUpstreamBundle(receipt.bundle ?? receipt, runSchema) : undefined;
  const canonical = options.canonical ? readCanonical(externalPath(options.canonical), evidence) : null;
  writePromptReports(canonical, dashboardOutput, options.check);
  const outputHtml = renderDashboard(projection, publicSchema, localCapture, history, undefined, canonical);
  for (const [file, content] of [[publicOutput, outputJson], [dashboardOutput, outputHtml]]) {
    if (options.check) {
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content) fail(`${path.relative(root, file)} is stale; regenerate with npm run factory:report.`);
    } else {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const temporary = path.join(path.dirname(file), '.factory-report-' + randomUUID());
      try {
        fs.writeFileSync(temporary, content, { flag: 'wx', mode: 0o600 });
        fs.renameSync(temporary, file);
      } finally {
        if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
      }
    }
  }
  process.stdout.write(`${options.check ? 'Verified' : 'Generated'} ${options.outDashboard ?? dashboardPath}\n`);
  process.stdout.write(`${options.check ? 'Verified' : 'Generated'} ${options.outPublic ?? publicOutputPath}\n`);
}

export function prepareCloseoutDashboard(bundle) {
  const schema = readJson(publicSchemaPath);
  const runSchema = readJson(upstreamRunSchemaPath);
  const history = validateUpstreamBundle(readJson(historicalPath), runSchema);
  const registered = validateUpstreamBundle(bundle, runSchema);
  return renderDashboard(projectUpstream(bundle, schema, runSchema, { internal: true }), schema, null, history, registered);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`factory-telemetry: ${error.message}\n`);
    process.exitCode = 1;
  }
}
