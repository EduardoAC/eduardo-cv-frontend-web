import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { compareBenchmarks, compareCohorts, selectCohort } from '../scripts/factory/evolution-analytics.mjs';
import { captureTree } from '../scripts/factory/capture-prompt.mjs';
import { agentTraceEvidence, codexAttempt } from '../scripts/factory/codex-agent-trace.mjs';
import { canonicalDocument } from '../scripts/factory/factory-manifest.mjs';
import { digest, exportPrompts, getPrompt, openLedger, recordHistory, recordLive, recordManifest, registerImprovement } from '../scripts/factory/evolution-ledger.mjs';

function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-ledger-'));
  const db = openLedger(directory);
  t.after(() => { db.close(); fs.rmSync(directory, { recursive: true, force: true }); });
  return { directory, db };
}

function prompt(label, total) {
  return {
    id: digest(label), workflow: digest('workflow'), started: '2026-12-15T00:00:00Z',
    finished: '2026-12-15T00:01:00Z', cutoff: '2026-12-15T00:01:01Z', outcome: 'completed',
    usage: { total_tokens: total, input_tokens: total - 10, cached_input_tokens: 10, output_tokens: 10 },
    provider: 'codex', servedModel: 'a-model', reasoning: 'medium',
    raw: 'private source marker',
  };
}

test('historical and live evidence share a prompt identity and export one projected file', (t) => {
  const { directory, db } = fixture(t);
  const record = prompt('historical', 60);
  recordHistory(db, record);
  const manifest = recordManifest(db, { version: 1, files: {} });
  recordLive(db, { ...record, finished: null, outcome: 'open', cutoff: null, usage: null }, manifest);
  assert.equal(getPrompt(db, record.id).usage.total_tokens, 60);
  recordLive(db, prompt('historical', 55));
  recordLive(db, { ...record, finished: null, outcome: 'open', cutoff: null });
  assert.equal(getPrompt(db, record.id).usage.total_tokens, 55);
  assert.equal(getPrompt(db, record.id).manifest, manifest);
  const result = exportPrompts(db, path.join(directory, 'exports'));
  assert.deepEqual(exportPrompts(db, path.join(directory, 'exports')), result);
  assert.equal(result.count, 1);
  const file = path.join(result.directory, record.id + '.json');
  assert.equal(fs.statSync(file).mode & 0o077, 0);
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /private source marker/);
});

test('immutable revision links deduplicate prompts and roll back on an unknown evidence ID', (t) => {
  const { db } = fixture(t);
  const record = prompt('baseline', 60);
  recordHistory(db, record);
  const first = {
    id: 'one-improvement', version: 1, experiment: 'one-experiment', title: 'Example',
    description: 'A change', problem: 'Overhead', hypothesis: 'Lower overhead', rollback: 'Previous revision',
    outcome: 'registered', capabilities: ['tools/report'], expectedBenefits: ['Fewer reads'],
    prompts: { baseline: [record.id, record.id], verification: [record.id] },
  };
  registerImprovement(db, first);
  registerImprovement(db, first);
  assert.equal(selectCohort(db, { improvement: first.id }).length, 1);
  assert.throws(() => registerImprovement(db, { ...first, title: 'Changed' }), /immutable/);
  assert.throws(() => registerImprovement(db, { ...first, version: 2, prompts: { candidate: [digest('absent')] } }),
    /FOREIGN KEY/);
  assert.equal(db.prepare('SELECT count(*) AS count FROM improvements').get().count, 1);
  assert.equal(compareCohorts(db, { id: record.id }, { id: 'unavailable' }).differences.total_tokens.meanAbsolute, null);
});

test('economics require accepted matched nonoverlapping prompts with observed configuration', (t) => {
  const { db } = fixture(t);
  const a = prompt('previous', 60);
  const b = prompt('current', 40);
  recordLive(db, a, recordManifest(db, { version: 1, test: 'a' }));
  recordLive(db, b, recordManifest(db, { version: 1, test: 'b' }));
  const conditions = {
    benchmark: 'fixture', startingState: 'same-tree', provider: 'codex', servedModel: 'a-model',
    reasoning: 'medium', cache: 'cold', rubric: 'quality-v1', accepted: true,
  };
  const baseline = { ...conditions, prompt: a.id };
  const candidate = { ...conditions, prompt: b.id };
  const pair = { baseline, candidate, review: { evidenceDigest: digest('independently-reviewed-fixture'),
    scope: 'reviewed_complete_root_only',
    pairDigest: digest({ baseline, candidate, prompts: [getPrompt(db, a.id), getPrompt(db, b.id)] }) } };
  const verified = compareBenchmarks(db, [pair, pair], { investmentTokens: 31, executionsPerWeek: 2 });
  assert.equal(compareBenchmarks(db, [{ baseline, candidate }]).sampleSize, 0);
  assert.equal(verified.sampleSize, 1);
  assert.equal(verified.excluded, 1);
  assert.equal(verified.tokensSavedPerAcceptedExecution, 20);
  assert.equal(verified.executionsToRecover, 2);
  assert.equal(compareBenchmarks(db, [{ ...pair, candidate: { ...pair.candidate, cache: 'warm' } }]).sampleSize, 0);
  assert.equal(compareBenchmarks(db, [{ ...pair, candidate: { ...pair.candidate, accepted: false } }]).sampleSize, 0);
});

test('published improvement evidence contains only aggregate numeric observations', () => {
  const evidence = JSON.parse(fs.readFileSync(new URL('../content/factory/evolution-evidence-v1.json', import.meta.url)));
  assert.deepEqual(Object.keys(evidence), ['version', 'historical', 'context', 'matchedExecution', 'recordedChanges']);
  // Matched benchmark pairs publish aggregate token counts and reviewed labels only, never native identifiers.
  const matched = evidence.matchedExecution;
  assert.deepEqual(Object.keys(matched), ['reviewedThroughUtc', 'provider', 'model', 'effort', 'pairs']);
  assert.ok(!Number.isNaN(Date.parse(matched.reviewedThroughUtc)));
  for (const pair of matched.pairs) {
    assert.deepEqual(Object.keys(pair), ['id', 'title', 'baseline', 'candidate', 'cachedInputTokens', 'rubric', 'quality']);
    assert.match(pair.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok([pair.baseline, pair.candidate, pair.cachedInputTokens].every((value) => Number.isInteger(value) && value >= 0));
  }
  // Recorded changes link public improvement slugs with a date and a reviewed outcome.
  for (const change of evidence.recordedChanges) {
    assert.deepEqual(Object.keys(change), ['slug', 'title', 'changedOn', 'outcome']);
    assert.match(change.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.match(change.changedOn, /^\d{4}-\d{2}-\d{2}$/);
  }
  const serialized = JSON.stringify(evidence);
  assert.doesNotMatch(serialized, /\/Users\/|\/home\/|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|response_id|session_id|turn_id/i);
  assert.deepEqual(Object.keys(evidence.historical), ['cutoff', 'terminal', 'usageMeasured']);
  const archive = JSON.parse(fs.readFileSync(new URL('../content/factory/archive-v1.json', import.meta.url)));
  assert.equal(evidence.historical.terminal, archive.prompts);
  assert.ok(evidence.historical.usageMeasured <= evidence.historical.terminal);
  assert.deepEqual(Object.keys(evidence.context), ['metric', 'sampleSize', 'repetitionsPerCase', 'summary']);
  assert.equal(evidence.context.metric, 'utf8_bytes_removed');
  for (const distribution of Object.values(evidence.context.summary)) {
    assert.deepEqual(Object.keys(distribution), ['min', 'median', 'max']);
    const { min, median, max } = distribution;
    assert.ok([min, median, max].every(Number.isFinite) && min >= 0 && min <= median && median <= max);
  }
});


test('native capture indexes the reported model without asserting a verified served model', (testContext) => {
  const { db } = fixture(testContext);
  const usage = { input_tokens: 8, output_tokens: 2, cached_input_tokens: 0, cache_write_input_tokens: 0,
    total_tokens: 10, reasoning_output_tokens: 0 };
  const at = '2026-12-15T00:00:00.000Z';
  const session = 'test-session';
  const turn = 'test-turn';
  const rows = [
    { timestamp: at, type: 'event_msg', payload: { type: 'task_started', turn_id: turn } },
    { timestamp: at, type: 'turn_context', payload: { turn_id: turn, model: 'requested-model', effort: 'medium' } },
    { timestamp: at, type: 'token_usage_record', payload: { thread_id: session, session_id: session, turn_id: turn,
      response_id: 'response', model: 'native-reported-model', usage, turn_token_usage: usage } },
    { timestamp: at, type: 'event_msg', payload: { type: 'task_complete', turn_id: turn } },
  ];
  const attempts = new Map();
  const execution = captureTree(rows, session, turn, 'Stop', null, null, undefined,
    (id, records, stream, attempt) => attempts.set(id, codexAttempt(records, stream, attempt)));
  const record = canonicalDocument(execution, digest('workflow'), agentTraceEvidence(execution, attempts));
  recordLive(db, record, recordManifest(db, { version: 1 }));
  const captured = getPrompt(db, record.id);
  assert.equal(captured.reportedModel, 'native-reported-model');
  assert.equal(captured.configuredModel, 'requested-model');
  assert.equal(captured.servedModel, null);
  assert.equal(captured.usage.total_tokens, 10);
  assert.equal(captured.usage.cache_write_input_tokens, 0, 'a Codex row records its cache writes, 0 included');
});
