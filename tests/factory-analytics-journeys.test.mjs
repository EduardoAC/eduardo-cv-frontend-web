import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { digest, openLedger, recordLive, recordOriginalDigest } from '../scripts/factory/evolution-ledger.mjs';
import { publicationRows } from '../scripts/factory/analytics-projection.mjs';
import { publishAnalyticsBundle, verifyAnalyticsDelivery, verifyAnalyticsSnapshot } from '../scripts/factory/analytics-publication.mjs';
import { fixture, relationshipFixture, version } from './fixtures/factory-analytics-ledger.mjs';

test('O03/O05/O06/O14/O15/O20: static publication counts, model periods, stable files and recovery', (t) => {
  const sample = fixture(t);
  const target = path.join(sample.directory, 'published');
  const policy = path.join(sample.directory, 'public-policy.json');
  fs.writeFileSync(policy, JSON.stringify({ version: 1, approvals: [], approvedModels: ['example-a', 'example-b'] }), { mode: 0o600 });
  const publish = (cutoff) => sample.command('publish', target, cutoff, policy);
  const read = (file) => JSON.parse(fs.readFileSync(path.join(target, file), 'utf8'));
  const manifest = () => read('manifest.json');
  const data = (index, logical) => read(index.datasets[logical].file);
  publish(version);
  const first = manifest();
  const manifestBytes = fs.readFileSync(path.join(target, 'manifest.json'));
  for (const row of sample.rows) assert.ok(!manifestBytes.includes(row.id) && !manifestBytes.includes(row.workflow));
  const overview = data(first, 'overview/average-tokens.json');
  assert.equal(overview.payload.totalTrackedPromptCount, 4);
  assert.equal(overview.payload.totalMeasuredPromptCount, 3);
  assert.deepEqual(overview.payload.periods.week.map(({ bucketStartUtc, trackedPromptCount, measuredPromptCount, tokenSum }) =>
    [bucketStartUtc.slice(0, 10), trackedPromptCount, measuredPromptCount, tokenSum]),
  [['2026-05-25', 1, 1, 100], ['2026-06-01', 3, 2, 300]]);
  assert.deepEqual(overview.payload.periods.month.map(({ meanTokens }) => meanTokens), [100, 150]);
  const archive = data(first, 'analytics/measured-archive.json');
  assert.equal(archive.payload.openPendingCount, 1);
  assert.equal(archive.payload.usage.totalTokens, 400);
  const historical = data(first, 'analytics/historical-consumption.json').payload;
  const modelA = historical.modelOptions.find(({ label }) => label.includes('example-a'));
  const modelB = historical.modelOptions.find(({ label }) => label.includes('example-b'));
  assert.notEqual(modelA.id, modelB.id);
  assert.deepEqual(historical.periods.week.filter(({ modelId }) => modelId === modelB.id)
    .map(({ meanTokens, meanEstimatedCost }) => [meanTokens, meanEstimatedCost]), [[0, null]]);
  for (const { file } of Object.values(first.datasets)) {
    const raw = fs.readFileSync(path.join(target, file), 'utf8');
    assert.doesNotMatch(raw, /FIXTURE PRIVATE PROMPT|<script>/);
    for (const row of sample.rows) {
      assert.ok(!raw.includes(row.id) && !raw.includes(row.workflow), file);
    }
  }
  publish(version);
  assert.deepEqual(manifest(), first);
  const db = openLedger(sample.ledger);
  try {
    recordLive(db, { ...sample.rows[4], finished: '2026-06-02T12:30:00.000Z',
      cutoff: '2026-06-02T12:30:01.000Z', outcome: 'completed',
      usage: { total_tokens: 700, input_tokens: 700, output_tokens: 0, cached_input_tokens: 0 } });
  } finally {
    db.close();
  }
  publish('2026-06-02T13:00:00.000Z');
  const latest = manifest();
  assert.notEqual(latest.datasets['overview/average-tokens.json'].file, first.datasets['overview/average-tokens.json'].file);
  assert.deepEqual(latest.datasets['analytics/efficiency-evidence.json'], first.datasets['analytics/efficiency-evidence.json']);
  assert.equal(data(first, 'overview/average-tokens.json').payload.totalTrackedPromptCount, 4);
  assert.equal(data(latest, 'overview/average-tokens.json').payload.totalTrackedPromptCount, 5);
  assert.throws(() => publish('invalid-cutoff'), /cutoff/i);
  assert.deepEqual(manifest(), latest);
});

test('R02: public generation preserves classified cohorts and bounded comparisons', (t) => {
  const sample = fixture(t);
  const target = path.join(sample.directory, 'classified');
  const policy = path.join(sample.directory, 'classification-policy.json');
  fs.writeFileSync(policy, JSON.stringify({ version: 1, approvals: [], approvedModels: ['example-a', 'example-b'] }), { mode: 0o600 });
  sample.command('publish', target, '2026-12-19T12:00:00.000Z', policy);
  const manifest = JSON.parse(fs.readFileSync(path.join(target, 'manifest.json'), 'utf8'));
  const data = logical => JSON.parse(fs.readFileSync(path.join(target, manifest.datasets[logical].file), 'utf8')).payload;
  const { taxonomyVersion, categories } = data('analytics/categories.json');
  const category = (dimension, label) => categories.find(row => row.dimension === dimension && row.label === label);
  assert.equal(taxonomyVersion, 'factory-prompt-v1');
  assert.equal(category('domain', 'factory').trackedPromptCount, 4);
  assert.equal(category('complexity', 'small').measuredPromptCount, 3);
  assert.equal(category('complexity', 'Unknown').meanTokens, null);
  assert.equal(category('intent', 'Unknown').trackedPromptCount, 4);
  assert.equal(category('model', 'example-b (Codex)').periods.week[0].meanTokens, 0);
  assert.equal(category('workflow', 'Unknown').trackedPromptCount, 4);
  assert.equal(category('version', 'Unknown').trackedPromptCount, 4);
  const efficiency = data('analytics/efficiency-evidence.json');
  assert.deepEqual(efficiency.comparisons.map(row => row.tokensSavedPerAcceptedExecution), [793, 778, 851]);
  assert.ok(efficiency.comparisons.every(row => row.estimatedSavings === null));
  const evolution = data('analytics/evolution.json');
  assert.ok(evolution.versions.length > 0 && evolution.improvements.length > 0);
  assert.ok(evolution.improvements.every(row => row.tokensSavedPerAcceptedExecution === null && row.executionsToRecover === null));
});

test('R03: generator emits reciprocal relationships from observed invocation evidence', (t) => {
  const target = relationshipFixture(t);
  const manifest = JSON.parse(fs.readFileSync(path.join(target, 'manifest.json'), 'utf8'));
  const data = logical => JSON.parse(fs.readFileSync(path.join(target, manifest.datasets[logical].file), 'utf8')).payload;
  const reviewer = 'agents/engineering-quality-reviewer';
  const skill = 'skills/software-factory';
  const tool = 'tools/shell';
  for (const [left, right, basis, calls, prompts, duration] of [
    [reviewer, skill, 'Direct invocation', 1, 1, 110],
    [reviewer, tool, 'Delegated invocation', 1, 1, 200],
    [skill, tool, 'Co-occurrence in the same prompt', 4, 2, null],
  ]) {
    const [rightKind, rightSlug] = right.split('/');
    const [leftKind, leftSlug] = left.split('/');
    const { slug: forwardSlug, name: forwardName, direction: forwardDirection, ...forward } = data(left + '/' + rightKind + '.json').relationships[0];
    const { slug: reverseSlug, name: reverseName, direction: reverseDirection, ...reverse } = data(right + '/' + leftKind + '.json').relationships[0];
    assert.equal(forwardSlug, rightSlug);
    assert.equal(reverseSlug, leftSlug);
    assert.ok(forwardName && reverseName);
    assert.deepEqual(forward, reverse);
    assert.equal(forwardDirection, calls === 4 ? 'shared' : 'outbound');
    assert.equal(reverseDirection, calls === 4 ? 'shared' : 'inbound');
    assert.equal(forward.relationshipBasis, basis);
    assert.equal(forward.invocationCount, calls);
    assert.equal(forward.distinctPromptCount, prompts);
    assert.equal(forward.duration, duration);
    assert.equal(forward.firstUseBucket, '2026-05-31');
    assert.equal(forward.lastUseBucket, prompts === 2 ? '2026-06-01' : '2026-05-31');
    assert.equal(forward.estimatedCost, null);
    assert.deepEqual(forward.coverage, { eligibleCount: calls, measuredCount: 0, provisionalCount: 0, unknownCount: calls });
  }
  assert.deepEqual(data('agents/design-style-reviewer/skills.json').relationships, []);
});

test('O15: invalid exact-disclosure approvals fail before the current snapshot moves', (t) => {
  const sample = fixture(t);
  const target = path.join(sample.directory, 'published');
  const file = path.join(sample.directory, 'approval.json');
  const evidenceFile = path.join(sample.directory, 'source-prompt.txt');
  const text = 'A synthetic private original with meaningful whitespace.\n  <literal>\n';
  const digestText = (content) => createHash('sha256').update(content).digest('hex');
  fs.writeFileSync(evidenceFile, text, { mode: 0o600 });
  sample.command('publish', target, version);
  const manifestFile = path.join(target, 'manifest.json');
  const manifest = fs.readFileSync(manifestFile, 'utf8');
  const publicFiles = Object.values(JSON.parse(manifest).datasets).map(({ file }) => file);
  const readPublicFiles = () => publicFiles.map(file => fs.readFileSync(path.join(target, file), 'utf8'));
  const originalFiles = readPublicFiles();
  const uniqueMarker = 'A synthetic private original with meaningful whitespace.';
  assert.ok(!manifest.includes(uniqueMarker) && originalFiles.every(contents => !contents.includes(uniqueMarker)));
  const entry = {
    slug: 'seo-migration-launch', promptId: sample.rows[1].id, source: evidenceFile,
    contentSha256: digestText(text), approvalRef: 'synthetic-reviewed-approval',
  };
  for (const [approval, failure] of [
    [{ ...entry, contentSha256: digestText(text.trim()) }, /disclosure.*digest|content.*digest/i],
    [{ ...entry, promptId: digest('missing prompt') }, /disclosure.*prompt|prompt.*unavailable/i],
    [{ ...entry, estimatedCost: 1, currency: 'USD' }, /disclosure.*field|unsupported.*cost/i],
  ]) {
    fs.writeFileSync(file, JSON.stringify({ version: 1, approvals: [approval] }), { mode: 0o600 });
    assert.throws(() => sample.command('publish', target, version, file), failure);
    assert.equal(fs.readFileSync(manifestFile, 'utf8'), manifest);
    assert.deepEqual(readPublicFiles(), originalFiles);
  }
});

test('O15: the real publication validator rejects a damaged root or unsupported cost before changing a valid release', (t) => {
  const sample = fixture(t);
  const target = path.join(sample.directory, 'published');
  const cutoff = '2026-12-19T12:00:00.000Z';
  sample.command('publish', target, cutoff);
  const manifestFile = path.join(target, 'manifest.json');
  const bytes = fs.readFileSync(manifestFile);
  const assets = Object.values(JSON.parse(bytes).datasets).map(entry => [entry.file, fs.readFileSync(path.join(target, entry.file))]);
  const db = openLedger(sample.ledger, true);
  try {
    for (const [modify, failure] of [
      [bundle => delete bundle.get('prompts/seo-migration-launch/detail.json').payload.orchestrator, /Missing required/],
      [bundle => bundle.get('prompts/seo-migration-launch/detail.json').payload.orchestrator = {}, /root projection/],
      [bundle => bundle.get('analytics/historical-consumption.json').payload.periods.day[0].estimatedCostSum = { value: 123, currency: 'USD' }, /Unsupported monetary/],
      [bundle => bundle.get('analytics/historical-consumption.json').payload.periods.day[0].meanEstimatedCost = 1, /Unsupported monetary/],
    ]) {
      const { output, coverage } = publicationRows(db, cutoff, new Map());
      modify(output);
      assert.throws(() => publishAnalyticsBundle(target, cutoff, output, coverage), failure);
      assert.deepEqual(fs.readFileSync(manifestFile), bytes);
      for (const [file, expected] of assets) assert.deepEqual(fs.readFileSync(path.join(target, file)), expected);
    }
  } finally { db.close(); }
});

test('O07/O15: exact reviewed text is emitted only for the matching native and published root boundaries', (t) => {
  const sample = fixture(t);
  const target = path.join(sample.directory, 'published');
  const text = 'Keep this exact first run.\n\n  <literal> & whitespace\n';
  const textHash = createHash('sha256').update(text).digest('hex');
  const receipt = JSON.parse(fs.readFileSync(new URL('../content/factory/prompt-receipts/seo-migration-launch.json', import.meta.url)));
  const root = receipt.streams.find(row => row.parent === null);
  const id = digest('synthetic-reviewed-prompt');
  const originalFile = path.join(sample.directory, 'original.txt');
  const approvalFile = path.join(sample.directory, 'approval.json');
  fs.writeFileSync(originalFile, text, { mode: 0o600 });
  fs.writeFileSync(approvalFile, JSON.stringify({ version: 1, approvals: [{
    slug: receipt.id, promptId: id, source: originalFile, contentSha256: textHash, approvalRef: 'synthetic consent',
  }] }), { mode: 0o600 });
  const db = openLedger(sample.ledger);
  try {
    recordLive(db, { ...sample.rows[1], id, started: receipt.started, finished: receipt.finished,
      cutoff: receipt.cutoff, usage: root.exclusive });
    recordOriginalDigest(db, id, textHash);
  } finally { db.close(); }
  sample.command('publish', target, '2026-12-19T13:00:00.000Z', approvalFile);
  const manifest = JSON.parse(fs.readFileSync(path.join(target, 'manifest.json')));
  const entry = manifest.datasets['prompts/' + receipt.id + '/detail.json'];
  const disclosure = JSON.parse(fs.readFileSync(path.join(target, entry.file))).payload.originalPromptDisclosure;
  assert.deepEqual(disclosure, { status: 'approved', originalFirstRunTextIfApproved: text,
    approvedContentDigestIfApproved: textHash });
});

test('O05/O06: the cutoff excludes future UTC prompt starts and separately scopes approved reference data', (t) => {
  const sample = fixture(t);
  const target = path.join(sample.directory, 'published');
  const cutoff = '2026-06-02T00:30:00.000Z';
  sample.command('publish', target, cutoff);
  const manifest = JSON.parse(fs.readFileSync(path.join(target, 'manifest.json')));
  const get = name => JSON.parse(fs.readFileSync(path.join(target, manifest.datasets[name].file))).payload;
  assert.equal(get('analytics/measured-archive.json').openPendingCount, 0);
  assert.equal(get('analytics/published-prompts.json').approvedPromptCount, 0);
  assert.ok(!Object.keys(manifest.datasets).some(name => name.startsWith('prompts/')));
  assert.equal(get('tools/shell/overview.json').dateRange.through, null);
  assert.ok(get('overview/original-evolution-consumption.json').sourceCutoffUtc > cutoff);
  assert.equal(get('overview/average-tokens.json').totalTrackedPromptCount, 4);
});

test('O15/O20: rehashed envelopes and swapped logical paths cannot pass static release verification', (t) => {
  const sample = fixture(t);
  const target = path.join(sample.directory, 'published');
  sample.command('publish', target, version);
  const manifest = JSON.parse(fs.readFileSync(path.join(target, 'manifest.json')));
  const key = 'analytics/measured-archive.json';
  const asset = JSON.parse(fs.readFileSync(path.join(target, manifest.datasets[key].file)));
  const isolated = path.join(sample.directory, 'misbound');
  fs.cpSync(target, isolated, { recursive: true });
  const file = path.join(isolated, 'manifest.json');
  const bytes = JSON.stringify({ ...asset, privatePromptText: 'SYNTHETIC_UNAPPROVED_PRIVATE_MARKER' }) + '\n';
  const digestBytes = value => createHash('sha256').update(value).digest('hex');
  const sha256 = digestBytes(bytes);
  fs.writeFileSync(path.join(isolated, 'assets', sha256 + '.json'), bytes);
  manifest.datasets[key] = { file: 'assets/' + sha256 + '.json', sha256, schemaVersion: 1 };
  fs.writeFileSync(file, JSON.stringify(manifest));
  assert.throws(() => verifyAnalyticsSnapshot(isolated), /manifest identity/);
  manifest.snapshotId = digestBytes(JSON.stringify({ cutoff: manifest.cutoffUtc, datasets: manifest.datasets }) + '\n');
  fs.writeFileSync(file, JSON.stringify(manifest));
  assert.throws(() => verifyAnalyticsSnapshot(isolated), /dataset envelope/);
  assert.doesNotThrow(() => verifyAnalyticsSnapshot(target));
});

test('O14/O20: retained releases stay valid when the current contract grows, but still fail closed on privacy', (t) => {
  const sample = fixture(t);
  const target = path.join(sample.directory, 'published');
  sample.command('publish', target, version);
  const releases = path.join(target, 'releases');
  const [release] = fs.readdirSync(releases);
  const retained = JSON.parse(fs.readFileSync(path.join(releases, release), 'utf8'));
  const digestBytes = value => createHash('sha256').update(value).digest('hex');
  const rebind = (datasets, folder) => {
    const manifest = { ...retained, datasets };
    manifest.snapshotId = digestBytes(JSON.stringify({ cutoff: manifest.cutoffUtc, datasets }) + '\n');
    fs.rmSync(path.join(folder, 'releases', release));
    fs.writeFileSync(path.join(folder, 'releases', manifest.snapshotId + '.json'), JSON.stringify(manifest));
  };
  // An older release that predates a dataset the current contract now requires.
  const older = path.join(sample.directory, 'older');
  fs.cpSync(target, older, { recursive: true });
  const previous = Object.fromEntries(Object.entries(retained.datasets).filter(([name]) => name !== 'tools/shell/overview.json'));
  rebind(previous, older);
  assert.doesNotThrow(() => verifyAnalyticsDelivery(older));
  // A retained release still cannot carry an unapproved field.
  const leaking = path.join(sample.directory, 'leaking');
  fs.cpSync(target, leaking, { recursive: true });
  const key = 'analytics/measured-archive.json';
  const asset = JSON.parse(fs.readFileSync(path.join(target, retained.datasets[key].file)));
  const payload = { ...asset.payload, privatePromptText: 'SYNTHETIC_UNAPPROVED_PRIVATE_MARKER' };
  const envelope = { ...asset, payload };
  envelope.snapshotId = digestBytes(JSON.stringify({ logicalPath: envelope.logicalPath, scope: envelope.scope,
    units: envelope.units, method: envelope.method, coverage: envelope.coverage, payload }) + '\n');
  const bytes = JSON.stringify(envelope) + '\n';
  const sha256 = digestBytes(bytes);
  fs.writeFileSync(path.join(leaking, 'assets', sha256 + '.json'), bytes);
  rebind({ ...retained.datasets, [key]: { file: 'assets/' + sha256 + '.json', sha256, schemaVersion: 1 } }, leaking);
  assert.throws(() => verifyAnalyticsDelivery(leaking), /Unexpected public payload field/);
  // A retained release cannot introduce a path outside the registry.
  const foreign = path.join(sample.directory, 'foreign');
  fs.cpSync(target, foreign, { recursive: true });
  rebind({ ...retained.datasets, 'analytics/unregistered.json': retained.datasets[key] }, foreign);
  assert.throws(() => verifyAnalyticsDelivery(foreign), /envelope|Unexpected public dataset path/);
});

test('C15: a helper model share without its own prompt publishes and reconciles', (t) => {
  const sample = fixture(t);
  const db = openLedger(sample.ledger);
  const usage = (total) => ({ total_tokens: total, input_tokens: total, cached_input_tokens: 0, cache_write_input_tokens: 0,
    uncached_input_tokens: total, output_tokens: 0, reasoning_output_tokens: null });
  try {
    recordLive(db, { id: digest(['mixed-model-prompt']), workflow: digest('fixture-workflow'), started: '2026-06-01T10:00:00.000Z',
      finished: '2026-06-01T10:00:05.000Z', cutoff: '2026-06-01T10:00:05.000Z', outcome: 'completed', provider: 'anthropic',
      requests: 3, usage: usage(1_000), modelUsage: {
        'claude-haiku-5-5': { requests: 1, usage: usage(200) }, 'claude-opus-5-5': { requests: 2, usage: usage(800) } } });
  } finally { db.close(); }
  const target = path.join(sample.directory, 'mixed');
  const policy = path.join(sample.directory, 'mixed-policy.json');
  fs.writeFileSync(policy, JSON.stringify({ version: 1, approvals: [],
    approvedModels: ['example-a', 'example-b', 'claude-opus-5-5', 'claude-haiku-5-5'] }), { mode: 0o600 });
  sample.command('publish', target, version, policy);
  const manifest = JSON.parse(fs.readFileSync(path.join(target, 'manifest.json'), 'utf8'));
  const historical = JSON.parse(fs.readFileSync(path.join(target, manifest.datasets['analytics/historical-consumption.json'].file), 'utf8')).payload;
  const id = (model) => historical.modelOptions.find(({ label }) => label.startsWith(model)).id;
  const month = (model) => historical.periods.month.filter(point => point.modelId === id(model));
  assert.deepEqual(month('claude-haiku-5-5').map(p => [p.trackedPromptCount, p.measuredPromptCount, p.tokenSum, p.meanTokens]), [[0, 0, 200, null]]);
  assert.deepEqual(month('claude-opus-5-5').map(p => [p.trackedPromptCount, p.tokenSum, p.meanTokens]), [[1, 800, 800]]);
  const all = historical.periods.month.filter(point => point.modelId === 'all').reduce((sum, p) => sum + p.tokenSum, 0);
  const models = historical.periods.month.filter(point => point.modelId !== 'all').reduce((sum, p) => sum + (p.tokenSum ?? 0), 0);
  assert.equal(models, all, 'model shares add up to the all-models total');
});
