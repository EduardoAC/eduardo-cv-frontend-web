import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { linkSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { requireApprovedPublicMoney, validPublicProjection } from '../scripts/factory-telemetry.mjs';

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const { required } = readJson('schemas/upstream/agent-run.v1.1.0.schema.json');
const run = (id, overrides = {}) => ({
  ...Object.fromEntries(required.map((key) => [key, null])),
  experiment_id: 'fixture', run_id: id, agent_id: 'PRIVATE-CANARY', role: 'Implementation',
  phase: 'Implementation', model: 'Fixture model', outcome: 'completed',
  accounting_scope: 'exclusive_event', coverage: 'complete_core', source_kind: 'native_telemetry',
  attempt: 1, included_in_aggregate: true, reported_field_semantics: {}, extra_billable_categories: {},
  input_tokens: 80, cached_input_tokens: 30, uncached_input_tokens: 50, output_tokens: 20,
  reasoning_tokens: 7, total_tokens: 100, ...overrides,
});
const task = (id, overrides = {}) => ({
  task_id: id, matched_case_id: id, date: '2026-12-05', label: 'Fixture outcome',
  task_class: 'Page delivery', public: true, accepted: true, quality_score: 98, quality_coverage: 100,
  critical_recall: 100, high_priority_false_positives: 0, required_gates: 15, passed_gates: 15,
  run_ids: [id], comparison_group: null, investment_type: 'steady_state',
  configuration: { model: 'Fixture model', effort: 'medium', agent_roles: ['Implementation'],
    skill_labels: ['Skill A', 'Skill B'], skill_strategy: 'Selective', topology: 'Solo', rubric: 'v1', harness_version: 'v1', tool_state: 'same', cache_state: 'cold',
    provider: 'Fixture provider', runtime: 'Fixture environment', acceptance_contract: 'Fixture gate contract' },
  attempt_coverage: 'complete', elapsed_seconds: 60, retry_count: 0, actual_billed_cost: null, estimated_rate_cost: null, cost_currency: null,
  ...overrides,
});
const bundle = (runs, outcomes) => ({ schema_version: '1.1.0', generated_at: null,
  registered_agents: [{ agent_id: 'PRIVATE-CANARY', role: 'Implementation', model: 'Fixture model', reasoning_effort: null }], runs, outcomes });
function execute(input) {
  const directory = mkdtempSync(join(tmpdir(), 'factory-fixture-'));
  try {
    const source = join(directory, 'input.json');
    const json = join(directory, 'result.json');
    const dashboard = join(directory, 'dashboard.html');
    writeFileSync(source, JSON.stringify(input));
    const result = spawnSync(process.execPath, ['scripts/factory-telemetry.mjs', '--input', source,
      '--out-public', json, '--out-dashboard', dashboard], { encoding: 'utf8' });
    return result.status === 0 ? { data: readJson(json), html: readFileSync(dashboard, 'utf8') } : { error: result.stderr };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test('published historical windows reconcile without entering aggregate series', async () => {
  const data = readJson('content/factory/telemetry-v1.0.0.json');
  assert.equal(data.measurement.total_tokens, null);
  assert.deepEqual(data.series, []);
  const { validPublicProjection, validateUpstreamBundle, projectHistoricalObservations } = await import('../scripts/factory-telemetry.mjs');
  const schema = readJson('schemas/factory-telemetry-public-v1.0.0.schema.json');
  const history = validateUpstreamBundle(readJson('docs/software-factory/benchmarks/historical-observations-v1.1.0.json'),
    readJson('schemas/upstream/agent-run.v1.1.0.schema.json'));
  assert.deepEqual(data.observations, projectHistoricalObservations(history));
  assert.equal(data.observations.length, 5);
  assert.equal(data.observations[4].peakInput, null);
  assert.ok(data.observations.every((row) => !('evidence_locator' in row) && !('provider_event_id' in row)));
  const empty = { ...data, observations: [] };
  assert.equal(validPublicProjection(empty, schema), empty);
  const missing = { ...data };
  delete missing.observations;
  assert.equal(validPublicProjection(missing, schema), missing);
  const partial = structuredClone(data);
  partial.observations[0].coverage = 'partial';
  partial.observations[0].cached = partial.observations[0].input + 1;
  partial.observations[0].uncached = null;
  assert.throws(() => validPublicProjection(partial, schema), /bounds do not reconcile/);
  Object.assign(partial.observations[0], { input: null, cached: 6, uncached: 5, output: 4, reasoning: 1, total: 10 });
  assert.throws(() => validPublicProjection(partial, schema), /bounds do not reconcile/);
  partial.observations[0].total = 16;
  assert.throws(() => validPublicProjection(partial, schema), /bounds do not reconcile/);
  partial.observations[0].total = 15;
  assert.equal(validPublicProjection(partial, schema), partial);
  partial.observations[0].peakInput = 12;
  assert.throws(() => validPublicProjection(partial, schema), /bounds do not reconcile/);
  const invalid = structuredClone(data);
  invalid.observations[0].total += invalid.observations[0].cached;
  assert.throws(() => validPublicProjection(invalid, schema), /bounds do not reconcile/);
  invalid.observations = [...data.observations, data.observations[0]];
  assert.throws(() => validPublicProjection(invalid, schema), /bounds do not reconcile/);
});

test('rollups do not inflate leaf usage and retries remain charged', () => {
  const { data, html } = execute(bundle([
    run('a', { outcome: 'failed', evidence_locator: '/private/PRIVATE-CANARY' }),
    run('a', { attempt: 2 }),
    run('a', { accounting_scope: 'inclusive_rollup', included_in_aggregate: false }),
  ], [task('a', { label: '<script>fixture</script>', skill_associations: [{ label: 'Skill A', run_ids: ['a', 'a'] }] })]));
  assert.equal(data.measurement.total_tokens, 200);
  assert.equal(data.measurement.cached_input_tokens, 60);
  assert.equal(data.measurement.output_tokens, 40);
  assert.equal(data.series.filter((item) => item.dimension === 'skill' && item.label !== 'Shared / unattributed').length, 2);
  assert.ok(data.series.filter((item) => item.dimension === 'skill' && item.label !== 'Shared / unattributed').every((item) => item.points[0].tokens === null));
  assert.equal(data.series.find((item) => item.label === 'Shared / unattributed').points[0].tokens, 200);
  assert.equal(data.series.find((item) => item.label === 'Skill A').points[0].linked_runs, 1);
  assert.equal(data.series.find((item) => item.label === 'Skill B').points[0].linked_runs, null);
  assert.doesNotMatch(html, /PRIVATE-CANARY|<script>fixture/);
  assert.match(html, /\\u003cscript/);
});

test('unknown telemetry stays null and mixed currencies do not aggregate', () => {
  const { data } = execute(bundle([run('a', { total_tokens: null, coverage: 'partial',
    cost_currency: 'USD', actual_billed_cost: 1 }), run('b', { cost_currency: 'GBP', actual_billed_cost: 2 })],
  [task('a'), task('b')]));
  assert.equal(data.measurement.total_tokens, null);
  assert.equal(data.measurement.usage_coverage_percent, 50);
  assert.equal(data.measurement.actual_billed_cost, null);
});

test('unsupported versions, duplicate task accounting and invalid subsets fail closed', () => {
  assert.match(execute({ ...bundle([], []), schema_version: '2.0.0' }).error, /Unsupported/);
  assert.match(execute(bundle([run('a')], [task('a'), task('b', { run_ids: ['a'] })])).error, /multiple task/);
  assert.match(execute(bundle([run('a', { reasoning_tokens: 40 })], [task('a')])).error, /subsets/);
  assert.match(execute(bundle([run('a', { prompt: 'PRIVATE-CANARY' })], [task('a')])).error, /not allowed/);
});

const coherentRun = (id, total, overrides = {}) => run(id, { total_tokens: total, output_tokens: total - 80, ...overrides });

test('a lower token count cannot compensate for a quality regression or an unmatched case', () => {
  const refs = [task('a', { comparison_group: 'matched', comparison_reference: true }), task('b', { comparison_group: 'matched', comparison_reference: true })];
  const candidate = (id, matched_case_id, quality_score = 98) => task(id, {
    matched_case_id, quality_score, comparison_group: 'matched',
    configuration: { ...refs[0].configuration, skill_strategy: 'Different' },
  });
  const compare = (cases) => execute(bundle([run('a'), run('b'), coherentRun('c', 90), run('d')], [...refs, ...cases])).data.comparisons;
  assert.ok(compare([candidate('c', 'a'), candidate('d', 'b')]).some((item) => item.verdict === 'non-dominated'));
  assert.ok(compare([candidate('c', 'a', 97), candidate('d', 'b')]).every((item) => item.verdict === 'insufficient evidence'));
  assert.ok(compare([candidate('c', 'a'), candidate('d', 'different')]).every((item) => item.verdict === 'insufficient evidence'));
  assert.ok(compare([candidate('c', 'a')]).every((item) => item.verdict === 'insufficient evidence'));
});

test('cumulative counters reconcile once while cost semantics stay unavailable', () => {
  const snapshot = (total, day, bill) => run('a', {
    accounting_scope: 'cumulative_snapshot', counter_scope_id: 'scope',
    ended_at: '2026-12-0' + day + 'T00:00:00Z', total_tokens: total,
    input_tokens: total, cached_input_tokens: 0, uncached_input_tokens: total,
    output_tokens: 0, reasoning_tokens: 0, actual_billed_cost: bill, cost_currency: 'GBP',
  });
  const { data } = execute(bundle([snapshot(100, 1, 1), snapshot(150, 2, 2), snapshot(25, 3, 1)], [task('a')]));
  assert.equal(data.measurement.total_tokens, 175);
  assert.equal(data.measurement.actual_billed_cost, null);
  assert.equal(data.learning_roi.comparable_savings_tokens, null);
  assert.equal(data.learning_roi.break_even_accepted_tasks, null);
});

test('the generated browser validator rejects malformed measurement values', () => {
  const { html } = execute(bundle([], []));
  const start = html.indexOf('function fail(message)');
  const end = html.indexOf('function picked()', start);
  assert.ok(start >= 0 && end > start, 'offline report embeds the shared validator');
  const validate = runInNewContext(html.slice(start, end) + ';value => validPublicProjection(value, projectionSchema)');
  const snapshot = readJson('content/factory/telemetry-v1.0.0.json');
  assert.equal(validate(snapshot), snapshot);
  assert.throws(() => validate({ ...snapshot, measurement: { ...snapshot.measurement, total_tokens: 'invalid' } }), /wrong type/);
  assert.throws(() => validate({ ...snapshot, measurement: { ...snapshot.measurement, usage_coverage_percent: 101 } }), /maximum/);
});

test('provider response reconciliation handles duplicates, resume and incomplete streams', async () => {
  const { reconcileResponses } = await import('../scripts/factory/usage.mjs');
  const usage = { input_tokens: 8, cached_input_tokens: 3, cache_write_input_tokens: 0,
    output_tokens: 2, reasoning_output_tokens: 1, total_tokens: 10 };
  const record = (response_id, thread_id, session_id, turn_id) => ({
    response_id, thread_id, session_id, turn_id, usage, turn_token_usage: usage,
    timestamp: '2026-12-05T00:00:00.000Z',
  });
  const first = record('first', 'parent', 'old', 'one');
  const second = record('second', 'parent', 'new', 'two');
  const child = record('child', 'child', 'nested', 'three');
  const registry = [{ key: 'parent', label: 'Parent' }, { key: 'child', label: 'Child', parent: 'parent' }];
  const scoped = reconcileResponses([first, first, second, child], registry);
  assert.equal(scoped.duplicates, 1);
  assert.equal(scoped.streams[0].usage.total_tokens, 20);
  assert.equal(scoped.streams[0].turn_count, 2);
  assert.equal(scoped.aggregate, null);
  assert.equal(reconcileResponses([first, second, child], registry, { boundariesVerified: true }).aggregate.total_tokens, 30);
  assert.equal(reconcileResponses([first, second], registry, { boundariesVerified: true }).aggregate, null);
  assert.throws(() => reconcileResponses([first, { ...first, thread_id: 'child' }], registry), /overlapping/);
  const partial = reconcileResponses([{ ...first, usage: { ...usage, output_tokens: null } }], registry);
  assert.ok(partial.streams[0].gaps.length);
  assert.equal(partial.streams[0].usage.output_tokens, null);
  assert.deepEqual(partial.streams[0].input_per_response, { first: 8, last: 8, maximum: 8 });
  const withInputs = (inputs) => reconcileResponses(inputs.map((input_tokens, index) => {
    const event = record('response-' + index, 'parent', 'session', 'turn-' + index);
    const sample = input_tokens === null ? { ...usage, input_tokens, total_tokens: null } : usage;
    return { ...event, usage: sample, turn_token_usage: sample };
  }), registry).streams[0].input_per_response;
  assert.deepEqual(withInputs([null, 8]), { first: null, last: 8, maximum: null });
  assert.deepEqual(withInputs([8, null]), { first: 8, last: null, maximum: null });
  assert.deepEqual(withInputs([8, null, 8]), { first: 8, last: 8, maximum: null });
});

test('adapter adds scoped dimensions and never exposes raw agent keys', () => {
  const { data, html } = execute(bundle([run('a')], [task('a', {
    configuration: { ...task('a').configuration, factory_version: '2026-12', skill_version: 'v1' },
  })]));
  assert.equal(data.measurement.reasoning_tokens, 7);
  assert.equal(data.measurement.provider_credits, null);
  assert.equal(data.series.find((item) => item.dimension === 'factory').label, '2026-12');
  const agent = data.series.find((item) => item.dimension === 'agent_instance');
  assert.equal(agent.label, 'Agent 1');
  assert.equal(agent.points[0].accepted_tasks, null);
  assert.doesNotMatch(html, /PRIVATE-CANARY/);
});

test('learning break-even requires linked investment and explicit matched reference', () => {
  const ids = ['a', 'b', 'c', 'd', 'learning'];
  const runs = ids.map((id, index) => coherentRun(id, index < 2 ? 150 : 100));
  const cohort = ids.slice(0, 4).map((id, index) => task(id, {
    comparison_group: 'roi', comparison_reference: index < 2,
    matched_case_id: index % 2 ? 'second' : 'first',
    configuration: { ...task(id).configuration, model: index < 2 ? 'Reference' : 'Candidate' },
  }));
  const investment = task('learning', { investment_type: 'one_time_learning', learning_comparison_group: 'roi' });
  const { data, error } = execute(bundle(runs, [...cohort, investment]));
  assert.equal(error, undefined);
  assert.equal(data.learning_roi.comparable_savings_tokens, 100);
  assert.equal(data.learning_roi.break_even_accepted_tasks, 2);
  const candidate = data.comparisons.find((entry) => entry.candidate.includes(' · Candidate · '));
  assert.equal(candidate.cached_input_per_accepted_task, 30);
  assert.equal(candidate.uncached_input_per_accepted_task, 50);
  for (const change of [
    { configuration: { ...cohort[2].configuration, provider: 'Another provider' } },
    { configuration: { ...cohort[2].configuration, runtime: null } },
    { configuration: { ...cohort[2].configuration, acceptance_contract: 'Different checks' } },
    { attempt_coverage: 'partial' },
  ]) {
    const missing = execute(bundle(runs, [...cohort.slice(0, 2), { ...cohort[2], ...change }, cohort[3], investment])).data;
    assert.ok(missing.comparisons.every((row) => row.verdict === 'insufficient evidence'
      && row.tokens_per_accepted_task === null && row.actual_cost_per_accepted_task === null
      && row.estimated_cost_per_accepted_task === null));
    assert.equal(missing.learning_roi.break_even_accepted_tasks, null);
  }
  const missingReference = execute(bundle(runs, [...cohort.map((entry) => ({ ...entry, comparison_reference: false })), investment])).data;
  assert.ok(missingReference.comparisons.every((row) => row.verdict === 'insufficient evidence' && row.tokens_per_accepted_task === null));
  const badCounter = runs.map((entry, index) => index === 2 ? { ...entry, total_tokens: 99 } : entry);
  assert.equal(execute(bundle(badCounter, [...cohort, investment])).data.learning_roi.break_even_accepted_tasks, null);
  const retry = run('failed-review', { outcome: 'failed', included_in_aggregate: false });
  const excluded = execute(bundle([...runs, retry], [...cohort.slice(0, 2),
    { ...cohort[2], run_ids: [...cohort[2].run_ids, retry.run_id] }, cohort[3], investment])).data;
  assert.equal(excluded.learning_roi.break_even_accepted_tasks, null);
  const mixed = runs.map((entry, index) => index === 2 ? { ...entry, accounting_scope: 'inclusive_rollup' } : entry);
  const unproved = execute(bundle([...mixed, retry], [...cohort.slice(0, 2),
    { ...cohort[2], run_ids: [...cohort[2].run_ids, retry.run_id] }, cohort[3], investment])).data;
  assert.ok(unproved.comparisons.every((row) => row.tokens_per_accepted_task === null));
  assert.equal(unproved.learning_roi.break_even_accepted_tasks, null);
  const included = execute(bundle([...runs, { ...retry, included_in_aggregate: true }], [...cohort.slice(0, 2),
    { ...cohort[2], run_ids: [...cohort[2].run_ids, retry.run_id] }, cohort[3], investment])).data;
  assert.equal(included.comparisons.find((entry) => entry.candidate.includes(' · Candidate · ')).tokens_per_accepted_task, 150);
  assert.equal(included.learning_roi.break_even_accepted_tasks, null);
  for (const candidateTokens of [150, 175]) {
    const noSaving = runs.map((entry, index) => index === 2 || index === 3
      ? coherentRun(entry.run_id, candidateTokens) : entry);
    const result = execute(bundle(noSaving, [...cohort, investment])).data;
    assert.equal(result.learning_roi.comparable_savings_tokens, null);
    assert.equal(result.learning_roi.break_even_accepted_tasks, null);
    assert.equal(result.learning_roi.verdict, 'insufficient evidence');
  }
  const partial = runs.map((entry, index) => index === 2 ? { ...entry, accounting_scope: 'unknown' } : entry);
  const priced = cohort.map((entry) => ({ ...entry, actual_billed_cost: 5, estimated_rate_cost: 4, cost_currency: 'USD' }));
  const incomplete = execute(bundle(partial, priced)).data;
  const incompleteCandidate = incomplete.comparisons.find((entry) => entry.candidate.includes(' · Candidate · '));
  assert.equal(incompleteCandidate.actual_cost_per_accepted_task, null);
  assert.equal(incompleteCandidate.estimated_cost_per_accepted_task, null);
  assert.ok(incomplete.comparisons.every((entry) => entry.verdict === 'insufficient evidence'));
  const inconsistent = execute(bundle([...runs, { ...retry, included_in_aggregate: true, attempt: 2 }], [
    ...cohort.slice(0, 2), { ...cohort[2], run_ids: [...cohort[2].run_ids, retry.run_id] }, cohort[3], investment,
  ])).data;
  assert.ok(inconsistent.comparisons.every((row) => row.verdict === 'insufficient evidence'));

  const withoutCosts = execute(bundle(runs, priced)).data;
  assert.ok(withoutCosts.comparisons.every((row) => row.actual_cost_per_accepted_task === null
    && row.estimated_cost_per_accepted_task === null));
  const bills = runs.map((entry) => ({ ...entry, actual_billed_cost: 5, cost_currency: 'USD', cost_basis: 'provider_reported_bill' }));
  const billed = execute(bundle(bills, priced)).data;
  assert.ok(billed.comparisons.every((row) => row.actual_cost_per_accepted_task === 5
    && row.estimated_cost_per_accepted_task === null));
  const estimates = runs.map((entry) => ({ ...entry, estimated_rate_cost: 4, cost_currency: 'USD',
    cost_basis: 'api_equivalent_rate', rates_source: 'Versioned test rate card',
    rates_effective_date: '2026-12-01', started_at: '2026-12-05T10:00:00.000Z' }));
  const estimated = execute(bundle(estimates, priced)).data;
  assert.ok(estimated.comparisons.every((row) => row.actual_cost_per_accepted_task === null
    && row.estimated_cost_per_accepted_task === 4));
  const futureRates = estimates.map((entry) => ({ ...entry, rates_effective_date: '2027-01-01' }));
  assert.ok(execute(bundle(futureRates, priced)).data.comparisons.every((row) => row.estimated_cost_per_accepted_task === null));
  const unrelated = execute(bundle(runs, [...cohort, { ...investment, learning_comparison_group: 'elsewhere' }]));
  assert.equal(unrelated.data.learning_roi.break_even_accepted_tasks, null);
  const changed = [...cohort];
  changed[1] = { ...cohort[1], required_gates: 16, passed_gates: 16,
    configuration: { ...cohort[1].configuration, rubric: 'different' } };
  const incompatible = execute(bundle(runs, [...changed, investment]));
  assert.equal(incompatible.data.learning_roi.comparable_savings_tokens, null);
});

test('incomplete run slices stay unavailable and exclusive skill claims cannot overlap', () => {
  const incomplete = execute(bundle([run('a', { input_tokens: null })], [task('a')]));
  assert.equal(incomplete.data.series.find((item) => item.dimension === 'effort').points[0].tokens, null);
  const claim = (label) => ({ label, run_id: 'a', basis: 'verified_dedicated_run' });
  const exclusive = execute(bundle([run('a')], [task('a', { skill_exclusive_attribution: [claim('Skill A')] })]));
  assert.equal(exclusive.data.series.find((series) => series.label === 'Skill A').points[0].tokens, 100);
  assert.equal(exclusive.data.series.find((series) => series.label === 'Shared / unattributed').points[0].tokens, 0);
  assert.match(execute(bundle([run('a')], [task('a', {
    skill_exclusive_attribution: [claim('Skill A'), claim('Skill B')],
  })])).error, /more than one skill/);
});

test('associated and exclusively measured skill use coexist on the same date', () => {
  const { data } = execute(bundle([run('a'), run('b')], [task('a', {
    skill_exclusive_attribution: [{ label: 'Skill A', run_id: 'a', basis: 'verified_dedicated_run' }],
  }), task('b', { skill_associations: [{ label: 'Skill A', run_ids: ['b'] }] })]));
  const named = data.series.filter((series) => series.label === 'Skill A');
  assert.equal(named.length, 2);
  assert.equal(named.find((series) => series.points[0].attribution === 'exclusive').points[0].tokens, 100);
  assert.equal(named.find((series) => series.points[0].attribution === 'association_only').points[0].tokens, null);
  assert.equal(data.series.find((series) => series.label === 'Shared / unattributed').points[0].tokens, 100);
  assert.equal(data.measurement.total_tokens, 200);
});

test('historical ledger imports once as private observations and never enters a public projection', () => {
  const input = readJson('docs/software-factory/benchmarks/historical-observations-v1.1.0.json');
  const ledger = readFileSync('docs/software-factory/benchmarks/token-usage.md', 'utf8');
  assert.equal(input.outcomes.length, 9);
  for (const outcome of input.outcomes) {
    assert.ok(ledger.includes(`## ${outcome.date} · ${outcome.observation.source_heading}\n`));
    assert.equal(outcome.public, false);
    assert.equal(outcome.comparison_group, null);
  }
  assert.ok(input.runs.every((entry) => !entry.included_in_aggregate));
  assert.equal(input.runs.filter((entry) => entry.total_tokens === null).length, 2);
  const primaryReissue = input.runs.filter((entry) => entry.role === 'Primary reissued prompt');
  assert.deepEqual(primaryReissue.map((entry) => entry.total_tokens), [8648544]);
  const { data, html } = execute(input);
  assert.match(html, /9 task records from the tracked benchmark ledger/);
  assert.match(html, /8,648,544/);
  assert.match(html, /Factory learning reviewer/);
  assert.ok(!html.includes('showcase-initial-stream-2'));
  assert.equal(data.measurement.total_tokens, null);
  assert.deepEqual(data.series, []);
  assert.deepEqual(data.comparisons, []);
  assert.equal(data.learning_roi.break_even_accepted_tasks, null);
});

test('explicit private dashboard outputs cannot resolve into the worktree', () => {
  const directory = mkdtempSync(join(tmpdir(), 'factory-output-'));
  try {
    const alias = join(directory, 'alias');
    symlinkSync(process.cwd(), alias, 'dir');
    for (const output of ['public/dashboard.html', join(alias, 'public', 'dashboard.html')]) {
      const result = spawnSync(process.execPath, ['scripts/factory-telemetry.mjs', '--out-dashboard', output], { encoding: 'utf8' });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /outside the worktree/);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('private closeout reads Claude Code streams, prices them and keeps them exclusive', async () => {
  const { observation, register } = await import('../scripts/factory/closeout.mjs');
  const directory = mkdtempSync(join(tmpdir(), 'factory-closeout-claude-'));
  const session = '0b1f77ba-0db3-4068-8489-fd0f5d777f8a';
  const [start, middle, end] = ['2026-01-01T00:00:00.000Z', '2026-01-01T00:01:00.000Z', '2026-01-01T00:02:00.000Z'];
  const usage = { input_tokens: 100, cached_input_tokens: 90, cache_write_input_tokens: 8, uncached_input_tokens: 2,
    output_tokens: 10, reasoning_output_tokens: 3, total_tokens: 110 };
  const card = { id: 'card', source_url: 'https://example.com/pricing', effective_at: '2025-12-01T00:00:00.000Z' };
  const response = (id, at, amount = 0.5) => ({ id, at, usage,
    estimate: amount === null ? null : { amount, currency: 'USD', price_ref: 'card' }, card: amount === null ? null : card });
  const streams = {
    main: { responses: [response('m1', '2026-01-01T00:00:30.000Z'), response('m2', '2026-01-01T00:01:30.000Z')],
      tools: ['2026-01-01T00:00:31.000Z', '2026-01-01T00:01:31.000Z', '2026-01-01T00:01:32.000Z'] },
    a1: { responses: [response('r1', '2026-01-01T00:00:40.000Z', 0.25)], tools: [] },
    a2: { responses: [response('h1', '2026-01-01T00:00:45.000Z', null)], tools: [] },
  };
  const readClaude = (id, agent) => id === session ? streams[agent ?? 'main'] ?? null : null;
  const window = (after, through, phase) => ({ after, through, attempt: 1, status: 'completed', phase });
  const lead = { id: 'lead', role: 'Implementation', model: 'fixture', effort: 'low', parent: null, client: 'claude-code',
    rollout: session, segments: [window(start, middle, 'Build'), window(middle, end, 'Learning')] };
  const reviewer = { id: 'review', role: 'Reviewer', model: 'fixture', effort: null, parent: 'lead', client: 'claude-code',
    rollout: session, agent: 'a1', segments: [window(start, end, 'Review')] };
  const manifest = { task_id: 'claude', label: 'SYNTHETIC test only', task_class: 'Fixture', revision: 'fixture',
    quality_evidence: 'Fixture', accepted: false, investment_type: 'steady_state', context_class: 'narrow',
    participants: [lead, reviewer] };
  const unusable = () => { throw Error('A Claude participant must not read a native rollout.'); };
  try {
    const candidate = observation(manifest, unusable, readClaude);
    assert.deepEqual(candidate.bundle.runs.map((run) => [run.total_tokens, run.cached_input_tokens, run.uncached_input_tokens,
      run.tool_calls, run.estimated_rate_cost, run.coverage, run.source_kind, run.accounting_scope, run.included_in_aggregate]), [
      [110, 90, 10, 1, 0.5, 'complete_core', 'session_log', 'exclusive_segment', true],
      [110, 90, 10, 2, 0.5, 'complete_core', 'session_log', 'exclusive_segment', true],
      [110, 90, 10, 0, 0.25, 'complete_core', 'session_log', 'exclusive_segment', true]]);
    assert.equal(candidate.bundle.runs[0].reported_field_semantics.cache_write_input_tokens, '8');
    assert.equal(candidate.bundle.runs[0].cost_basis, 'api_equivalent_rate');
    assert.equal(candidate.bundle.outcomes[0].estimated_rate_cost, 1.25);
    const html = readFileSync(register(directory, 'claude', candidate).dashboard, 'utf8');
    assert.match(html, /"total_tokens":330/);
    assert.match(html, /"estimated_rate_cost":1\.25/);
    // An unpriced request leaves its run partial and the task without a total estimate.
    const helper = { ...reviewer, id: 'helper', agent: 'a2', parent: 'review' };
    const partial = observation({ ...manifest, participants: [lead, reviewer, helper] }, unusable, readClaude);
    assert.deepEqual([partial.bundle.runs[3].coverage, partial.bundle.runs[3].estimated_rate_cost,
      partial.bundle.outcomes[0].estimated_rate_cost], ['partial', null, null]);
    // A stream the transcript does not hold is unavailable, not zero.
    const missing = observation({ ...manifest, participants: [lead, { ...reviewer, agent: 'gone' }] }, unusable, readClaude);
    assert.deepEqual([missing.bundle.runs[2].coverage, missing.bundle.runs[2].total_tokens], ['unavailable', null]);
    assert.throws(() => observation({ ...manifest, participants: [{ ...lead, agent: 'a/b' }] }, unusable, readClaude), /Claude Code stream/);
    assert.throws(() => observation({ ...manifest, participants: [{ ...lead, client: 'other' }] }, unusable, readClaude), /Unknown participant client/);
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
});

test('private closeout validates immutable registration, unavailable windows and duplicate exclusion', async () => {
  const { observation, register } = await import('../scripts/factory/closeout.mjs');
  const directory = mkdtempSync(join(tmpdir(), 'factory-closeout-test-'));
  const start = '2026-01-01T00:00:00.000Z';
  const middle = '2026-01-01T00:00:01.000Z';
  const end = '2026-01-01T00:00:02.000Z';
  const key = '071f77ba-0db3-4068-8489-fd0f5d777f8a';
  const unit = { input_tokens: 10, cached_input_tokens: 4, cache_write_input_tokens: 0,
    output_tokens: 2, reasoning_output_tokens: 1, total_tokens: 12 };
  const record = (timestamp, response_id, turn_usage) => ({
    timestamp, thread_id: key, session_id: 'fixture', turn_id: 'fixture',
    response_id, usage: unit, turn_token_usage: turn_usage,
  });
  const before = record(middle, 'first', unit);
  const after = record(end, 'second', Object.fromEntries(Object.entries(unit).map(([key, value]) => [key, value * 2])));
  const window = (after, through, attempt, status, phase) => ({ after, through, attempt, status, phase });
  const manifest = {
    task_id: 'fixture', label: 'SYNTHETIC test only', task_class: 'Fixture', revision: 'fixture',
    quality_evidence: 'Fixture', accepted: false, investment_type: 'one_time_learning', context_class: 'narrow',
    participants: [
      { id: 'lead', role: 'Implementation', model: 'fixture', effort: null, parent: null, rollout: key,
        segments: [window(start, middle, 1, 'failed', 'Implementation'), window(middle, end, 2, 'completed', 'Learning')] },
      { id: 'review', role: 'Reviewer', model: 'Unavailable', effort: null, parent: 'lead', rollout: null,
        segments: [window(start, end, 1, 'interrupted', 'Review')] },
    ],
  };
  const native = (_, start) => start === middle
    ? { records: [after], preceding: [before], tools: 2 } : { records: [before], tools: 1 };
  try {
    const candidate = observation(manifest, native);
    assert.deepEqual(candidate.bundle.runs.map(({ total_tokens, coverage, included_in_aggregate }) =>
      [total_tokens, coverage, included_in_aggregate]), [[12, 'complete_core', false], [12, 'complete_core', false], [null, 'unavailable', false]]);
    const first = register(directory, 'fixture', candidate);
    const html = readFileSync(first.dashboard, 'utf8');
    assert.match(html, /Registered task observations/);
    assert.match(html, /SYNTHETIC test only/);
    assert.match(html, /"total_tokens":null/);
    assert.match(html, /"dimension":"phase","label":"Learning"/);
    assert.match(html, /"dimension":"agent","label":"Reviewer"/);
    assert.equal(register(directory, 'fixture', candidate).replay, true);
    assert.equal(readFileSync(first.dashboard, 'utf8'), html);
    assert.throws(() => register(directory, 'fixture', observation({ ...manifest, label: 'changed' }, native)), /Conflicting immutable/);
    assert.throws(() => register(directory, 'second', observation({ ...manifest, task_id: 'second' }, native)), /Overlapping|Conflicting response/);
    assert.throws(() => observation({ ...manifest, participants: [{ ...manifest.participants[0], parent: 'lead' }] }, native), /cyclic/);
    assert.equal(candidate.bundle.outcomes[0].public, false);
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
});

test('historical public proposal has only approved-shape aggregates and observation bounds', async () => {
  const { validPublicProjection } = await import('../scripts/factory-telemetry.mjs');
  const directory = mkdtempSync(join(tmpdir(), 'factory-proposal-test-'));
  const output = join(directory, 'proposal.json');
  try {
    const result = spawnSync(process.execPath, ['scripts/factory/propose-evidence.mjs', output], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const proposed = readJson(output);
    const { historical_evidence, ...baseline } = proposed;
    assert.deepEqual(baseline, readJson('content/factory/telemetry-v1.0.0.json'));
    assert.deepEqual(historical_evidence, {
      observations: 9, measured_observations: 7, passing_tests: 50, html_pages: 103, verification_revision: '0ffce31',
      earlier_first_k: 131, later_first_k: 24, earlier_peak_k: 172, later_peak_k: 120,
    });
    const schema = readJson('schemas/factory-telemetry-public-v1.0.0.schema.json');
    assert.throws(() => validPublicProjection({ ...proposed, historical_evidence: { ...historical_evidence, private_session: 'canary' } }, schema), /not allowed/);
    assert.throws(() => validPublicProjection({ ...proposed, historical_evidence: { ...historical_evidence, measured_observations: 10 } }, schema), /do not reconcile/);
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
});

test('private report output is owner-only and replaces hardlinks without modifying the linked file', () => {
  const directory = mkdtempSync(join(tmpdir(), 'factory-private-report-test-'));
  try {
    const retained = join(directory, 'retained.html');
    const dashboard = join(directory, 'dashboard.html');
    const projection = join(directory, 'projection.json');
    const capture = join(directory, 'capture.json');
    writeFileSync(retained, 'retained evidence');
    linkSync(retained, dashboard);
    writeFileSync(capture, JSON.stringify({ streams: [], aggregate_reason: 'Unavailable' }));
    const result = spawnSync(process.execPath, ['scripts/factory-telemetry.mjs', '--capture', capture,
      '--out-dashboard', dashboard, '--out-public', projection], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(retained, 'utf8'), 'retained evidence');
    assert.match(readFileSync(dashboard, 'utf8'), /Private runtime capture/);
    assert.equal(statSync(dashboard).mode & 0o777, 0o600);
    assert.equal(statSync(projection).mode & 0o777, 0o600);
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
});

test('canonical dashboard associates private quality and reuses comparison gates without double counting', async (t) => {
  const { storeSnapshot } = await import('../scripts/factory/execution-store.mjs');
  const directory = mkdtempSync(join(tmpdir(), 'factory-canonical-report-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const evidence = join(directory, 'evidence.json');
  const resultJson = join(directory, 'public.json');
  const dashboard = join(directory, 'dashboard.html');
  const started_at = '2026-12-05T10:00:00.000Z';
  const finished_at = '2026-12-05T10:01:00.000Z';
  const outcomes = ['a', 'b', 'c', 'd'].map((key, index) => {
    const id = key.repeat(64);
    const charge = String(index).repeat(64);
    const model = index < 2 ? 'Reference' : 'Candidate';
    const out = index < 2 ? 20 : 10;
    const usage = { input_tokens: 80, cached_input_tokens: 30, cache_write_input_tokens: 0,
      output_tokens: out, reasoning_output_tokens: 7, total_tokens: 80 + out };
    storeSnapshot(directory, { id, parent_id: null, type: 'owner_prompt', source: 'codex_rollout',
      schema_version: '1.0.0', started_at, finished_at, outcome: 'completed',
      configured_model: model, configured_effort: 'medium',
      coverage: { responses: 'reconciled' }, own_usage: usage, inclusive_usage: null, tools: [], delegates: [],
      requests: [{ id: charge, type: 'model_request', parent_id: id, usage }] });
    const fixture = task(key);
    return { ...fixture, public: false, run_ids: [], comparison_group: 'cohort',
      comparison_reference: index < 2, matched_case_id: index % 2 ? 'second' : 'first',
      configuration: { ...fixture.configuration, factory_version: 'fixture', model },
      observation: { source_heading: key, quality_evidence: '<private-evidence>', boundary: 'Fixture' },
      canonical_execution_id: id, canonical_inclusion: { execution_id: id,
        basis: 'independently_verified_native_boundaries', evidence_digest: 'f'.repeat(64),
        streams: [{ execution_id: id, finished_at, charge_ids: [charge] }],
      } };
  });
  const render = () => {
    writeFileSync(evidence, JSON.stringify(bundle([], outcomes)), { mode: 0o600 });
    return spawnSync(process.execPath, ['scripts/factory-telemetry.mjs', '--canonical-store', directory,
      '--canonical-evidence', evidence, '--out-public', resultJson, '--out-dashboard', dashboard], { encoding: 'utf8' });
  };
  const result = render();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readJson(resultJson), readJson('content/factory/telemetry-v1.0.0.json'));
  let html = readFileSync(dashboard, 'utf8');
  assert.match(html, /data-filter-model="Candidate"/);
  assert.match(html, /data-filter-skill="Skill A Skill B"/);
  assert.match(html, /&lt;private-evidence&gt;/);
  assert.match(html, /Canonical matched configuration evidence[\s\S]*<td>90<\/td><td>non-dominated<\/td>/);
  const script = [...html.matchAll(/<script>([\s\S]+?)<\/script>/g)].at(-1)[1];
  const listeners = {};
  const models = ['Reference', 'Candidate'].map((model, index) => {
    const stream = `root-${index}`;
    const row = {
      dataset: { canonicalStream: stream },
      getAttribute(name) { return name === 'data-filter-model' ? model : null; },
    };
    const breakdown = { dataset: { canonicalBreakdown: stream } };
    return {
      dataset: { canonicalDate: '2026-12-05' },
      querySelectorAll(selector) {
        if (selector === '[data-canonical-stream]') return [row];
        if (selector === '[data-canonical-breakdown]') return [breakdown];
        throw new Error(`Unexpected dashboard selector ${selector}`);
      },
      row,
      breakdown,
    };
  });
  const controls = Object.fromEntries(['from', 'to', 'field', 'query'].map((name) => ['canonical-' + name,
    { value: '', addEventListener: (_, fn) => { listeners[name] = fn; } }]));
  controls['canonical-field'].value = 'model';
  controls['canonical-query'].value = 'candidate';
  controls['canonical-count'] = {};
  controls['canonical-prompts'] = { querySelectorAll: () => models };
  runInNewContext(script, { document: { getElementById: (key) => controls[key] } });
  listeners.query();
  assert.equal(models[0].hidden, true);
  assert.equal(models[1].hidden, false);
  assert.equal(models[0].row.hidden, true);
  assert.equal(models[0].breakdown.hidden, true);
  assert.equal(models[1].row.hidden, false);
  assert.equal(models[1].breakdown.hidden, false);
  assert.equal(controls['canonical-count'].textContent, '1 of 2 prompts');
  delete outcomes[2].canonical_inclusion;
  assert.equal(render().status, 0);
  html = readFileSync(dashboard, 'utf8');
  assert.doesNotMatch(html, /<td>90<\/td><td>non-dominated/);
  assert.match(html, /Inclusive tokens Unavailable/);
});

test('experiment windows retain missing values and reject overlap within a stream', async () => {
  const { validPublicProjection } = await import('../scripts/factory-telemetry.mjs');
  const data = readJson('content/factory/telemetry-v1.0.0.json');
  const schema = readJson('schemas/factory-telemetry-public-v1.0.0.schema.json');
  const window = {
    stream: 'parent', phase: 'Verification fixture', model: null, effort: null,
    after: '2026-01-01T00:00:00.000Z', through: '2026-01-01T00:01:00.000Z',
    coverage: 'complete_core', outcome: 'failed', attempt: 2,
    input: 20, cached: 0, output: 5, reasoning: 3, total: 25, tools: null, responses: 1,
  };
  const experiment = {
    id: 'experiment-fixture', date: '2026-01-01', label: 'Experiment fixture',
    task_class: 'Test fixture', status: 'incomplete', result: 'Fixture evidence',
    planningPromptsMatched: 2, planningPromptsWithUsage: 0, pendingTail: true,
    windows: [window, { ...window, stream: 'reviewer', coverage: 'partial', input: null }],
  };
  const candidate = { ...data, experiments: [experiment] };
  assert.equal(validPublicProjection(candidate, schema), candidate);
  assert.deepEqual(candidate.measurement, data.measurement);
  assert.deepEqual(candidate.observations, data.observations);
  const invalid = patch => ({ ...candidate, experiments: [{ ...experiment, ...patch }] });
  const unregistered = { ...experiment };
  delete unregistered.id;
  assert.throws(() => validPublicProjection({ ...candidate, experiments: [unregistered] }, schema), /stable identity/);
  assert.throws(() => validPublicProjection(invalid({ windows: [window, window] }), schema), /window bounds/);
  assert.throws(() => validPublicProjection(invalid({ windows: [{ ...window, total: 28 }] }), schema), /window bounds/);
  assert.throws(() => validPublicProjection(invalid({ windows: [{ ...window, account_id: 'PRIVATE' }] }), schema), /not allowed/);
  assert.throws(() => validPublicProjection(invalid({ planningPromptsWithUsage: 3 }), schema), /planning coverage/);
});

test('public projections reject an estimate without reconciled rate evidence', () => {
  const snapshot = readJson('content/factory/telemetry-v1.0.0.json');
  const schema = readJson('schemas/factory-telemetry-public-v1.0.0.schema.json');
  snapshot.measurement.estimated_rate_cost = 1;
  snapshot.measurement.cost_currency = 'USD';
  assert.throws(() => validPublicProjection(snapshot, schema), /estimate lacks reconciled rate evidence/);
});

test('declared retries must reconcile to consecutive measured attempts before break-even', () => {
  const ids = ['a', 'b', 'c', 'd', 'investment'];
  const runs = ids.map((id, index) => coherentRun(id, index < 2 ? 150 : 100));
  const cohort = ids.slice(0, 4).map((id, index) => task(id, {
    retry_count: index === 2 ? 1 : 0,
    comparison_group: 'retry-coverage', comparison_reference: index < 2,
    matched_case_id: index % 2 ? 'second' : 'first',
    configuration: { ...task(id).configuration, model: index < 2 ? 'Reference' : 'Candidate' },
  }));
  const investment = task('investment', { investment_type: 'one_time_learning', learning_comparison_group: 'retry-coverage' });
  const missing = execute(bundle(runs, [...cohort, investment])).data;
  assert.ok(missing.comparisons.every((row) => row.tokens_per_accepted_task === null));
  assert.equal(missing.learning_roi.break_even_accepted_tasks, null);
  const retry = coherentRun('c', 90, { attempt: 2, started_at: '2026-12-05T10:01:00Z' });
  const timed = runs.map((entry) => entry.run_id === 'c' ? { ...entry, ended_at: '2026-12-05T10:00:00Z' } : entry);
  const unrelated = { ...retry, run_id: 'other', experiment_id: 'other' };
  const unrelatedCases = cohort.map((entry) => entry.task_id === 'c' ? { ...entry, run_ids: ['c', unrelated.run_id] } : entry);
  assert.equal(execute(bundle([...timed, unrelated], [...unrelatedCases, investment])).data.learning_roi.break_even_accepted_tasks, null);
  assert.equal(execute(bundle([...timed, { ...retry, started_at: '2026-12-05T09:59:00Z' }],
    [...cohort, investment])).data.learning_roi.break_even_accepted_tasks, null);
  const partial = timed.map((entry) => entry.run_id === 'c'
    ? { ...entry, started_at: '2026-12-05T10:00:00Z', ended_at: null } : entry);
  const untimedRetry = { ...retry, started_at: null, ended_at: null };
  const outOfOrder = { ...untimedRetry, ended_at: '2026-12-05T09:59:00Z' };
  assert.equal(execute(bundle([...partial, outOfOrder], [...cohort, investment])).data.learning_roi.break_even_accepted_tasks, null);
  const twoRetries = cohort.map((entry) => entry.task_id === 'c' ? { ...entry, retry_count: 2 } : entry);
  const afterGap = execute(bundle([...partial, untimedRetry, { ...outOfOrder, attempt: 3 }], [...twoRetries, investment])).data;
  assert.equal(afterGap.learning_roi.break_even_accepted_tasks, null);
  const complete = execute(bundle([...timed, retry], [...cohort, investment])).data;
  assert.equal(complete.comparisons.find((row) => row.candidate.includes(' · Candidate · ')).tokens_per_accepted_task, 145);
  assert.equal(complete.learning_roi.break_even_accepted_tasks, 20);
  const rollup = runs.map((entry) => entry.run_id === 'c' ? { ...entry, accounting_scope: 'inclusive_rollup' } : entry);
  assert.equal(execute(bundle(rollup, [...cohort, investment])).data.learning_roi.break_even_accepted_tasks, null);
});

test('public monetary approval binds the exact row and cannot come from its own flag', () => {
  const snapshot = readJson('content/factory/telemetry-v1.0.0.json');
  const schema = readJson('schemas/factory-telemetry-public-v1.0.0.schema.json');
  const row = { task_class: 'Fixture', candidate: 'Fixture candidate', sample_size: 2, quality_equivalent: true,
    coverage_percent: 100, tokens_per_accepted_task: 100, cached_input_per_accepted_task: 30,
    uncached_input_per_accepted_task: 50, actual_cost_per_accepted_task: null, estimated_cost_per_accepted_task: 987.65,
    cost_currency: 'USD', cost_basis: 'rate estimate only', elapsed_seconds: 1, retries: 0,
    verdict: 'eligible', reason: 'Fixture', estimated_rate_evidence: true };
  const projection = validPublicProjection({ ...snapshot, comparisons: [row] }, schema);
  assert.throws(() => requireApprovedPublicMoney(projection, []), /matching reviewed approval/);
  const approval = createHash('sha256').update(JSON.stringify(['comparison', row])).digest('hex');
  assert.doesNotThrow(() => requireApprovedPublicMoney(projection, [approval]));
  row.estimated_cost_per_accepted_task += 1;
  assert.throws(() => requireApprovedPublicMoney(projection, [approval]), /matching reviewed approval/);
  assert.throws(() => requireApprovedPublicMoney(snapshot, [approval]), /no matching public figure/);
});
