import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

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
    skill_labels: ['Skill A', 'Skill B'], skill_strategy: 'Selective', topology: 'Solo', rubric: 'v1', harness_version: 'v1', tool_state: 'same', cache_state: 'cold' },
  elapsed_seconds: 60, retry_count: 0, actual_billed_cost: null, estimated_rate_cost: null, cost_currency: null,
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

test('approved empty projection contains no synthetic results', () => {
  const data = readJson('content/factory/telemetry-v1.0.0.json');
  assert.equal(data.measurement.total_tokens, null);
  assert.deepEqual(data.series, []);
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

test('a lower token count cannot compensate for a quality regression or an unmatched case', () => {
  const refs = [task('a', { comparison_group: 'matched' }), task('b', { comparison_group: 'matched' })];
  const candidate = (id, matched_case_id, quality_score = 98) => task(id, {
    matched_case_id, quality_score, comparison_group: 'matched',
    configuration: { ...refs[0].configuration, skill_strategy: 'Different' },
  });
  const compare = (cases) => execute(bundle([run('a'), run('b'), run('c', { total_tokens: 0 }), run('d')], [...refs, ...cases])).data.comparisons;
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
