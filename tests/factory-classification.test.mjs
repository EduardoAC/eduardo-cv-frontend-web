import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { backfill, classify, coverage, loadRules, unknown, validateRules } from '../scripts/factory/classify-history.mjs';
import { digest, getPrompt, openLedger, recordHistory } from '../scripts/factory/evolution-ledger.mjs';

const rules = loadRules();

function history(label, extra = {}) {
  return {
    id: digest(label), workflow: digest('workflow'), started: '2026-12-10T00:00:00Z',
    finished: '2026-12-10T00:01:00Z', cutoff: '2026-12-10T00:01:01Z', outcome: 'completed', provider: 'codex',
    ...extra,
  };
}

function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-classification-'));
  const db = openLedger(directory);
  t.after(() => { db.close(); fs.rmSync(directory, { recursive: true, force: true }); });
  return db;
}

test('the tracked rule table is valid, versioned and digest-addressed', () => {
  assert.match(rules.version, /^factory-classification-rules-v\d+$/);
  assert.match(rules.digest, /^[a-f0-9]{64}$/);
  assert.deepEqual(rules.dimensions, ['intent', 'domain', 'contentType', 'complexity', 'outcome']);
  assert.throws(() => validateRules({ ...rules, rules: [...rules.rules, rules.rules[0]] }), /Invalid classification rule/);
  assert.throws(() => validateRules({ ...rules, rules: [{ ...rules.rules[0], value: unknown }] }), /Invalid classification rule/);
});

test('a record with no matching metadata stays unknown in every rule-driven dimension', () => {
  const result = classify({ outcome: 'open', category: null, usage: { total_tokens: null } }, rules);
  for (const dimension of rules.dimensions) {
    assert.deepEqual(result.dimensions[dimension], { value: unknown, classificationBasis: 'unmatched', matchedRules: [] });
  }
});

test('assignments record the rule that produced them', () => {
  const result = classify({ outcome: 'failed', category: 'Unattributed', usage: { total_tokens: 2_500_000 },
    capabilities: ['agents/security-reviewer'], paths: ['scripts/factory/usage.mjs'] }, rules);
  assert.deepEqual(result.dimensions.outcome, { value: 'failed', classificationBasis: 'rule:outcome-terminal',
    matchedRules: ['outcome-terminal'] });
  assert.equal(result.dimensions.intent.value, 'Review');
  assert.equal(result.dimensions.intent.classificationBasis, 'rule:intent-delegate-reviewer');
  assert.equal(result.dimensions.domain.value, 'factory');
  assert.deepEqual(result.dimensions.domain.matchedRules, ['domain-factory-thread', 'domain-path-factory']);
  assert.equal(result.dimensions.complexity.value, 'medium');
  assert.equal(result.dimensions.contentType.value, unknown);
  assert.equal(result.rules, rules.version);
});

test('a recorded phase becomes intent, but Unattributed does not', () => {
  assert.equal(classify({ category: 'Telemetry development' }, rules).dimensions.intent.classificationBasis,
    'rule:intent-recorded-phase');
  assert.equal(classify({ category: 'Unattributed' }, rules).dimensions.intent.value, unknown);
});

test('disagreeing rules leave the dimension unknown instead of picking a winner', () => {
  const result = classify({ paths: ['app/page.tsx', 'blog/post.md'] }, rules);
  assert.deepEqual(result.dimensions.domain, { value: unknown, classificationBasis: 'conflict',
    matchedRules: ['domain-path-website', 'domain-path-editorial'] });
});

test('token bands are half-open and ignore missing or invalid measurements', () => {
  const band = (total) => classify({ usage: { total_tokens: total } }, rules).dimensions.complexity.value;
  assert.equal(band(0), 'small');
  assert.equal(band(999_999), 'small');
  assert.equal(band(1_000_000), 'medium');
  assert.equal(band(10_000_000), 'large');
  assert.equal(band(null), unknown);
  assert.equal(band(-1), unknown);
  assert.equal(classify({}, rules).dimensions.complexity.value, unknown);
});

test('coverage compares recorded fields with backfilled values', () => {
  const records = [{ outcome: 'completed', category: 'Unattributed' }, { outcome: 'completed', category: null }];
  const report = coverage(records, records.map((record) => classify(record, rules)), rules);
  assert.deepEqual(report.domain.before, { count: 0, percent: 0 });
  assert.deepEqual(report.domain.after, { count: 1, percent: 50 });
  assert.deepEqual(report.domain.byRule, { 'rule:domain-factory-thread': 1 });
  assert.deepEqual(report.outcome.after, { count: 2, percent: 100 });
  assert.deepEqual(report.intent.after, { count: 0, percent: 0 });
});

test('the ledger backfill is additive, idempotent and refuses changed rules under one version', (t) => {
  const db = fixture(t);
  recordHistory(db, history('factory', { category: 'Unattributed', usage: { total_tokens: 20_000_000 } }));
  recordHistory(db, history('plain', { outcome: 'interrupted' }));
  const before = db.prepare('SELECT id, history FROM prompts ORDER BY id').all();
  const changes = db.prepare('SELECT count(*) AS n FROM ledger_changes').get().n;

  const dry = backfill(db, rules, { dryRun: true });
  assert.equal(dry.inserted, 0);
  assert.equal(db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name = 'prompt_classifications'").get().n, 0);

  const first = backfill(db, rules, { now: '2026-12-19T00:00:00.000Z' });
  assert.deepEqual([first.classified, first.inserted, first.unchanged], [2, 2, 0]);
  assert.deepEqual(db.prepare('SELECT id, history FROM prompts ORDER BY id').all(), before);
  assert.equal(db.prepare('SELECT count(*) AS n FROM ledger_changes').get().n, changes);
  assert.equal(getPrompt(db, digest('factory')).category, 'Unattributed');

  const stored = JSON.parse(db.prepare('SELECT document FROM prompt_classifications WHERE prompt = ?').get(digest('factory')).document);
  assert.equal(stored.dimensions.domain.classificationBasis, 'rule:domain-factory-thread');
  assert.equal(stored.dimensions.complexity.value, 'large');
  const plain = JSON.parse(db.prepare('SELECT document FROM prompt_classifications WHERE prompt = ?').get(digest('plain')).document);
  assert.equal(plain.dimensions.domain.value, unknown);
  assert.equal(plain.dimensions.outcome.value, 'interrupted');

  const second = backfill(db, rules);
  assert.deepEqual([second.inserted, second.unchanged], [0, 2]);
  const altered = validateRules({ ...rules, rules: rules.rules.filter((rule) => rule.id !== 'domain-factory-thread') });
  assert.throws(() => backfill(db, altered), /without a new version/);
  assert.equal(db.prepare('SELECT count(*) AS n FROM prompt_classifications').get().n, 2);
});
