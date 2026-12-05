import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { completedCapture, findCapture } from './verify-capture.mjs';
import { rolloutRows } from './capture-prompt.mjs';
import { atomicWrite, privateFile } from './execution-store.mjs';
import { publicUsage } from './evolution-projection.mjs';
import { readContextEvidence, reconcileResponses } from './usage.mjs';

const project = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
const [requested, option] = process.argv.slice(2);
assert.ok(requested && [undefined, '--provisional', '--wait'].includes(option),
  'Usage: finalize-evolution.mjs <private feature directory> [--provisional|--wait]');
const directory = fs.realpathSync(requested);
const manifestFile = path.join(directory, 'manifest.json');
const manifest = privateFile(manifestFile);
const provisional = option === '--provisional';
const archiveName = manifest.feedback_archive ?? 'software-factory-evolution-feedback.zip';
assert.match(archiveName, /^[a-z0-9-]+\.zip$/, 'Expected a safe feedback archive filename.');
const native = (file) => rolloutRows(fs.readFileSync(file, 'utf8'));
let rows = native(manifest.rollout);
if (option === '--wait') {
  const terminal = manifest.root_executions.at(-1).native_turn;
  const pause = new Int32Array(new SharedArrayBuffer(4));
  const deadline = Date.now() + 120_000;
  while (!rows.some((row) => row.type === 'event_msg' && row.payload.type === 'task_complete'
      && row.payload.turn_id === terminal) && Date.now() < deadline) {
    Atomics.wait(pause, 0, 0, 1500);
    rows = native(manifest.rollout);
  }
}
const clock = performance.now();
const cpu = process.cpuUsage();
const meta = rows.find((row) => row.type === 'session_meta')?.payload;
assert.ok(meta && fs.realpathSync(meta.cwd) === project);
const usageReceipt = privateFile(path.join(directory, 'feature-cost-template.json'));
const charges = new Set();
const issues = [];
const roots = [];
const phases = new Map();
const tools = new Map();

function recordTools(items) {
  for (const item of items) {
    const group = tools.get(item.category) ?? { category: item.category, invocations: 0,
      timed_invocations: 0, observed_duration_ms: null, failures: 0, direct_tokens: null, direct_cost: null };
    group.invocations++;
    if (item.elapsed_ms !== null) {
      group.timed_invocations++;
      group.observed_duration_ms = (group.observed_duration_ms ?? 0) + item.elapsed_ms;
    }
    if (item.outcome === 'failed') group.failures++;
    tools.set(item.category, group);
  }
}

function register(requests) {
  for (const { id } of requests) {
    if (charges.has(id)) return false;
    charges.add(id);
  }
  return true;
}

function combine(streams) {
  if (!streams.length) return null;
  const usage = Object.fromEntries(Object.keys(streams[0]).map((key) => [key,
    streams.every((stream) => Number.isSafeInteger(stream[key]))
      ? streams.reduce((total, stream) => total + stream[key], 0) : null]));
  usage.uncached_input_tokens = usage.input_tokens === null || usage.cached_input_tokens === null
    ? null : usage.input_tokens - usage.cached_input_tokens;
  return usage;
}

const registered = new Set(manifest.root_executions.map((turn) => turn.native_turn));
const unregistered = rows.filter((row) => row.type === 'event_msg' && row.payload.type === 'task_started'
  && row.timestamp >= manifest.start_utc && !registered.has(row.payload.turn_id));
if (unregistered.length) issues.push('A later native root is outside the frozen delivery manifest.');
for (const root of manifest.root_executions) {
  const ended = rows.some((row) => row.type === 'event_msg' && row.payload.type === 'task_complete'
    && row.payload.turn_id === root.native_turn);
  if (!ended) {
    if (!provisional) throw Error('A registered root has not completed. Run closeout after the final reply.');
    issues.push('A registered root is still in progress.');
    continue;
  }
  const { value } = completedCapture(rows, project, root.native_turn);
  assert.equal(value.id, root.canonical_id);
  assert.ok(register(value.requests), 'Overlapping provider request identities between root turns.');
  recordTools(value.tools);
  const usage = publicUsage(value.own_usage);
  const evidence = readContextEvidence(manifest.rollout, value.started_at, value.coverage.cutoff);
  const records = rows.filter((row) => row.type === 'token_usage_record' && row.payload.turn_id === root.native_turn)
    .map((row) => ({ ...row.payload, timestamp: row.timestamp }));
  const context = reconcileResponses(records, [{ key: meta.id, label: 'Owner prompt' }]).streams[0];
  roots.push({ attempt: root.attempt, phase: root.phase, cutoff: value.coverage.cutoff, finished: value.finished_at, usage,
    requests: value.requests.length, configuredModel: value.configured_model, configuredEffort: value.configured_effort,
    servedModel: null, firstInput: context.input_per_response?.first ?? null,
    peakInput: context.input_per_response?.maximum ?? null, tools: evidence.tool_calls,
    duration_ms: value.elapsed_ms, source: root.canonical_status === 'missing' ? 'native_rollout' : 'canonical provenance' });
  phases.set(root.phase, [...phases.get(root.phase) ?? [], usage]);
}

if (!provisional) {
  const verification = spawnSync(process.execPath, [path.join(project, 'scripts/factory/verify-capture.mjs'),
    manifestFile, '--reconcile'], { cwd: project, encoding: 'utf8' });
  assert.ok(verification.status === 0, verification.stderr.trim());
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  const record = findCapture(store, manifest.root_executions.at(-1).canonical_id);
  assert.equal(record.finished_at, roots.at(-1)?.finished);
}

const participants = [];
for (const registered of manifest.participants.filter((participant) => participant.parent)) {
  const matches = (registered.rollouts ?? []).flatMap((file) => {
    const records = native(file);
    const metadata = records.find((row) => row.type === 'session_meta')?.payload;
    const spawn = metadata?.source?.subagent?.thread_spawn;
    return spawn?.parent_thread_id === registered.parent_native_thread && spawn.agent_path === registered.agent_path
      && path.resolve(metadata.cwd) === project ? [records] : [];
  });
  if (matches.length !== 1) {
    issues.push('A registered reviewer rollout did not resolve uniquely.');
    participants.push({ role: registered.role, exclusive: null, inclusive: null });
    continue;
  }
  const records = matches[0];
  const turns = records.filter((row) => row.type === 'event_msg' && row.payload?.type === 'task_started');
  const captures = turns.flatMap((turn) => {
    try { return [completedCapture(records, project, turn.payload.turn_id).value]; }
    catch { return []; }
  });
  captures.forEach((capture) => recordTools(capture.tools));
  const disjoint = captures.every((capture) => register(capture.requests));
  if (!disjoint) issues.push('Some root and reviewer provider request identities overlap.');
  if (captures.length !== turns.length) issues.push('A reviewer attempt has no reconciled native completion boundary.');
  participants.push({ role: registered.role, attempts: turns.length, measured: captures.length,
    exclusive: combine(captures.map((value) => publicUsage(value.own_usage))), inclusive: null,
    cutoffs: captures.map((capture) => capture.coverage.cutoff), disjoint_identities: disjoint,
    configured_models: [...new Set(captures.map((capture) => capture.configured_model).filter(Boolean))],
    configured_efforts: [...new Set(captures.map((capture) => capture.configured_effort).filter(Boolean))],
    provider_requests: new Set(captures.flatMap((capture) => capture.requests.map(({ id }) => id))).size,
    served_model: null });
}
if (participants.length) issues.push('Inclusive reviewer ownership and overlap semantics are not independently verified; reviewer and root totals are shown separately.');
const subtotal = combine(roots.map((root) => root.usage));
const cutoff = roots.at(-1)?.cutoff ?? null;
const latest = roots.at(-1)?.finished ?? null;
const receipt = {
  ...usageReceipt, feature_id: manifest.feature_id, package_sha256: manifest.package_sha256,
  base_main_sha: manifest.base_main_sha, candidate_sha: manifest.accepted_candidate_sha,
  evidence_revision: manifest.evidence_revision ?? null, scope: manifest.scope ?? usageReceipt.scope,
  started_at_utc: manifest.start_utc, finished_at_utc: provisional ? null : latest, cutoff_utc: cutoff,
  status: provisional ? 'provisional' : issues.length ? 'partial' : 'reconciled_to_native_cutoff',
  boundary: manifest.receipt_boundary ?? { included: ['Preflight and registered owner prompts', 'Registered reviewer streams separately'],
    excluded: ['Earlier merged delivery', 'Preparation of the supplied package'], unobserved_tail: 'Any usage beyond the latest native provider boundary.' },
  coverage: { registered_roots: registered.size, measured_roots: roots.length, registered_agents: manifest.participants.length,
    measured_agents: (roots.length ? 1 : 0) + participants.filter((item) => item.exclusive !== null).length,
    charge_reconciled: !issues.length, skill_activation_coverage: 'Activation declarations only',
    tool_invocation_coverage: 'Native observed items only', missing: issues },
  total: { ...usageReceipt.total, ...subtotal, unique_total_tokens: !issues.length ? subtotal?.total_tokens ?? null : null,
    observed_disjoint_subset_tokens: subtotal?.total_tokens ?? null,
    reasoning_tokens_within_output: subtotal?.reasoning_output_tokens ?? null,
    elapsed_ms: latest ? Date.parse(latest) - Date.parse(manifest.start_utc) : null },
  phase_and_change_partition: [...phases].map(([phase, usage]) => ({ phase, root_usage: combine(usage) })),
  shared_unallocated: phases.has('shared/unallocated delivery') ? combine(phases.get('shared/unallocated delivery')) : null,
  agents: [{ role: 'Orchestration', exclusive: subtotal, inclusive: null }, ...participants],
  separate_unreconciled_streams: participants,
  skills: (manifest.declared_skills ?? []).map((skill) => ({ skill, relation: 'Declared use only',
    activations: null, exclusive_tokens: null, direct_cost: null })),
  root_provider_requests: roots.reduce((total, root) => total + root.requests, 0),
  tools: Array.from(tools.values()),
  improvement_investments: manifest.improvement_investments ?? [
    { change: 'Verify capture in the active checkout', phase: 'preflight/setup', exclusive_tokens: null },
    { change: 'Separate observed usage from execution cost', phase: 'shared/unallocated delivery', exclusive_tokens: null },
  ],
  deterministic_overhead: { elapsed_ms: performance.now() - clock,
    cpu_ms: (process.cpuUsage(cpu).user + process.cpuUsage(cpu).system) / 1000, extra_model_requests: 0 },
  quality: { ...usageReceipt.quality, ...manifest.quality },
  comparison: { ...usageReceipt.comparison, eligible: false, reason: 'No matched, quality-equivalent outcomes for this feature.' },
  case_study: { route: manifest.case_study_route ?? '/projects/software-factory/learning/building-the-software-factory-with-the-software-factory',
    status: manifest.case_study_status ?? 'Public article shows the reviewed preflight subset. Final delivery evidence is attached separately.',
    evidence_id: manifest.feature_id },
  limitations: issues,
};
const feedback = path.join(directory, 'feedback');
atomicWrite(path.join(feedback, 'feature-cost-receipt.json'), receipt, true);
atomicWrite(path.join(feedback, 'telemetry-summary.json'), { status: receipt.status, roots, participants,
  usage: receipt.total, tools: receipt.tools, skills: receipt.skills, limitations: issues, overhead: receipt.deterministic_overhead }, true);
const summary = privateFile(path.join(feedback, 'summary.json'));
summary.measurement = { ...summary.measurement, combined_unique_tokens: receipt.total.unique_total_tokens,
  observed_root_tokens: receipt.total.observed_disjoint_subset_tokens, cutoff, coverage: receipt.coverage };
summary.case_study = { ...summary.case_study, final_evidence_status: receipt.status };
summary.post_completion_reconciliation = receipt.status;
atomicWrite(path.join(feedback, 'summary.json'), summary, true);
const exportZip = path.join(directory, archiveName);
const temporaryZip = path.join(directory, '.' + archiveName.replace(/\.zip$/, '.next.zip'));
fs.rmSync(temporaryZip, { force: true });
const zip = spawnSync('zip', ['-q', '-X', '-r', temporaryZip, '.'], { cwd: feedback, encoding: 'utf8' });
assert.equal(zip.status, 0, zip.stderr);
fs.renameSync(temporaryZip, exportZip);
console.log(JSON.stringify({ status: receipt.status, cutoff, root_usage: subtotal, reviewer_streams: participants,
  artifact: path.basename(exportZip) }, null, 2));
