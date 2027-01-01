'use client';

import { EvidenceSection, EditorialProse } from './EditorialProse';
import { amount, count } from './AnalyticsDatasetChart';
import { asRow, finite, rows, strings, text, type JsonRow } from '@/lib/factory/analytics-datasets';
import styles from './ArchiveAnalytics.module.scss';
import { labelled, estimatedCost, RecordLink, Metrics, Dataset, Coverage } from './DatasetViewParts';

function InvocationList({ value, kind }: { value: unknown; kind: 'skills' | 'tools' }) {
  const entries = rows(value);
  if (!entries.length) return <p>No recorded {kind} in this scope.</p>;
  return <ul>{entries.map((row, index) =>
    <li key={text(row.slug, String(index))}><RecordLink kind={kind} slug={row.slug}>{text(row.name)}</RecordLink>
      {' · '}{count(row.invocationCount, 'invocation')}{row.duration != null && ' · ' + amount(row.duration, 'ms')}
      {' · '}{amount(row.contextBytes, 'bytes context')} · Exclusive {estimatedCost(row.estimatedCost, row.currency).replace('Estimated', 'estimated')}</li>)}</ul>;
}
function AgentList({ entries, parent, ancestors = [] }: { entries: JsonRow[]; parent: string | null; ancestors?: string[] }) {
  const children = entries.filter(row => (row.parent ?? null) === parent && typeof row.id === 'string' && !ancestors.includes(row.id));
  if (!children.length) return null;
  return <ul>{children.map(row => {
    const id = text(row.id);
    return <li key={id}>
      <RecordLink kind="agents" slug={row.slug}>{text(row.name)}</RecordLink>
      {' · '}{amount(row.exclusiveTokens)} exclusive tokens · {amount(row.inclusiveTokens)} inclusive tokens
      <p>Version {text(row.version)} · Model {text(row.model)} · {text(row.outcome)} · {amount(row.duration, 'ms')}
        {' · '}{count(row.invocationCount, 'invocation')}
        {' · '}Exclusive cost {amount(row.exclusiveEstimatedCost ?? row.estimatedCost, text(row.currency, ''))}
        {' · '}Inclusive cost {amount(row.inclusiveEstimatedCost, text(row.currency, ''))}</p>
      <InvocationList value={row.skills} kind="skills" /><InvocationList value={row.tools} kind="tools" />
      <AgentList entries={entries} parent={id} ancestors={[...ancestors, id]} />
    </li>;
  })}</ul>;
}
export function ApprovedPromptDataset({ slug }: { slug: string }) {
  return <Dataset file={'prompts/' + slug + '/detail.json'}>{(payload, _coverage, metadata) => {
    const disclosure = asRow(payload.originalPromptDisclosure);
    const direct = asRow(payload.directInvocations);
    const reconciled = asRow(payload.reconciliation);
    const usage = asRow(payload.usage);
    const orchestrator = asRow(payload.orchestrator);
    const agents = rows(payload.agentExecutions);
    const input = finite(usage.inputTokens);
    const cached = finite(usage.cachedInputTokens);
    const cacheRatio = input !== null && input > 0 && cached !== null && cached <= input ? 100 * cached / input : null;
    return <>
      <EvidenceSection id="dataset-workflow" title="Workflow evidence">
        <EditorialProse><p>Published workflow snapshot through <time dateTime={text(metadata.cutoffUtc, '')}>{text(metadata.cutoffUtc)}</time>.
          {' '}The reference receipt has its own native cutoff in Scope and coverage.</p></EditorialProse>
        <Metrics pairs={[
          ['Workflow', text(payload.workflow)], ['Workflow version', text(payload.workflowVersion)],
          ['Orchestrator', text(orchestrator.provider) + ' · ' + text(orchestrator.model)],
          ['Recorded outcome', text(payload.outcome)], ['Duration', labelled(payload.duration, 'ms')],
          ['Total tokens', amount(usage.totalTokens)], ['Cached input tokens', amount(usage.cachedInputTokens)],
          ['Uncached input tokens', amount(usage.uncachedInputTokens)], ['Output tokens', amount(usage.outputTokens)],
          ['Reasoning tokens within output', amount(usage.reasoningTokens)],
          ['Cache ratio', cacheRatio === null ? 'Unavailable' : amount(cacheRatio) + '%'],
        ]} />
        <Coverage value={payload.coverage} />
        {typeof payload.approvedStartedAt === 'string' && <p>Original execution <time dateTime={payload.approvedStartedAt}>{payload.approvedStartedAt}</time>.</p>}
      </EvidenceSection>
      <EvidenceSection id="dataset-original-prompt" title="Original first-run prompt">
        {disclosure.status === 'approved' && typeof disclosure.originalFirstRunTextIfApproved === 'string'
          && /^[a-f0-9]{64}$/.test(text(disclosure.approvedContentDigestIfApproved, ''))
          ? <pre className={styles.literalPrompt}>{disclosure.originalFirstRunTextIfApproved}</pre>
          : <EditorialProse><p>The original first-run prompt is unavailable for public disclosure.</p></EditorialProse>}
      </EvidenceSection>
      <EvidenceSection id="dataset-direct-invocations" title="Direct orchestration">
        <EditorialProse><InvocationList value={direct.skills} kind="skills" /><InvocationList value={direct.tools} kind="tools" /></EditorialProse>
      </EvidenceSection>
      <EvidenceSection id="dataset-agents" title="Delegated agents">
        <EditorialProse><p>Inclusive totals can overlap child executions. Exclusive totals count separately attributed requests.</p>
          {agents.length > 0 ? <AgentList entries={agents} parent={null} /> : <p>No individually recorded delegates.</p>}</EditorialProse>
      </EvidenceSection>
      <EvidenceSection id="dataset-skill-summary" title="Skill summary">
        <EditorialProse><InvocationList value={payload.skillsSummary} kind="skills" /></EditorialProse>
      </EvidenceSection>
      <EvidenceSection id="dataset-tool-summary" title="Tool summary">
        <EditorialProse><InvocationList value={payload.toolsSummary} kind="tools" /></EditorialProse>
      </EvidenceSection>
      <EvidenceSection id="dataset-reconciliation" title="Token and cost reconciliation">
        <EditorialProse><p>{amount(reconciled.totalTokens)} observed tokens · {amount(reconciled.exclusiveTokens)} exclusively attributed tokens ·
          {' '}{amount(reconciled.unallocatedTokens)} unallocated tokens.</p>
          <dl><dt>Estimated API-equivalent cost</dt><dd>{amount(reconciled.estimatedCost, text(reconciled.currency, ''))}</dd>
            <dt>Exclusively attributed cost</dt><dd>{amount(reconciled.exclusiveEstimatedCost, text(reconciled.currency, ''))}</dd>
            <dt>Unallocated cost</dt><dd>{amount(reconciled.unallocatedEstimatedCost, text(reconciled.currency, ''))}</dd>
            <dt>Cost method</dt><dd>{text(reconciled.costMethod)}</dd>
          </dl>
          {strings(payload.improvementRefs).length > 0 && <ul>{strings(payload.improvementRefs).map(reference =>
            <li key={reference}><RecordLink kind="improvements" slug={reference} /></li>)}</ul>}</EditorialProse>
      </EvidenceSection>
    </>;
  }}</Dataset>;
}
