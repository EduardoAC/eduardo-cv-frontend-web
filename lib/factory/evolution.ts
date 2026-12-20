import inventory from '@/content/factory/inventory-v1.1.0.json';
import data from '@/content/factory/evolution-v1.1.0.json';
import historical from '@/content/factory/telemetry-v1.0.0.json';
import type { CostRow } from './cost-history';

export const factoryPath = '/projects/software-factory';
export const entityKinds = ['agents', 'skills', 'tools'] as const;
export type EntityKind = typeof entityKinds[number];
export const navigation = [
  ['Overview', ''], ['Analytics', 'analytics'], ['Agents', 'agents'], ['Skills', 'skills'],
  ['Tools', 'tools'], ['Improvements', 'improvements'], ['Learning', 'learning'],
] as const;

export const caseStudy = 'building-the-software-factory-with-the-software-factory';
export const caseStudyPath = factoryPath + '/learning/' + caseStudy;
export const improvementPath = factoryPath + '/improvements';
export const analyticsPath = factoryPath + '/analytics';
export const entityPath = (kind: string, slug?: string) => factoryPath + '/' + kind + (slug ? '/' + slug : '');
export const executionPath = (slug: string) => factoryPath + '/executions/' + slug;
export const executionJsonPath = (slug: string) => executionPath(slug) + '/telemetry.json';

export const entities = inventory.entities;
export const inventoryVersion = inventory.version;
export type Entity = typeof entities[number];
export const entityId = (entity: Entity) => entity.kind + '/' + entity.slug;
export const findEntity = (id: string) => entities.find((entity) => entityId(entity) === id);
export const linksFor = (id: string) => inventory.edges
  .filter((edge) => edge.from === id || edge.to === id)
  .flatMap((edge) => {
    const entity = findEntity(edge.from === id ? edge.to : edge.from);
    return entity ? [{ entity, relation: edge.kind }] : [];
  });

export const feature = data.feature;
export const executions = data.executions;
export const observations = historical.observations;
type FactoryExperiment = {
  id?: string;
  label: string;
  result: string;
  planningPromptsMatched?: number | null;
  planningPromptsWithUsage?: number | null;
  pendingTail?: boolean;
  windows?: {
    stream: string;
    phase: string;
    after: string;
    through: string;
    coverage: string;
    total: number | null;
  }[];
  verification?: {
    scope: string;
    evidence: string;
    requiredStreams: number | null;
    accountEvidence: string;
  };
};

const experimentSnapshot: readonly FactoryExperiment[] = historical.experiments;
export const experiments = experimentSnapshot.flatMap(({ id, windows, ...experiment }) =>
  id ? [{ ...experiment, id, windows: windows ?? [] }] : []);
export const verifiedExecutionTitle = 'Automatic hook verification';
export const executionTitle = (execution: { id: string; label?: string }) => execution.label ?? verifiedExecutionTitle;
export const historyCutoff = executions[executions.length - 1]?.cutoff;
export const history: CostRow[] = [
  ...executions.map((execution) => {
    const prices: CostRow['estimate'][] = execution.charges.map((charge) => charge.estimate);
    const estimates = prices.flatMap((estimate) => estimate ? [estimate] : []);
    const currency = estimates[0]?.currency;
    return {
      id: execution.id, title: verifiedExecutionTitle, date: execution.finished.slice(0, 10), at: execution.finished, href: executionPath(execution.id),
      measured: execution.executionComplete, tokens: execution.streams[0].exclusive?.total_tokens ?? null,
      seconds: execution.duration / 1_000, estimate: currency && estimates.length === execution.charges.length
        && estimates.every((estimate) => estimate.currency === currency)
        ? { currency, amount: estimates.reduce((total, estimate) => total + estimate.amount, 0) } : null,
    };
  }),
];
export const historicalWindows = observations.map((observation) => ({
  id: observation.id, title: observation.label, date: observation.date, href: executionPath(observation.id),
  measured: false, tokens: observation.total, seconds: observation.elapsedSeconds, estimate: null,
}));

export function entityHistory(entity: Entity): CostRow[] {
  if (entity.kind !== 'tools') return [];
  return executions.flatMap((execution) => execution.streams.flatMap((stream) => stream.tools
    .filter((tool) => tool.slug === entity.slug)
    .map((tool, index) => ({ id: tool.id, title: entity.label + ' invocation ' + (index + 1),
      date: (tool.finished ?? execution.finished).slice(0, 10), at: tool.finished ?? undefined,
      href: executionPath(execution.id), measured: false,
      tokens: null, seconds: tool.duration === null ? null : tool.duration / 1_000, estimate: null }))));
}

export const improvements = [
  {
    slug: 'prove-capture-in-the-actual-checkout' as const, date: '2026-12-05',
    title: 'Verify capture in the active checkout',
    problem: 'The previous hook definition pointed at another worktree. Checking project settings alone left automatic capture unproved.',
    rationale: 'Bind verification to the native workspace and compare the saved snapshot with the completed rollout.',
    result: 'An ordinary prompt created its own canonical record, and the recorded requests reconciled after Stop.',
    links: ['skills/software-factory', 'tools/collector', 'tools/report'],
    source: 'scripts/factory/verify-capture.mjs',
    responsible: 'Owner and orchestration',
    investment: 'Shared preflight setup',
    evidence: executionPath(executions[0].id),
  },
  {
    slug: 'separate-observed-usage-from-execution-cost' as const, date: '2026-12-05',
    title: 'Give historical windows their own scope',
    problem: 'A partial review window can show real consumption without measuring the cost of the whole execution.',
    rationale: 'Keep the published observations, then apply the per-execution denominator only to reconciled attempts with a verified scope.',
    result: 'Readers can inspect historic figures and follow links to the definition of each boundary.',
    links: ['skills/software-factory', 'skills/factory-outcome-audit', 'tools/report'],
    source: 'scripts/factory/evolution-projection.mjs',
    responsible: 'Owner and orchestration',
    investment: 'Shared projection and acceptance work',
    evidence: analyticsPath + '#history',
  },
  {
    slug: 'keep-passing-validation-quiet' as const, date: '2026-12-20',
    title: 'Keep passing validation quiet',
    problem: 'A passing full validation printed about 100 KB. An agent re-reads every tool result on each later call, so that output kept costing tokens after the run.',
    rationale: 'Write each gate to its own log, print one line per gate and a bounded excerpt on failure, and fix the Sass deprecations at their source.',
    result: 'An agent reporting a passing full validation used 53% fewer tokens in matched runs.',
    links: ['skills/software-factory', 'agents/engineering-quality-reviewer', 'tools/verifier'],
    source: 'scripts/factory/validate.mjs',
    responsible: 'Owner and orchestration',
    investment: 'About 22.2 million tokens, mostly cached reads',
    evidence: improvementPath + '/keep-passing-validation-quiet#measurement',
    measured: {
      method: 'The same prompt ran twice on each side with Claude Opus 5.5 subagents, one at a time, in separate checkouts of the earlier and improved harness. Totals include input, cache writes, cache reads and output.',
      tasks: [
        { label: 'Run full validation and report each gate', baseline: 205476, candidate: 95792 },
        { label: 'Diagnose one planted failing test', baseline: 237838, candidate: 199646 },
      ],
      breakEven: 'About 200 passing validation runs by an agent, at roughly 110,000 tokens saved each.',
    },
  },
];

export const improvementLink = (slug: string) => improvementPath + '/' + slug;
export const formatAmount = (value: number | null) => value === null ? 'Unavailable'
  : new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 }).format(value);
export const sourceUrl = (file: string) => 'https://github.com/EduardoAC/eduardo-cv-frontend-web/blob/main/' + file;
