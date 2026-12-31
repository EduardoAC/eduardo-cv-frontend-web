'use client';

import { useState, type ReactNode } from 'react';
import { EvidenceSection, EditorialProse } from './EditorialProse';
import AnalyticsDatasetChart, { amount, count } from './AnalyticsDatasetChart';
import { asRow, finite, publicSlug, rows, text, type JsonRow } from '@/lib/factory/analytics-datasets';
import styles from './ArchiveAnalytics.module.scss';
import { type CapabilityKind, estimatedCost, RecordLink, Metrics, Dataset, Coverage } from './DatasetViewParts';

// Savings and payback require verified investment and recurring savings; never imply a zero.
const evidenced = (value: unknown, unit: string) => finite(value) === null ? 'Not established' : amount(value, unit);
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
const share = (value: unknown) => finite(value) === null ? 'Unavailable' : (100 * Number(value)).toFixed(1) + '%';
const periodLabels: Record<string, string> = { before: 'Before', 'step-day': 'Step day', after: 'After' };
function Table({ label, caption, head, children }: { label: string; caption: string; head: string[]; children: ReactNode }) {
  return <div className={styles.tableRegion} role="region" tabIndex={0} aria-label={label}>
    <table className={`${styles.table} ${styles.tokenTable}`}>
      <caption>{caption}</caption>
      <thead><tr>{head.map(cell => <th scope="col" key={cell}>{cell}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>;
}
// Token attribution from the public telemetry export: native totals per client with calibration and confidence
// stated beside them, the costliest origins, the self-cost trend around a step and cost by workflow.
function TokenAttribution({ payload }: { payload: JsonRow }) {
  const clients = rows(payload.clients);
  const origins = rows(payload.capabilities).sort((left, right) => Number(right.totalTokens) - Number(left.totalTokens)).slice(0, 12);
  const trend = asRow(payload.selfCostTrend);
  const step = asRow(trend.step);
  const workflows = rows(payload.workflows);
  return <EditorialProse>
    <p>{text(asRow(payload.source).basis, '')} Native totals are exact; shares by origin are apportioned estimates whose uncertainty is the calibration error below.</p>
    <Table label="Token attribution by client" caption="Native totals, cache reuse, telemetry self-cost and calibration per client"
      head={['Client', 'Total tokens', 'Cache-hit ratio', 'Self-cost', 'Self-cost share', 'Shared share p90', 'Calibration p90']}>
      {clients.map(row => {
        const calibration = asRow(row.calibration);
        const shared = asRow(row.sharedShare);
        const selfCost = asRow(row.selfCost);
        return <tr key={text(row.provider)}>
          <th scope="row">{text(row.provider)}</th>
          <td>{amount(row.totalTokens)}</td>
          <td>{share(row.cacheHitRatio)}</td>
          <td>{amount(selfCost.totalTokens)}</td>
          <td>{share(selfCost.share)}</td>
          <td>{Object.keys(shared).length ? <>{share(shared.p90)} of {share(shared.ceiling)}{shared.enforced === true ? ', enforced' : ', report only'}</> : 'Unavailable'}</td>
          <td>{Object.keys(calibration).length ? <>{share(calibration.p90)} over {count(calibration.sampleSize, 'step')}</> : 'Unavailable'}</td>
        </tr>;
      })}
    </Table>
    <ul>{clients.map(row => <li key={text(row.provider)}>{text(row.provider)}: {text(row.confidence)}</li>)}</ul>
    {clients.some(row => rows(asRow(row.calibration).kinds).length > 0) &&
      <Table label="Calibration by segment kind" caption="Estimate error by segment kind (report only; target p90 20%)"
        head={['Client', 'Segment kind', 'p50', 'p90', 'Steps']}>
        {clients.flatMap(row => rows(asRow(row.calibration).kinds).map(kind => <tr key={text(row.provider) + text(kind.kind)}>
          <th scope="row">{text(row.provider)}</th><td>{text(kind.kind)}</td><td>{share(kind.p50)}</td><td>{share(kind.p90)}</td>
          <td>{amount(kind.sampleSize)}</td></tr>))}
      </Table>}
    {origins.length > 0 && <Table label="Costliest origins" caption="Costliest origins: agents, skills, tools and direct content"
      head={['Client', 'Kind', 'Origin', 'Total tokens', 'Estimated share', 'Confidence']}>
      {origins.map((row, index) => <tr key={index}>
        <th scope="row">{text(row.provider)}</th><td>{text(row.kind)}</td>
        <td>{publicSlug(row.slug) ? <RecordLink kind={(text(row.kind) + 's') as CapabilityKind} slug={row.slug}>{text(row.name, 'Unnamed')}</RecordLink> : text(row.name, 'Unnamed')}</td>
        <td>{amount(row.totalTokens)}</td><td>{share(row.estimatedShare)}</td>
        <td>{sentence(text(row.confidence))}</td>
      </tr>)}
    </Table>}
    {rows(trend.periods).length > 0 && <>
      <h3>Telemetry self-cost around {text(step.label)}</h3>
      <p>{text(step.label)} landed on <time dateTime={text(step.day, '')}>{text(step.day)}</time> (UTC). {text(trend.basis, '')}</p>
      <Table label="Self-cost by period" caption={'Telemetry self-cost before and after ' + text(step.label)}
        head={['Client', 'Period', 'Days (UTC)', 'Prompts', 'Self-cost', 'Share', 'Median prompt share']}>
        {rows(trend.periods).filter(row => finite(row.prompts)).map(row => <tr key={text(row.provider) + text(row.period)}>
          <th scope="row">{text(row.provider)}</th><td>{periodLabels[text(row.period, '')] ?? text(row.period)}</td>
          <td>{row.from === row.through ? text(row.from, '–') : text(row.from, '–') + ' to ' + text(row.through, '–')}</td>
          <td>{amount(row.prompts)}</td><td>{amount(row.selfCostTokens, 'tokens')}</td><td>{share(row.share)}</td><td>{share(row.medianPromptShare)}</td>
        </tr>)}
      </Table>
    </>}
    {workflows.length > 0 && <>
      <h3>Cost by workflow</h3>
      <p>A workflow is one session or thread. Workflows are ranked, never named.</p>
      <Table label="Cost by workflow" caption="Workflow totals per client"
        head={['Client', 'Workflows', 'Prompts', 'Median', 'p90', 'Costliest', 'Self-cost']}>
        {workflows.map(row => <tr key={text(row.provider)}>
          <th scope="row">{text(row.provider)}</th><td>{amount(row.count)}</td><td>{amount(row.prompts)}</td>
          <td>{amount(row.medianTokens, 'tokens')}</td><td>{amount(row.p90Tokens, 'tokens')}</td><td>{amount(row.maxTokens, 'tokens')}</td>
          <td>{amount(row.selfCostTokens, 'tokens')}</td>
        </tr>)}
      </Table>
      <Table label="Costliest workflows" caption="The costliest workflows per client"
        head={['Client', 'Rank', 'Days (UTC)', 'Prompts', 'Total tokens', 'Self-cost']}>
        {workflows.flatMap(row => rows(row.top).map(entry => <tr key={text(row.provider) + String(entry.rank)}>
          <th scope="row">{text(row.provider)}</th><td>{amount(entry.rank)}</td>
          <td>{entry.from === entry.through ? text(entry.from, '–') : text(entry.from, '–') + ' to ' + text(entry.through, '–')}</td>
          <td>{amount(entry.prompts)}</td><td>{amount(entry.totalTokens)}</td><td>{amount(entry.selfCostTokens)}</td>
        </tr>))}
      </Table>
    </>}
  </EditorialProse>;
}
export function AnalyticsEvidenceDatasets() {
  return <>
    <Dataset file="analytics/capability-breakdown.json">{payload =>
      <EvidenceSection id="observed-capability-cohorts" title="Recorded capability cohorts"><CapabilityCohorts payload={payload} /></EvidenceSection>}
    </Dataset>
    <Dataset file="analytics/token-attribution.json">{payload =>
      <EvidenceSection id="token-attribution" title="Token attribution"><TokenAttribution payload={payload} /></EvidenceSection>}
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
