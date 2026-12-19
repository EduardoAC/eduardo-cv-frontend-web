'use client';

import { useState, type ReactNode } from 'react';
import { EvidenceSection, EditorialProse } from './FactoryEditorial';
import AnalyticsDatasetChart, { amount, count } from './AnalyticsDatasetChart';
import { asRow, finite, publicSlug, rows, strings, text, useAnalyticsDataset, type JsonRow } from '@/lib/factory/analytics-datasets';
import styles from './ArchiveAnalytics.module.scss';
import overview from './Overview.module.scss';

const factoryPath = '/projects/software-factory';
// Savings and payback require verified investment and recurring savings; never imply a zero.
const evidenced = (value: unknown, unit: string) => finite(value) === null ? 'Not established' : amount(value, unit);
type CapabilityKind = 'agents' | 'skills' | 'tools';
// A value under its own label needs no unit name when it is missing.
const labelled = (value: unknown, unit: string) => finite(value) === null ? 'Unavailable' : amount(value, unit);
// Mid-sentence cost text: "Estimated cost unavailable" rather than a capitalised bare value.
const estimatedCost = (value: unknown, currency: unknown) => finite(value) === null ? 'Estimated cost unavailable'
  : 'Estimated cost ' + amount(value, text(currency, ''));

function RecordLink({ kind, slug, children }: { kind: CapabilityKind | 'executions' | 'improvements'; slug: unknown; children?: ReactNode }) {
  const safe = publicSlug(slug);
  if (!safe) return children ?? null;
  return <a href={factoryPath + '/' + kind + '/' + safe}>{children ?? safe}</a>;
}

function Metrics({ pairs }: { pairs: [string, ReactNode][] }) {
  return <dl className={styles.summary}>
    {pairs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

function Dataset({ file, label, fallback, children }: {
  file: string; label?: string; fallback?: ReactNode; children: (payload: JsonRow, coverage: JsonRow, metadata: JsonRow) => ReactNode;
}) {
  const state = useAnalyticsDataset(file);
  if (state.status === 'ready') return children(state.payload, state.coverage, state.metadata);
  if (fallback !== undefined) return <>{fallback}
    {label && state.status === 'unavailable' && <p role="status">{label} data unavailable. Showing the reference archive.</p>}</>;
  if (!label) return null;
  return <p role="status">{state.status === 'loading' ? 'Loading ' + label.toLowerCase() + '…' : label + ' data unavailable.'}</p>;
}

function Coverage({ value }: { value: unknown }) {
  const row = asRow(value);
  return <p className={styles.note}>{amount(row.measuredCount)} of {amount(row.eligibleCount)} eligible observations measured.
    {typeof row.provisionalCount === 'number' && row.provisionalCount > 0 && <> {count(row.provisionalCount, 'provisional observation')}.</>}</p>;
}

function PromptRefs({ refs }: { refs: unknown }) {
  const slugs = strings(refs);
  if (!slugs.length) return <p>No published prompt details in this cohort.</p>;
  return <ul>{slugs.map(slug => <li key={slug}><RecordLink kind="executions" slug={slug} /></li>)}</ul>;
}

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
    const palette = ['var(--color-link)', 'var(--color-warning)', 'var(--color-success)', 'var(--color-text-secondary)'];
    let position = 0;
    const stops = parts.map(({ value }, index) => {
      const start = position;
      position += value / total * 100;
      return palette[index % palette.length] + ' ' + start + '% ' + position + '%';
    });
    const unit = text(payload.unit, 'tokens');
    return <article className={overview.panel}>
      <h3>Original Evolution consumption</h3>
      <p>{text(payload.scope)} · {amount(payload.total, unit)}.
        {typeof payload.sourceCutoffUtc === 'string' && <> Published scope through <time dateTime={payload.sourceCutoffUtc}>
          {payload.sourceCutoffUtc.slice(0, 10)}</time> UTC.</>}</p>
      <div className={overview.datasetComposition} aria-hidden="true" style={{ background: 'conic-gradient(' + stops.join(', ') + ')' }} />
      <dl className={overview.legend}>{parts.map(({ name, value }) => <div key={name}><dt>{name}</dt><dd>{amount(value, unit)}</dd></div>)}</dl>
      {typeof payload.unallocated === 'number' && <p className={styles.note}>{amount(payload.unallocated)} unallocated {unit}</p>}
      <Coverage value={payload.coverage} />
      <Dataset file="overview/original-evolution-agents.json" label="Original Evolution agent evidence">
        {agents => <EditorialProse><h4>Agent evidence</h4>
          <p>Direct orchestration {amount(agents.orchestration, unit)}. Unallocated {amount(agents.unallocated, unit)}.</p>
          <ul>{rows(agents.agents).map(row =>
          <li key={text(row.slug)}><RecordLink kind="agents" slug={row.slug}>{text(row.name)}</RecordLink>
            {' · '}{count(row.invocationCount, 'invocation')} · {amount(asRow(row.measuredUsage).totalTokens, 'tokens')}
            {' · '}{text(row.attributionBasis, 'Attribution unavailable')}
            {' · '}{estimatedCost(row.estimatedCost, row.currency)}</li>)}</ul></EditorialProse>}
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

export function ArchiveDatasetMetrics({ children }: { children: ReactNode }) {
  return <Dataset file="analytics/measured-archive.json" fallback={children}>{(payload, coverage, metadata) => {
    const usage = asRow(payload.usage);
    return <>
    <Metrics pairs={[
      ['Tracked terminal prompts', amount(payload.trackedPromptCount)],
      ['Reconciled prompt totals', amount(payload.reconciledPromptCount)],
      ['Workflows', amount(payload.workflowCount)],
      ['Published prompts', amount(payload.approvedPublicPromptCount)],
      ['Open or pending prompts', amount(payload.openPendingCount)],
      ['Observed tokens', amount(usage.totalTokens)],
      ['Input tokens', amount(usage.inputTokens)], ['Cached input tokens', amount(usage.cachedInputTokens)],
      ['Uncached input tokens', amount(usage.uncachedInputTokens)], ['Output tokens', amount(usage.outputTokens)],
      ['Reasoning tokens within output', amount(usage.reasoningTokens)],
    ]} />
    <p className={styles.note}>UTC coverage from {text(asRow(payload.dateRange).from)} to {text(asRow(payload.dateRange).through)}.
      {' '}Snapshot cutoff <time dateTime={text(metadata.cutoffUtc, '')}>{text(metadata.cutoffUtc)}</time>.</p>
    <Coverage value={coverage} />
    {typeof payload.sourceCoverage === 'string' && <p className={styles.note}>{payload.sourceCoverage}</p>}
    <details className={styles.disclosure}><summary>Reference archive</summary>{children}</details>
  </>; }}</Dataset>;
}

export function HistoricalDataset({ children }: { children: ReactNode }) {
  return <Dataset file="analytics/historical-consumption.json" label="Historical consumption" fallback={children}>
    {payload => <><AnalyticsDatasetChart payload={payload} historical />
      <details className={styles.disclosure}><summary>Reference archive and delegate activity</summary>{children}</details></>}
  </Dataset>;
}

function CapabilityCohorts({ payload }: { payload: JsonRow }) {
  const [kind, setKind] = useState<CapabilityKind>('agents');
  const entries = rows(payload[kind]);
  return <div className={styles.trend}>
    <fieldset className={styles.controls}><legend>Filter capability evidence</legend>
      <label>Capability<select value={kind} onChange={event => setKind(event.target.value as CapabilityKind)}>
        <option value="agents">Agents</option><option value="skills">Skills</option><option value="tools">Tools</option>
      </select></label>
    </fieldset>
    {entries.length > 0 ? <ul>{entries.map(row => <li key={text(row.slug)}>
      <RecordLink kind={kind} slug={row.slug}>{text(row.name)}</RecordLink>
      {' · '}{count(row.invocationCount, 'invocation')} · {estimatedCost(row.estimatedCost, row.currency)}
    </li>)}</ul> : <p>No observed invocations in this cohort.</p>}
    <p>Invocation totals can overlap across capabilities. {finite(payload.unallocated) === null ? 'Unallocated cost unavailable' : 'Unallocated cost ' + amount(payload.unallocated)}.</p>
  </div>;
}

const dimensionLabels: Record<string, string> = { category: 'Category', complexity: 'Complexity', contentType: 'Content type',
  domain: 'Domain', intent: 'Intent', model: 'Model', outcome: 'Outcome', version: 'Execution version', workflow: 'Workflow' };
const dimensionLabel = (key: string) => dimensionLabels[key] ?? key;
const sentence = (value: string) => value ? value[0].toUpperCase() + value.slice(1) : value;

function CategoryCohorts({ payload, cutoffUtc }: { payload: JsonRow; cutoffUtc: string }) {
  const [dimension, setDimension] = useState('');
  const [category, setCategory] = useState('');
  const entries = rows(payload.categories);
  const dimensions = Array.from(new Set(entries.map(row => text(row.dimension, 'category')))).sort();
  // A dimension whose only value is Unknown is reported once, not as a repeated row.
  const unclassified = dimensions.filter(key => entries.filter(row => text(row.dimension, 'category') === key)
    .every(row => /^unknown$/i.test(text(row.label))));
  const cohort = entries.filter(row => (!dimension || text(row.dimension, 'category') === dimension)
    && !unclassified.includes(text(row.dimension, 'category')));
  const tracked = finite(asRow(payload.coverage).eligibleCount);
  const selected = cohort.find(row => row.id === category);
  const shownUnclassified = unclassified.filter(key => !dimension || key === dimension);
  return <EditorialProse>
    <p>Taxonomy version {String(payload.taxonomyVersion)}.</p>
    {dimensions.length > 0 && <div className={styles.trend}>
      <fieldset className={styles.controls}><legend>Filter categories</legend>
        <label>Dimension<select value={dimension} onChange={event => { setDimension(event.target.value); setCategory(''); }}>
          <option value="">All dimensions</option>{dimensions.map(key => <option key={key} value={key}>{dimensionLabel(key)}</option>)}
        </select></label>
        {dimension && cohort.length > 0 && <label>Cohort<select value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">All cohorts</option>{cohort.map(row => <option key={text(row.id)} value={text(row.id)}>{sentence(text(row.label))}</option>)}
        </select></label>}
      </fieldset>
      {shownUnclassified.length > 0 && <p>Not classified: {shownUnclassified.map(dimensionLabel).join(', ')}
        {tracked !== null && <> ({count(tracked, 'tracked prompt')} each recorded as unknown)</>}.</p>}
      {cohort.length > 0 && <ul>{(selected ? [selected] : cohort).map((row, index) => <li key={text(row.id, String(index))}>
        {dimensionLabel(text(row.dimension, 'category'))}: {sentence(text(row.label))} · {count(row.trackedPromptCount, 'tracked prompt')} · {amount(row.measuredPromptCount)} measured
        {' · '}{amount(row.meanTokens, 'tokens per measured execution')}
      </li>)}</ul>}
      {selected && <AnalyticsDatasetChart key={category} payload={selected} cutoffUtc={cutoffUtc} />}
    </div>}
    {dimensions.length === 0 && <p>Classification measurements are unavailable for this cohort.</p>}
  </EditorialProse>;
}

// Long numbers inside published text ("13440 cached input tokens") get thousands separators.
const readable = (value: unknown) => text(value).replace(/\d{4,}/g, digits => Number(digits).toLocaleString('en-GB'));

// Matched cases side by side: one column per case, one row per measure, so the cases can be compared directly.
function Comparisons({ payload }: { payload: JsonRow }) {
  const comparisons = rows(payload.comparisons);
  if (!comparisons.length) return null;
  const measures: [string, (row: JsonRow) => ReactNode][] = [
    ['Accepted pairs', row => count(row.sampleSize, 'accepted pair')],
    ['Baseline', row => amount(asRow(row.baseline).meanTokens, 'tokens per execution')],
    ['Candidate', row => amount(asRow(row.candidate).meanTokens, 'tokens per execution')],
    ['Observed difference', row => amount(row.tokensSavedPerAcceptedExecution, 'tokens per accepted execution')],
    ['Estimated API-equivalent difference', row => amount(row.estimatedSavings, text(row.currency, ''))],
    ['Model and effort', row => <>{text(row.provider)} · {text(row.model)} · {text(row.effort)}</>],
    ['Cache and rubric', row => <>{readable(row.cache)} · {readable(row.rubric)}</>],
    ['Independent acceptance', row => <>{text(row.quality)} · {text(row.status)}</>],
    ['Basis', row => typeof row.basis === 'string' ? readable(row.basis) : 'Unavailable'],
  ];
  return <div className={styles.tableRegion} role="region" tabIndex={0} aria-label="Matched comparisons">
    <table className={styles.table + ' ' + styles.comparisonTable}>
      <caption>Matched comparisons, one column per case</caption>
      <thead><tr><th scope="col">Measure</th>{comparisons.map((row, index) =>
        <th scope="col" key={text(row.id, String(index))}>{text(row.title)}</th>)}</tr></thead>
      <tbody>{measures.map(([label, cell]) => <tr key={label}><th scope="row">{label}</th>
        {comparisons.map((row, index) => <td key={text(row.id, String(index))}>{cell(row)}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}

export function AnalyticsEvidenceDatasets() {
  return <>
    <Dataset file="analytics/capability-breakdown.json">{payload =>
      <EvidenceSection id="observed-capability-cohorts" title="Recorded capability cohorts"><CapabilityCohorts payload={payload} /></EvidenceSection>}
    </Dataset>
    <Dataset file="analytics/efficiency-evidence.json">{payload =>
      <EvidenceSection id="matched-evidence" title="Matched execution evidence"><EditorialProse>
        <p>{text(payload.methodology)}</p><Comparisons payload={payload} />
      </EditorialProse></EvidenceSection>}
    </Dataset>
    <Dataset file="analytics/categories.json">{(payload, _coverage, metadata) =>
      <EvidenceSection id="prompt-classification" title="Prompt classification">
        <CategoryCohorts payload={payload} cutoffUtc={text(metadata.cutoffUtc, '')} />
      </EvidenceSection>}
    </Dataset>
    <Dataset file="analytics/evolution.json">{payload =>
      <EvidenceSection id="version-comparisons" title="Version and improvement comparisons">
        <EditorialProse>
          {rows(payload.versions).map(row => <p key={text(row.version)}>{text(row.label)} {text(row.version)} · {text(row.changedOn)}. {text(row.basis)}</p>)}
          {rows(payload.improvements).length > 0
            ? <div className={styles.tableRegion} role="region" tabIndex={0} aria-label="Improvement comparisons">
              <table className={styles.table + ' ' + styles.comparisonTable}>
                <caption>Improvements with their investment, recurring savings and payback</caption>
                <thead><tr><th scope="col">Improvement</th><th scope="col">Result</th><th scope="col">Changed on</th>
                  <th scope="col">Investment</th><th scope="col">Recurring savings</th><th scope="col">Payback</th></tr></thead>
                <tbody>{rows(payload.improvements).map(row => <tr key={text(row.slug)}>
                  <th scope="row"><RecordLink kind="improvements" slug={row.slug}>{text(row.title)}</RecordLink></th>
                  <td>{text(row.outcome, 'Result unavailable')}</td><td>{typeof row.changedOn === 'string' ? <time dateTime={row.changedOn}>{row.changedOn}</time> : 'Date unavailable'}</td>
                  <td>{amount(row.investmentTokens, 'tokens')}</td>
                  <td>{evidenced(row.tokensSavedPerAcceptedExecution, 'tokens per accepted execution')}</td>
                  <td>{evidenced(row.executionsToRecover, 'accepted executions')}</td></tr>)}</tbody>
              </table>
            </div>
            : <p>No published matched version comparisons.</p>}
          <Comparisons payload={payload} />
        </EditorialProse>
      </EvidenceSection>}
    </Dataset>
  </>;
}

export function CapabilityDatasetStats({ kind, slug, children }: { kind: CapabilityKind; slug: string; children: ReactNode }) {
  return <Dataset file={kind + '/index.json'} fallback={children}>{payload => {
    const entry = rows(payload.capabilities).find(row => row.slug === slug);
    if (!entry) return children;
    const coverage = asRow(entry.coverage);
    const period = asRow(entry.dateRange ?? payload.dateRange);
    const observed = finite(entry.invocationCount);
    return <>
      {count(entry.distinctPromptCount, 'distinct prompt')} · {count(entry.invocationCount, 'invocation')}
      {' · '}Version {text(entry.version)} · {observed === 0 ? 'No tokens recorded' : amount(asRow(entry.observedUsage).totalTokens, 'tokens')}
      {' · '}{estimatedCost(entry.estimatedCost, entry.currency)}.
      {' '}{amount(coverage.measuredCount)} of {amount(coverage.eligibleCount)} measured.
      {' '}{typeof period.from === 'string' && typeof period.through === 'string'
        ? 'UTC coverage ' + period.from + ' to ' + period.through + '.' : 'Activity period unavailable.'}
      {observed === 0 && <> Configured, with no recorded invocations in this period.</>}
    </>;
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
