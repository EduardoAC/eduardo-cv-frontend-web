import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { compareBenchmarks, compareCohorts, selectCohort } from '../scripts/factory/evolution-analytics.mjs';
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
  const pair = { baseline: { ...conditions, prompt: a.id }, candidate: { ...conditions, prompt: b.id } };
  const verified = compareBenchmarks(db, [pair, pair], { investmentTokens: 31, executionsPerWeek: 2 });
  assert.equal(verified.sampleSize, 1);
  assert.equal(verified.excluded, 1);
  assert.equal(verified.tokensSavedPerAcceptedExecution, 20);
  assert.equal(verified.executionsToRecover, 2);
  assert.equal(compareBenchmarks(db, [{ ...pair, candidate: { ...pair.candidate, cache: 'warm' } }]).sampleSize, 0);
  assert.equal(compareBenchmarks(db, [{ ...pair, candidate: { ...pair.candidate, accepted: false } }]).sampleSize, 0);
});

test('published improvement evidence contains only aggregate numeric observations', () => {
  const evidence = JSON.parse(fs.readFileSync(new URL('../content/factory/evolution-evidence-v1.json', import.meta.url)));
  assert.deepEqual(Object.keys(evidence), ['version', 'historical', 'context']);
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
