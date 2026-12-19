import { createHash } from 'node:crypto';

export const cutoff = '2026-06-02T12:00:00.000Z';
export const unapprovedMarker = 'FIXTURE PRIVATE PROMPT <script>unapproved</script>';
export const originalPrompt = 'Keep the original spacing.\n\n  A <literal> line.\n';
export const promptSlug = 'seo-migration-launch';

const digest = (value) => createHash('sha256').update(value).digest('hex');
const coverage = { eligibleCount: 4, measuredCount: 3, provisionalCount: 0, unknownCount: 1 };
const period = (start, end, tracked, measured, tokens) => ({
  bucketStartUtc: start, bucketEndUtc: end, trackedPromptCount: tracked, measuredPromptCount: measured,
  tokenSum: tokens, meanTokens: measured ? tokens / measured : null,
  coverage: { eligibleCount: tracked, measuredCount: measured, provisionalCount: 0, unknownCount: tracked - measured },
});
const days = [
  period('2026-05-31', '2026-06-01', 1, 1, 100),
  period('2026-06-01', '2026-06-02', 2, 1, 300),
  period('2026-06-02', '2026-06-03', 1, 1, 0),
];
const weeks = [
  period('2026-05-25', '2026-06-01', 1, 1, 100),
  period('2026-06-01', '2026-06-08', 3, 2, 300),
];
const months = [
  period('2026-05-01', '2026-06-01', 1, 1, 100),
  period('2026-06-01', '2026-07-01', 3, 2, 300),
];
const scopes = [
  { id: 'all', label: 'All models' },
  { id: 'codex:example-a', label: 'Example A (Codex)' },
  { id: 'codex:example-b', label: 'Example B (Codex)' },
];
const modelPeriods = (points) => points.flatMap((point, index) => {
  const model = (values, modelId) => ({
    ...values, modelId, currency: 'USD', estimatedCostSum: modelId === scopes[1].id ? values.tokenSum / 1000 : null,
    meanEstimatedCost: modelId === scopes[1].id ? values.meanTokens / 1000 : null,
    costCoverage: modelId === scopes[1].id ? values.coverage
      : { ...values.coverage, measuredCount: 0, unknownCount: values.trackedPromptCount },
  });
  return [model(point, 'all'),
    ...(index < points.length - 1 ? [model(point, scopes[1].id)] : [
      ...(points.length === 2 ? [model(period(point.bucketStartUtc, point.bucketEndUtc, 2, 1, 300), scopes[1].id)] : []),
      model(period(point.bucketStartUtc, point.bucketEndUtc, 1, 1, 0), scopes[2].id),
    ])];
});
const prompt = {
  slug: promptSlug, title: 'Fixture launch prompt', approvedDate: '2026-06-01', category: 'documentation',
  workflow: 'Search migration', modelId: scopes[1].id, usage: { totalTokens: 300 }, estimatedCost: null, coverage,
};
const names = { agents: ['engineering-quality-reviewer', 'Engineering quality reviewer'],
  skills: ['software-factory', 'Software Factory'], tools: ['shell', 'Shell'] };
const rootScope = 'Original Evolution';
const modelPeriod = { day: modelPeriods(days), week: modelPeriods(weeks), month: modelPeriods(months) };
const payloads = {
  'overview/average-tokens.json': {
    totalTrackedPromptCount: 4, totalMeasuredPromptCount: 3, coverage, periods: { day: days, week: weeks, month: months },
  },
  'overview/original-evolution-consumption.json': {
    scope: rootScope, unit: 'tokens', total: 300, slices: [{ label: 'Direct', value: 100, attributionBasis: 'exclusive' },
      { label: 'Delegated', value: 120, attributionBasis: 'exclusive' }], unallocated: 80, coverage,
  },
  'overview/original-evolution-agents.json': {
    scope: rootScope, agents: [{ slug: names.agents[0], name: names.agents[1], distinctPromptCount: 1, invocationCount: 2,
      measuredUsage: { totalTokens: 120 }, estimatedCost: null, attributionBasis: 'exclusive', coverage }],
    orchestration: 100, unallocated: 80, coverage,
  },
  'overview/original-evolution-prompts.json': {
    scope: rootScope, trackedPromptCount: 1, measuredPromptCount: 1, approvedPromptRefs: [promptSlug],
    reconciliation: { totalTokens: 300, exclusiveTokens: 220, unallocatedTokens: 80 },
  },
  'analytics/measured-archive.json': {
    trackedPromptCount: 4, reconciledPromptCount: 3, workflowCount: 1, approvedPublicPromptCount: 1,
    openPendingCount: 1, dateRange: { from: '2026-05-31', through: '2026-06-02' }, usage: { totalTokens: 400 }, coverage,
  },
  'analytics/historical-consumption.json': { modelOptions: scopes, periods: modelPeriod, method: 'mean of measured prompts', coverage },
  'analytics/published-prompts.json': { approvedPromptCount: 1, prompts: [prompt] },
  'analytics/efficiency-evidence.json': {
    comparisons: [], methodology: 'There is insufficient reviewed execution evidence for a savings claim.', coverage,
  },
  'analytics/evolution.json': { versions: [], improvements: [], comparisons: [], coverage },
  'analytics/categories.json': { taxonomyVersion: 1, categories: [], periods: {}, coverage },
  'analytics/capability-breakdown.json': {
    agents: [{ slug: names.agents[0], name: names.agents[1], invocationCount: 2 }],
    skills: [{ slug: names.skills[0], name: names.skills[1], invocationCount: 3 }],
    tools: [{ slug: names.tools[0], name: names.tools[1], invocationCount: 2 }], unallocated: 80, coverage,
  },
  ['prompts/' + promptSlug + '/detail.json']: {
    publicSlug: promptSlug, workflow: 'Search migration', workflowVersion: '3', orchestrator: { provider: 'Codex', model: 'Example A' },
    usage: { totalTokens: 300, inputTokens: 240, cachedInputTokens: 40, uncachedInputTokens: 200,
      outputTokens: 60, reasoningTokens: 20 }, duration: 5000, outcome: 'completed',
    originalPromptDisclosure: { status: 'approved', originalFirstRunTextIfApproved: originalPrompt,
      approvedContentDigestIfApproved: digest(originalPrompt) },
    directInvocations: { skills: [{ slug: names.skills[0], name: names.skills[1], invocationCount: 1 }], tools: [] },
    agentExecutions: [{ id: 'delegate-1', parent: null, slug: names.agents[0], name: names.agents[1],
      inclusiveTokens: 120, exclusiveTokens: 80, invocationCount: 1, currency: 'USD',
      inclusiveEstimatedCost: 0.12, exclusiveEstimatedCost: 0.08, skills: [{ slug: names.skills[0], name: names.skills[1], invocationCount: 1 }], tools: [{ slug: 'shell', name: 'Shell', invocationCount: 1, skill: 'software-factory' }] },
    { id: 'delegate-2', parent: 'delegate-1', slug: names.agents[0], name: names.agents[1],
      inclusiveTokens: 40, exclusiveTokens: 40, invocationCount: 1, currency: 'USD',
      inclusiveEstimatedCost: 0.04, exclusiveEstimatedCost: 0.04, skills: [{ slug: names.skills[0], name: names.skills[1], invocationCount: 1 }], tools: [{ slug: 'shell', name: 'Shell', invocationCount: 1, skill: 'software-factory' }] }],
    skillsSummary: [{ slug: names.skills[0], name: names.skills[1], invocationCount: 3 }],
    toolsSummary: [{ slug: names.tools[0], name: names.tools[1], invocationCount: 2 }],
    reconciliation: { totalTokens: 300, exclusiveTokens: 220, unallocatedTokens: 80, currency: 'USD',
      estimatedCost: 0.3, exclusiveEstimatedCost: 0.22, unallocatedEstimatedCost: 0.08, costMethod: 'Historical rate card' }, coverage,
  },
};
for (const [kind, [slug, name]] of Object.entries(names)) {
  const invocationCount = kind === 'skills' ? 3 : 2;
  const row = { slug, name, version: '1', distinctPromptCount: 1, invocationCount,
    observedUsage: kind === 'agents' ? { totalTokens: 120 } : null, estimatedCost: kind === 'agents' ? 0.12 : null, currency: 'USD',
    coverage: { eligibleCount: 1, measuredCount: kind === 'agents' ? 1 : 0, provisionalCount: 0, unknownCount: kind === 'agents' ? 0 : 1 },
    dateRange: { from: '2026-06-01', through: '2026-06-01' } };
  const unobserved = { agents: 'seo-release-reviewer', skills: 'visual-regression', tools: 'report' }[kind];
  payloads[kind + '/index.json'] = {
    capabilities: [row, { ...row, slug: unobserved, distinctPromptCount: 0, invocationCount: 0,
      observedUsage: null, estimatedCost: null, coverage: { ...coverage, eligibleCount: 0, measuredCount: 0, unknownCount: 0 } }],
    coverage,
  };
  const base = kind + '/' + slug + '/';
  payloads[base + 'overview.json'] = { ...row, usage: null, duration: null, versions: [{ version: '1' }],
    approvedPromptRefs: [promptSlug], directInvocationCount: kind === 'skills' ? 1 : 0,
    failureCount: kind === 'tools' ? 1 : null, retryCount: kind === 'tools' ? 1 : null };
  const activity = { bucketStartUtc: '2026-06-01', bucketEndUtc: '2026-06-02', invocationCount,
    distinctPromptCount: 1, measuredCount: 0, coverage };
  payloads[base + 'activity.json'] = { periods: { day: [activity], week: [activity], month: [activity] }, coverage };
  const cost = { bucketStartUtc: '2026-06-01', bucketEndUtc: '2026-06-02',
    measuredCount: 0, observedTokens: null, estimatedCost: null, perMeasuredExecutionCost: null,
    attributionBasis: 'unknown', coverage };
  payloads[base + 'cost.json'] = { periods: { day: [cost], week: [cost], month: [cost] }, costMethod: 'unavailable', coverage };
  for (const [relatedKind, [relatedSlug, relatedName]] of Object.entries(names)) {
    if (relatedKind === kind) continue;
    payloads[base + relatedKind + '.json'] = {
      coverage, relationships: [{ slug: relatedSlug, name: relatedName, relationshipBasis: 'observed',
        invocationCount: 2, distinctPromptCount: 1, firstUseBucket: '2026-06-01', lastUseBucket: '2026-06-01',
        duration: null, attributionBasis: 'unknown', estimatedCost: null, coverage }],
    };
  }
}

export function publicAnalyticsFixture() {
  const assets = new Map();
  const datasets = {};
  for (const [logical, payload] of Object.entries(payloads)) {
    const snapshotId = digest(JSON.stringify(payload));
    const body = JSON.stringify({
      schemaVersion: 1, logicalPath: logical, snapshotId, cutoffUtc: cutoff, generatedAtUtc: cutoff, scope: 'Synthetic verification',
      units: 'tokens, USD estimates and invocations', method: 'Synthetic verification', coverage, payload,
    });
    const hash = digest(body);
    const file = 'assets/' + hash + '.json';
    assets.set('/factory-analytics/' + file, body);
    datasets[logical] = { file, sha256: hash, schemaVersion: 1 };
  }
  assets.set('/factory-analytics/manifest.json', JSON.stringify({
    schemaVersion: 1, snapshotId: digest(JSON.stringify(datasets)), cutoffUtc: cutoff, generatedAtUtc: cutoff, datasets,
  }));
  return assets;
}
