'use client';

import type { ReactNode } from 'react';
import { EditorialProse } from './EditorialProse';
import AnalyticsDatasetChart, { amount, count } from './AnalyticsDatasetChart';
import { asRow, finite, rows, text } from '@/lib/factory/analytics-datasets';
import styles from './ArchiveAnalytics.module.scss';
import overview from './Overview.module.scss';
import { RecordLink, Dataset, Coverage, PromptRefs } from './DatasetViewParts';

export function OverviewAverage({ children }: { children: ReactNode }) {
  return <Dataset file="overview/average-tokens.json" fallback={children}>{payload =>
    <section className={overview.panel} aria-labelledby="average-tokens-per-measured-prompt">
      <h3 id="average-tokens-per-measured-prompt">Average tokens per measured prompt</h3>
      <p>{amount(payload.totalMeasuredPromptCount)} of {amount(payload.totalTrackedPromptCount)} tracked prompts have measured tokens.</p>
      <AnalyticsDatasetChart payload={payload} embedded />
      <details className={styles.disclosure}><summary>Earlier published token series</summary>{children}</details>
    </section>}
  </Dataset>;
}
export function OverviewEvolution({ children }: { children: ReactNode }) {
  return <Dataset file="overview/original-evolution-consumption.json" fallback={children}>{payload => {
    const total = Number(payload.total);
    const parts = rows(payload.slices).map(row => ({ name: text(row.label), value: Number(row.value) }));
    if (typeof payload.unallocated === 'number' && payload.unallocated > 0) parts.push({ name: 'Unallocated', value: payload.unallocated });
    const reconciles = total > 0 && parts.every(row => Number.isFinite(row.value) && row.value >= 0)
      && Math.abs(parts.reduce((sum, part) => sum + part.value, 0) - total) < 0.000001;
    if (!reconciles) return children;
    const unit = text(payload.unit, 'tokens');
    return <article className={overview.panel}>
      <h3>Original Evolution consumption</h3>
      <p>{text(payload.scope)} · {amount(payload.total, unit)}.
        {typeof payload.sourceCutoffUtc === 'string' && <> Published scope through <time dateTime={payload.sourceCutoffUtc}>
          {payload.sourceCutoffUtc.slice(0, 10)}</time> UTC.</>}</p>
      {/* One slice dominated the former pie chart, so the parts are listed with their values only. */}
      <dl className={overview.legend + ' ' + overview.plainLegend}>{parts.map(({ name, value }) => <div key={name}><dt>{name}</dt><dd>{amount(value, unit)}</dd></div>)}</dl>
      {typeof payload.unallocated === 'number' && <p className={styles.note}>{amount(payload.unallocated)} unallocated {unit}</p>}
      <Coverage value={payload.coverage} />
      <Dataset file="overview/original-evolution-agents.json" label="Original Evolution agent evidence">
        {agents => <EditorialProse><h4>Agent evidence</h4>
          {/* Summary entries stay lean: name and key figures. Unknown values, costs and caveats live on the
              agent's own page, and a caveat shared by every entry is stated once. */}
          {(finite(agents.orchestration) !== null || finite(agents.unallocated) !== null) && <p>
            {finite(agents.orchestration) !== null && <>Direct orchestration {amount(agents.orchestration, unit)}. </>}
            {finite(agents.unallocated) !== null && <>Unallocated {amount(agents.unallocated, unit)}.</>}</p>}
          <ul>{rows(agents.agents).map(row => {
            const tokens = finite(asRow(row.measuredUsage).totalTokens);
            return <li key={text(row.slug)}><RecordLink kind="agents" slug={row.slug}>{text(row.name)}</RecordLink>
              {' · '}{count(row.invocationCount, 'invocation')}{tokens !== null && <> · {amount(tokens, 'tokens')}</>}</li>;
          })}</ul>
          {Array.from(new Set(rows(agents.agents).map(row => text(row.attributionBasis, '')).filter(Boolean)))
            .map(basis => <p key={basis} className={styles.note}>{basis}.</p>)}</EditorialProse>}
      </Dataset>
      <Dataset file="overview/original-evolution-prompts.json" label="Original Evolution prompt evidence">
        {prompts => <EditorialProse><h4>Prompt evidence</h4>
          <p>{amount(prompts.measuredPromptCount)} of {amount(prompts.trackedPromptCount)} measured.</p>
          <p>Reconciled scope {amount(asRow(prompts.reconciliation).totalTokens, unit)}.</p>
          <PromptRefs refs={prompts.approvedPromptRefs} />
        </EditorialProse>}
      </Dataset>
      <details className={styles.disclosure}><summary>Reference Evolution and reviewer streams</summary>{children}</details>
    </article>;
  }}</Dataset>;
}
