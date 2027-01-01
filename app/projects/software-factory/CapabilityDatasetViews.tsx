'use client';

import type { ReactNode } from 'react';
import { EvidenceSection, EditorialProse } from './EditorialProse';
import AnalyticsDatasetChart, { amount, count } from './AnalyticsDatasetChart';
import { asRow, finite, rows, text } from '@/lib/factory/analytics-datasets';
import styles from './ArchiveAnalytics.module.scss';
import { type CapabilityKind, labelled, estimatedCost, RecordLink, Metrics, Dataset, Coverage, PromptRefs } from './DatasetViewParts';

export function CapabilityDatasetStats({ kind, slug, children }: { kind: CapabilityKind; slug: string; children: ReactNode }) {
  return <Dataset file={kind + '/index.json'} fallback={children}>{payload => {
    const entry = rows(payload.capabilities).find(row => row.slug === slug);
    if (!entry) return children;
    const observed = finite(entry.invocationCount);
    // Directory cards stay lean: how often the capability ran and, when measured, its tokens. Prompts, version,
    // cost and coverage belong to the capability's own page.
    if (observed === 0) return <>Configured, with no recorded invocations in this period.</>;
    const tokens = finite(asRow(entry.observedUsage).totalTokens);
    return <>{count(entry.invocationCount, 'invocation')}{tokens !== null && <> · {amount(tokens, 'tokens')}</>}</>;
  }}</Dataset>;
}
export function CapabilityDatasetEvidence({ kind, slug }: { kind: CapabilityKind; slug: string }) {
  const path = kind + '/' + slug + '/';
  const linkedKinds: CapabilityKind[] = ['agents', 'skills', 'tools'];
  return <>
    <Dataset file={path + 'overview.json'}>{payload =>
      <EvidenceSection id="dataset-measured-activity" title="Recorded activity">
        <Metrics pairs={[
          ['Distinct prompts', amount(payload.distinctPromptCount)], ['Invocations', amount(payload.invocationCount)],
          ['Observed tokens', amount(asRow(payload.usage).totalTokens)], ['Recorded duration', labelled(payload.duration, 'ms')],
          ['Direct orchestration invocations', amount(payload.directInvocationCount)],
          ['Context footprint', labelled(payload.contextBytes, 'bytes')], ['Estimated cost', amount(payload.estimatedCost, text(payload.currency, ''))],
          ...(kind === 'tools' ? [
            ['Failed invocations', amount(payload.failureCount)], ['Retries', amount(payload.retryCount)],
          ] as [string, ReactNode][] : []),
        ]} />
        <Coverage value={payload.coverage} />
        <EditorialProse><h3>Version history</h3>{rows(payload.versions).length
          ? <ul>{rows(payload.versions).map((row, index) => <li key={index}>{text(row.version)}</li>)}</ul>
          : <p>No observed versions in this cohort.</p>}
          <h3>Published prompts</h3><PromptRefs refs={payload.approvedPromptRefs} /></EditorialProse>
      </EvidenceSection>}
    </Dataset>
    {(['activity', 'cost'] as const).map(measure => {
      const label = measure === 'cost' ? 'Consumption over time' : 'Activity over time';
      return <EvidenceSection key={measure} id={'dataset-' + measure + '-history'} title={label}>
        <Dataset file={path + measure + '.json'} label={label}>{payload => <>
          {measure === 'cost' && /unavailable|unknown/i.test(text(payload.costMethod)) && <p className={styles.note}>Cost unavailable.</p>}
          <AnalyticsDatasetChart payload={payload} capability={measure} />
        </>}</Dataset>
      </EvidenceSection>;
    })}
    {linkedKinds.filter(related => related !== kind).map(related =>
      <Dataset key={related} file={path + related + '.json'}>{payload =>
        <EvidenceSection id={'dataset-related-' + related} title={'Observed ' + related}>
          <EditorialProse>{rows(payload.relationships).length > 0
            ? <ul>{rows(payload.relationships).map(row =>
              <li key={[row.slug, row.relationshipBasis, row.direction].join(':')}><RecordLink kind={related} slug={row.slug}>{text(row.name)}</RecordLink>
                {' · '}{count(row.invocationCount, 'invocation')} · {count(row.distinctPromptCount, 'distinct prompt')}
                {' · '}{text(row.relationshipBasis)}
                {row.direction === 'outbound' ? ' from this capability' : row.direction === 'inbound' ? ' to this capability' : ''}
                {' · '}{amount(row.duration, 'ms')}
                {' · '}{text(row.firstUseBucket)} to {text(row.lastUseBucket)} UTC · {text(row.attributionBasis)}
                {' · '}{estimatedCost(row.estimatedCost, row.currency)}
                {row.observedUsage !== undefined && <>{' · '}{amount(asRow(row.observedUsage).totalTokens, 'tokens')}
                  {' · '}{amount(asRow(row.coverage).measuredCount)} measured invocations</>}</li>)}</ul>
            : <p>No cross-capability invocation evidence in this snapshot.</p>}</EditorialProse>
        </EvidenceSection>}
      </Dataset>)}
  </>;
}
