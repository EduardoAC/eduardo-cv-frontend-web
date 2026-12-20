import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { publicationRows } from '../scripts/factory/analytics-projection.mjs';
import { openLedger } from '../scripts/factory/evolution-ledger.mjs';

const project = fs.realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const attribution = /\b(?:request_facts|context_segments|request_splits|prompt_node_aggregates|node_aggregates|index_checkpoints)\b|\b(?:FROM|JOIN|INTO)\s+"?segments\b|telemetry\.sqlite|\baiet\b|aiet\.mjs|telemetry-reconcile/i;
const projections = ['analytics-projection.mjs', 'analytics-publication.mjs', 'execution-breakdown-projection.mjs', 'archive-projection.mjs',
  'telemetry-export.mjs', 'execution-breakdown.mjs', 'execution-breakdown-schema.mjs'];

// A8: public projections never read cost attribution: no import, no SQL, no store path.
test('public factory-analytics projections never reference cost-attribution tables or the telemetry store', () => {
  for (const file of projections) {
    const text = fs.readFileSync(path.join(project, 'scripts', 'factory', file), 'utf8');
    assert.doesNotMatch(text, attribution, `${file} references cost attribution`);
  }
});

test('the publication projection runs on a ledger without attribution tables and queries none', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-a8-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  openLedger(path.join(root, 'evolution')).close();
  const db = openLedger(path.join(root, 'evolution'), true);
  const queries = [];
  const spy = new Proxy(db, { get: (target, key) => key === 'prepare'
    ? (sql) => { queries.push(sql); return target.prepare(sql); }
    : typeof target[key] === 'function' ? target[key].bind(target) : target[key] });
  try {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
    assert.ok(!tables.some((name) => attribution.test(name)), 'the ledger holds no attribution tables');
    assert.doesNotThrow(() => publicationRows(spy, '2026-12-31T23:59:59.000Z', new Map()));
    assert.ok(queries.length > 0);
    for (const sql of queries) assert.doesNotMatch(sql, attribution);
  } finally { db.close(); }
});

test('reconciliation: only a legacy Codex row without cache_write is not recorded; any other null class is a mismatch', async () => {
  const { compareUsage } = await import('../scripts/factory/telemetry-reconcile.mjs');
  const group = { cache_read: 7, cache_write: 0, uncached: 3, output: 4, total: 14, reasoning: 1 };
  const legacy = { cached_input_tokens: 7, uncached_input_tokens: 3, output_tokens: 4, total_tokens: 14, reasoning_output_tokens: 1 };
  assert.deepEqual(compareUsage(group, legacy, 'codex'), { matched: true, classesMatched: 5, classChecks: 5, notRecorded: ['cache_write'] });
  assert.deepEqual(compareUsage(group, { ...legacy, cache_write_input_tokens: null }, 'codex').notRecorded, ['cache_write']);
  assert.deepEqual(compareUsage(group, { ...legacy, cache_write_input_tokens: 0 }, 'codex'), { matched: true, classesMatched: 6, classChecks: 6, notRecorded: [] });
  assert.equal(compareUsage(group, { ...legacy, cache_write_input_tokens: 2 }, 'codex').matched, false);
  // Claude Code rows always record cache writes: a missing or null class there is a mismatch, never "not recorded".
  assert.deepEqual(compareUsage(group, legacy, 'claude-code'), { matched: false, classesMatched: 5, classChecks: 6, notRecorded: [] });
  assert.deepEqual(compareUsage(group, { ...legacy, cache_write_input_tokens: null }, 'claude-code').notRecorded, []);
  // A null class other than cache_write is a mismatch for Codex too.
  const nullOutput = compareUsage(group, { ...legacy, cache_write_input_tokens: 0, output_tokens: null }, 'codex');
  assert.deepEqual([nullOutput.matched, nullOutput.classesMatched, nullOutput.classChecks, nullOutput.notRecorded], [false, 5, 6, []]);
});

// A synthetic public export (export/v1.2): two clients, origins that sum to each client's native total, and one row
// per prompt (UTC day, opaque workflow) with its telemetry self-cost.
function writeExport(dir, { profile = 'public' } = {}) {
  const m = (value, method = 'apportioned', estimatedShare = 1) => ({ value, unit: 'token', method, coverage: 'full', estimatedShare });
  const measures = (read, write, uncached, output) => Object.fromEntries([['tokens.cache_read', read], ['tokens.cache_write', write],
    ['tokens.uncached', uncached], ['tokens.output', output]].filter(([, v]) => v).map(([k, v]) => [k, m(v)]));
  const rows = {
    client: [{ key: { client: 'claude-code' }, count: 2, measures: measures(900, 100, 0, 50) },
      { key: { client: 'codex' }, count: 3, measures: measures(600, 0, 300, 40) }],
    tool: [{ key: { client: 'claude-code', tool: 'Bash' }, count: 2, measures: measures(400, 40, 0, 20) },
      { key: { client: 'codex', tool: 'exec' }, count: 3, measures: measures(300, 0, 200, 10) }],
    skill: [{ key: { client: 'claude-code', skill: 'pdf', part: 'window' }, count: 1, measures: measures(5, 0, 0, 1) }],
    prompt: [
      { key: { client: 'claude-code', day: '2026-12-19', workflow: '0a1b2c3d4e5f6a7b' }, count: 1, measures: measures(500, 50, 0, 25), telemetry: measures(100, 10, 0, 0) },
      { key: { client: 'claude-code', day: '2026-12-20', workflow: '0a1b2c3d4e5f6a7b' }, count: 1, measures: measures(300, 30, 0, 15), telemetry: measures(0, 0, 0, 5) },
      { key: { client: 'claude-code', day: '2026-12-21', workflow: '1b2c3d4e5f6a7b8c' }, count: 1, measures: measures(100, 20, 0, 10), telemetry: {} },
      { key: { client: 'codex', day: '2026-12-18', workflow: 'f0e1d2c3b4a59687' }, count: 3, measures: measures(600, 0, 300, 40), telemetry: {} }],
    agent: [{ key: { client: 'claude-code', agentType: 'main' }, count: 2, measures: measures(200, 20, 0, 30) },
      { key: { client: 'codex', agentType: 'main' }, count: 3, measures: measures(100, 0, 50, 30) }],
    kind: [{ key: { client: 'claude-code', kind: 'tool', telemetry: false }, count: 2, measures: measures(300, 30, 0, 15) },
      { key: { client: 'claude-code', kind: 'tool', telemetry: true }, count: 1, measures: measures(100, 10, 0, 5) },
      { key: { client: 'claude-code', kind: 'agent', telemetry: false }, count: 2, measures: measures(200, 20, 0, 30) },
      { key: { client: 'claude-code', kind: '@harness', telemetry: false }, count: 2, measures: measures(250, 20, 0, 0) },
      { key: { client: 'claude-code', kind: '@cache_rebuild:ttl_expiry', telemetry: false }, count: 1, measures: measures(0, 20, 0, 0) },
      { key: { client: 'claude-code', kind: '@shared', telemetry: false }, count: 1, measures: measures(50, 0, 0, 0) },
      { key: { client: 'codex', kind: 'tool', telemetry: false }, count: 3, measures: measures(300, 0, 200, 10) },
      { key: { client: 'codex', kind: 'agent', telemetry: false }, count: 3, measures: measures(100, 0, 50, 30) },
      { key: { client: 'codex', kind: '@harness', telemetry: false }, count: 3, measures: measures(200, 0, 50, 0) }],
  };
  fs.mkdirSync(dir, { recursive: true });
  const files = Object.entries(rows).map(([view, list]) => {
    const text = JSON.stringify({ schema: 'export/v1.2', kind: 'rollup', profile, by: [], rows: list }) + '\n';
    fs.writeFileSync(path.join(dir, `rollup-${view}.json`), text);
    return { path: `rollup-${view}.json`, kind: 'rollup', rows: list.length, sha256: createHash('sha256').update(text).digest('hex') };
  });
  const stats = (client, p90) => ({ client, steps: 10, p50: 0.05, p90, kinds: [{ kind: 'tool_result', steps: 10, p50: 0.05, p90 }] });
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ schema: 'export/v1.2', kind: 'manifest', profile,
    generatedAt: '2026-12-20T00:00:00.000Z', generator: { name: 'ai-execution-telemetry', version: '0.0.0' }, schemas: { facts: 'facts/v1.1', store: 3 },
    estimators: ['context/1'], source: { ledgerSha256: null },
    calibration: { target: 0.2, steps: 20, p50: 0.05, p90: 0.4, kinds: [], clients: [stats('claude-code', 0.2), stats('codex', 0.5)] },
    sharedShare: { ceiling: 0.15, clients: [{ client: 'claude-code', prompts: 2, p50: 0.01, p90: 0.05, max: 0.05, over: 0, enforced: true, pass: true }] },
    files }, null, 2));
  return dir;
}

test('A9: token attribution reads only the public telemetry export and maps it onto the breakdown model', async (t) => {
  const { readTelemetryExport } = await import('../scripts/factory/telemetry-export.mjs');
  const { tokenAttribution } = await import('../scripts/factory/analytics-projection.mjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-a9-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const attribution = tokenAttribution(readTelemetryExport(writeExport(path.join(root, 'export'))));
  const [claude, codex] = attribution.clients;
  assert.deepEqual([claude.provider, claude.totalTokens, claude.cacheHitRatio, claude.selfCost], ['Claude Code', 1_050, 0.9, { totalTokens: 115, share: 0.1095 }]);
  assert.deepEqual(claude.cacheRebuild, [{ reason: 'ttl_expiry', totalTokens: 20 }]);
  assert.deepEqual([claude.sharedShare.enforced, claude.calibration.p90, codex.sharedShare], [true, 0.2, null]);
  assert.match(codex.confidence, /low-confidence estimate \(calibration error p90 50\.0%\)/);
  for (const client of attribution.clients) {
    const origins = attribution.capabilities.filter((row) => row.provider === client.provider);
    assert.equal(origins.reduce((n, row) => n + row.totalTokens, 0), client.totalTokens, `${client.provider} origins conserve the native total`);
  }
  assert.deepEqual(attribution.capabilities.filter((row) => row.kind === 'tool').map((row) => [row.provider, row.name, row.slug, row.confidence]),
    [['Claude Code', 'Bash', 'shell', 'estimate'], ['Codex', 'exec', 'shell', 'low-confidence estimate']]);
  assert.ok(!attribution.capabilities.some((row) => row.kind === 'skill'), 'skill window rows are calls already counted as tools');
  // Self-cost trend by UTC day around Step 1: its own day is reported apart.
  const trend = attribution.selfCostTrend;
  assert.deepEqual(trend.step, { label: 'Step 1', day: '2026-12-20' });
  // Public analytics carry UTC days, never a time of day: the step and the export's own time included.
  assert.equal(attribution.source.generatedOn, '2026-12-20');
  assert.doesNotMatch(JSON.stringify(attribution), /\d{4}-\d\d-\d\dT\d\d:/);
  assert.deepEqual(trend.periods.filter((row) => row.provider === 'Claude Code').map((row) => [row.period, row.prompts, row.totalTokens, row.selfCostTokens, row.share]),
    [['before', 1, 575, 110, 0.1913], ['step-day', 1, 345, 5, 0.0145], ['after', 1, 130, 0, 0]]);
  assert.deepEqual(trend.days.map((row) => [row.provider, row.day]), [['Claude Code', '2026-12-19'], ['Claude Code', '2026-12-20'],
    ['Claude Code', '2026-12-21'], ['Codex', '2026-12-18']]);
  // Cost by workflow: ranked, never named by the export's hash.
  const [claudeWorkflows] = attribution.workflows;
  assert.deepEqual([claudeWorkflows.count, claudeWorkflows.prompts, claudeWorkflows.totalTokens, claudeWorkflows.maxTokens, claudeWorkflows.top[0]],
    [2, 3, 1_050, 920, { rank: 1, from: '2026-12-19', through: '2026-12-20', prompts: 2, totalTokens: 920, selfCostTokens: 115 }]);
  assert.ok(!JSON.stringify(attribution).includes('0a1b2c3d4e5f6a7b'), 'no workflow hash in public analytics');
  // The publication validators accept the dataset with the rest of the bundle.
  openLedger(path.join(root, 'evolution')).close();
  const db = openLedger(path.join(root, 'evolution'), true);
  try {
    const { publishAnalyticsBundle } = await import('../scripts/factory/analytics-publication.mjs');
    const { output, coverage } = publicationRows(db, '2026-12-31T23:59:59.000Z', new Map(), [], readTelemetryExport(path.join(root, 'export')));
    assert.ok(output.has('analytics/token-attribution.json'));
    assert.doesNotThrow(() => publishAnalyticsBundle(path.join(root, 'public'), '2026-12-31T23:59:59.000Z', output, coverage));
  } finally { db.close(); }
  // A file that differs from its manifest, or a private export, is refused.
  fs.appendFileSync(path.join(root, 'export', 'rollup-tool.json'), ' ');
  assert.throws(() => readTelemetryExport(path.join(root, 'export')), /differs from its manifest/);
  assert.throws(() => readTelemetryExport(writeExport(path.join(root, 'private'), { profile: 'private' })), /Only the public/);
});

test('project skill-load signals: the loader, a Read and a shell read of a project SKILL.md, never a search or an edit', async () => {
  const { loadConfig } = await import('../packages/ai-execution-telemetry/src/config.mjs');
  const { skillSignal } = await import('../packages/ai-execution-telemetry/src/adapters/signals.mjs');
  const { rules } = loadConfig({ project });
  const bash = (command) => skillSignal(rules, 'Bash', { command });
  assert.deepEqual(bash('node scripts/factory/load-skill.mjs load web-quality'), { skill: 'web-quality', marker: '@factory-skill/v1 ' });
  assert.deepEqual(skillSignal(rules, 'Read', { file_path: '/repo/.agents/skills/web-quality/SKILL.md' }), { skill: 'web-quality', marker: null });
  // Shell reads (Claude Code Bash, Codex shell calls by their Bash role) load the skill at once.
  for (const command of ["sed -n '1,220p' .agents/skills/software-factory/SKILL.md", 'cat /repo/.agents/skills/software-factory/SKILL.md',
    'bash -lc nl -ba .agents/skills/software-factory/SKILL.md', 'head -80 .agents/skills/software-factory/SKILL.md']) {
    assert.deepEqual(bash(command), { skill: 'software-factory', marker: null }, command);
  }
  // A search, a listing, a diff or an edit of a SKILL.md is not a load; nor is a read of another file in the skill.
  for (const command of ['rg -n "Stop hook" .agents/skills/software-factory/SKILL.md', 'ls .agents/skills/*/SKILL.md',
    'git diff -- .agents/skills/web-quality/SKILL.md', 'cat .agents/skills/web-quality/references/discovery.md',
    "rg -l x | sed -n '1p' .agents/skills/web-quality/references/SKILL.txt"]) {
    assert.equal(bash(command), null, command);
  }
});
