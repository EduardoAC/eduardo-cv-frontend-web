import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { buckets, periodStart, summarize } from '../lib/factory/cost-history.ts';
import { appendPublishedPrompt, requirePublishedEvolution, retainPublishedEvolution, validateEvolution } from '../scripts/factory/evolution-projection.mjs';
import { publicPromptReport, reviewedAllocations } from '../scripts/factory/prompt-breakdown.mjs';

const data = () => JSON.parse(fs.readFileSync(new URL('../content/factory/evolution-v1.1.0.json', import.meta.url)));
const row = (id, date, tokens, measured = true, estimate = null) => ({
  id, date, tokens, measured, estimate, title: id, href: '/execution/' + id, seconds: null,
});

test('reviewed prompt attribution partitions requests and strips native identities', () => {
  const nativeId = (n) => n.toString(16).padStart(64, '0');
  const tokens = [4_000_000, 1_000_000, 500_000, 3_000_000, 1_500_000];
  const usage = (total) => ({
    input_tokens: total, cached_input_tokens: 0, cache_write_input_tokens: 0,
    output_tokens: 0, reasoning_output_tokens: 0, total_tokens: total,
  });
  const root = nativeId(991);
  const shell = nativeId(992);
  const execution = {
    id: root, parent_id: null, started_at: '2026-12-01T00:00:00.000Z',
    finished_at: '2026-12-01T00:01:00.000Z', elapsed_ms: 60_000, outcome: 'completed',
    coverage: { responses: 'reconciled', cutoff: '2026-12-01T00:00:59.000Z' },
    own_usage: usage(10_000_000), delegates: [],
    requests: tokens.map((total, index) => ({ id: nativeId(index + 1), parent_id: root, usage: usage(total) })),
    tools: [{ id: shell, category: 'shell', name: 'Private command name', elapsed_ms: 25,
      finished_at: '2026-12-01T00:00:40.000Z', outcome: 'completed' }],
  };
  const evidence = {
    execution_id: root, evidence_digest: nativeId(995), basis: 'independently_verified_request_attribution',
    allocations: [['prompt', null], ['skill', 'software-factory'], ['skill', 'web-quality'], ['tool', shell]]
      .map(([kind, name], index) => ({ stream_id: root, kind, name, charge_ids: [nativeId(index + 1)] })),
  };
  const withoutReceipt = appendPublishedPrompt(data(), execution, 'synthetic-prompt', 'Synthetic prompt');
  const unattributed = publicPromptReport(withoutReceipt.executions.at(-1)).streams[0];
  assert.equal(unattributed.unallocatedTokens, 10_000_000);
  assert.equal(unattributed.promptTokens, null);
  assert.equal(unattributed.tools[0].tokens, null);
  const withReceipt = appendPublishedPrompt(data(), execution, 'synthetic-prompt', 'Synthetic prompt', evidence);
  const report = publicPromptReport(withReceipt.executions.at(-1));
  const stream = report.streams[0];
  assert.deepEqual([stream.exclusiveTokens, stream.promptTokens, stream.unallocatedTokens],
    [10_000_000, 4_000_000, 1_500_000]);
  assert.deepEqual(stream.skills.map(({ tokens }) => tokens), [1_000_000, 500_000]);
  assert.deepEqual(stream.tools, [{ category: 'shell', name: 'shell', invocations: 1, durationMs: 25, tokens: 3_000_000 }]);
  assert.ok(!JSON.stringify(report).includes(root) && !JSON.stringify(report).includes('Private command'));
  const invalidPublic = structuredClone(withReceipt);
  invalidPublic.executions.at(-1).charges[3].allocation.name = nativeId(992);
  assert.throws(() => validateEvolution(invalidPublic), /Invalid public prompt allocation/);
  assert.equal(appendPublishedPrompt(withReceipt, execution, 'synthetic-prompt', 'Synthetic prompt', evidence), withReceipt);
  const overlap = { ...evidence, allocations: [...evidence.allocations, evidence.allocations[0]] };
  assert.throws(() => reviewedAllocations(execution, overlap, ['software-factory', 'web-quality']), /Overlapping or foreign/);
  assert.throws(() => reviewedAllocations(execution, { ...evidence, allocations: [{
    ...evidence.allocations[0], charge_ids: [nativeId(99)],
  }] }, []), /Overlapping or foreign/);
});

test('execution averages use the complete cohort and a weighted denominator', () => {
  const rows = [row('a', '2026-11-29', 100), row('b', '2026-12-01', 300),
    row('c', '2026-12-02', 300), row('d', '2026-12-03', 300), row('e', '2026-12-04', 20, false)];
  assert.equal(summarize(rows, 'average').value, 250);
  assert.equal(summarize(rows, 'total').value, 1000);
  assert.equal(summarize(rows, 'average').partialCount, 1);
  assert.equal(summarize(rows, 'average').measured, 4);
  assert.equal(summarize(rows, 'average').eligible, 5);
  assert.deepEqual(buckets(rows, 'week', 'average').map(({ label, value }) => [label, value]),
    [['2026-11-23', 100], ['2026-11-30', 300]]);
});

test('missing and observed zero costs are separate, with no cross-currency average', () => {
  assert.equal(summarize([row('a', '2026-12-01', null, false)], 'average').value, null);
  assert.equal(summarize([row('a', '2026-12-01', 0)], 'average').value, 0);
  assert.equal(summarize([row('a', '2026-12-01', 10)], 'estimate').value, null);
  assert.equal(summarize([
    row('a', '2026-12-01', 10, true, { amount: 1, currency: 'USD' }),
    row('b', '2026-12-01', 10, true, { amount: 1, currency: 'GBP' }),
  ], 'estimate').value, null);
});

test('UTC Monday boundary works across months and years', () => {
  assert.equal(periodStart('2026-12-01', 'week'), '2026-11-30');
  assert.equal(periodStart('2027-01-01', 'week'), '2026-12-28');
  assert.equal(periodStart('2027-01-01', 'month'), '2027-01-01');
  const earlier = { ...row('z', '2026-12-01', 1), at: '2026-12-01T00:01:00Z' };
  const later = { ...row('a', '2026-12-01', 1), at: '2026-12-01T00:02:00Z' };
  assert.deepEqual(buckets([later, earlier], 'execution', 'total').map(({ key }) => key), ['z', 'a']);
});

test('evolution projection rejects raw fields, duplicate charges and mismatched totals', () => {
  const verified = data();
  assert.equal(validateEvolution(verified), verified);
  const raw = data();
  raw.executions[0].transcript = '/a/private/source';
  assert.throws(() => validateEvolution(raw));
  const duplicate = data();
  duplicate.executions[0].charges.push(duplicate.executions[0].charges[0]);
  assert.throws(() => validateEvolution(duplicate), /Duplicate or unowned/);
  const missing = data();
  missing.executions[0].executionComplete = false;
  missing.executions[0].streams = [];
  missing.executions[0].charges = [];
  assert.throws(() => validateEvolution(missing), /Missing root stream/);
  const unverifiedPrice = data();
  unverifiedPrice.executions[0].charges[0].estimate = { amount: 99, currency: 'USD' };
  assert.throws(() => validateEvolution(unverifiedPrice), /No reviewed public historical rate card/);
  const invalid = data();
  invalid.executions[0].streams[0].exclusive.cached_input_tokens++;
  assert.throws(() => validateEvolution(invalid), /do not reconcile/);
});

test('checked-in inventory relationships resolve and remain unique', () => {
  const inventory = JSON.parse(fs.readFileSync(new URL('../content/factory/inventory-v1.1.0.json', import.meta.url)));
  const ids = new Set(inventory.entities.map((entity) => entity.kind + '/' + entity.slug));
  const edges = new Set();
  for (const edge of inventory.edges) {
    const key = edge.from + '>' + edge.to;
    assert.ok(ids.has(edge.from) && ids.has(edge.to) && !edges.has(key));
    edges.add(key);
  }
});

test('delivery evidence keeps root arithmetic and reviewer streams separate', () => {
  const verified = data();
  const { delivery, setupUsage } = verified.feature;
  assert.equal(delivery.rootTokens, setupUsage.total_tokens + delivery.executionTokens);
  assert.equal(verified.executions.length, 1);
  assert.equal(delivery.closeout.modelRequests, 0);

  const combined = data();
  combined.feature.delivery.rootTokens += delivery.reviewers[0].tokens;
  assert.throws(() => validateEvolution(combined), /root tokens do not reconcile/);
  const inclusive = data();
  inclusive.feature.delivery.reviewers[0].inclusive = delivery.reviewers[0].tokens;
  assert.throws(() => validateEvolution(inclusive));
});

test('featured Evolution roots preserve scope, provenance and UTC bucket arithmetic', () => {
  const { delivery } = data().feature;
  const { prompts, registeredReviewers } = delivery.details;
  const rows = prompts.map(({ id, cutoff, usage }) => ({
    ...row(id, cutoff.slice(0, 10), usage.total_tokens), at: cutoff,
  }));
  assert.deepEqual(buckets(rows, 'execution', 'total').map(({ value }) => value),
    [1_362_106, 753_686, 676_914, 14_581_819]);
  assert.deepEqual(prompts.map(({ provenance }) => provenance),
    ['recovered-native', 'recovered-native', 'canonical', 'canonical']);
  for (const [period, start] of [['day', '2026-12-05'], ['week', '2026-11-30'], ['month', '2026-12-01']]) {
    const result = buckets(rows, period, 'average');
    assert.equal(result.length, 1);
    const [{ date, measured, eligible, tokens, value }] = result;
    assert.deepEqual({ date, measured, eligible, tokens, value },
      { date: start, measured: 4, eligible: 4, tokens: 17_374_525, value: 4_343_631.25 });
  }
  assert.deepEqual(prompts.reduce((sum, { usage }) => [
    sum[0] + usage.cached_input_tokens,
    sum[1] + usage.input_tokens - usage.cached_input_tokens,
    sum[2] + usage.output_tokens,
  ], [0, 0, 0]), [17_098_368, 200_309, 75_848]);
  assert.ok(delivery.reviewers.every((reviewer) => registeredReviewers[reviewer.slug] > reviewer.windows));
  const duplicate = data();
  duplicate.feature.delivery.details.prompts[1].id = prompts[0].id;
  assert.throws(() => validateEvolution(duplicate));
  const raw = data();
  raw.feature.delivery.details.prompts[0].rollout = '/private/source';
  assert.throws(() => validateEvolution(raw));
});

test('preflight replay preserves the published cohort and the release check requires it', () => {
  const published = data();
  const pending = data();
  pending.feature.delivery = null;
  pending.feature.status = 'feature-total-pending';
  assert.equal(retainPublishedEvolution(pending, null), pending);
  assert.equal(retainPublishedEvolution(pending, published), published);
  assert.throws(() => requirePublishedEvolution(pending), /requires its reconciled featured prompt cohort/);

  const missingCohort = data();
  delete missingCohort.feature.delivery.details;
  assert.throws(() => requirePublishedEvolution(missingCohort), /requires its reconciled featured prompt cohort/);

  pending.feature.setupThrough = '2026-12-05T12:52:39.532Z';
  assert.throws(() => retainPublishedEvolution(pending, published), /differs from the published Evolution boundary/);
});
