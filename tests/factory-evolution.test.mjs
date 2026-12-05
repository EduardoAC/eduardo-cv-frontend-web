import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { buckets, periodStart, summarize } from '../lib/factory/cost-history.ts';
import { validateEvolution } from '../scripts/factory/evolution-projection.mjs';

const data = () => JSON.parse(fs.readFileSync(new URL('../content/factory/evolution-v1.1.0.json', import.meta.url)));
const row = (id, date, tokens, measured = true, estimate = null) => ({
  id, date, tokens, measured, estimate, title: id, href: '/execution/' + id, seconds: null,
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
