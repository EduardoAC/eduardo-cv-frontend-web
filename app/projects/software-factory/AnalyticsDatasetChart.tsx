'use client';

import { useId, useState } from 'react';
import { asRow, finite, rows, text, type JsonRow } from '@/lib/factory/analytics-datasets';
import { formatDuration, signed } from '@/lib/factory/format';
import styles from './ArchiveAnalytics.module.scss';

const periods = { day: 'Daily', week: 'Weekly', month: 'Monthly' };
type Period = keyof typeof periods;
type Measure = 'tokens' | 'estimatedCost' | 'activity';
const labels = { tokens: 'Mean tokens', estimatedCost: 'Mean estimated cost', activity: 'Recorded invocations' };
const format = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
// Axis ticks use compact whole numbers ("14.3M") so they fit the fixed axis column.
const tick = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 });
// A word unit names the missing value ("Tokens unavailable"). Abbreviated units are named in words, and a currency
// code or no unit gives plain "Unavailable" where a label already names the value.
const unitNames: Record<string, string> = { ms: 'duration', bytes: 'size', 'bytes context': 'context size' };
const missing = (unit: string) => {
  const name = unitNames[unit] ?? unit;
  return /^[a-z]/.test(name) ? name[0].toUpperCase() + name.slice(1) + ' unavailable' : 'Unavailable';
};

export function amount(value: unknown, unit = '') {
  const number = finite(value);
  if (number === null) return missing(unit);
  if (unit === 'ms') return signed(formatDuration(number));
  return signed(format.format(number)) + (unit ? ' ' + unit : '');
}

// The summary sentence reads a mean or a change in tokens as whole tokens. The exact values table keeps the
// decimals, so each mean still reconciles with its period total.
export function summaryAmount(value: unknown, unit = '') {
  const number = finite(value);
  return unit === 'tokens' && number !== null ? signed(whole.format(number)) + ' tokens' : amount(value, unit);
}

export function count(value: unknown, singular: string, plural = singular + 's') {
  const number = finite(value);
  return number === null ? missing(plural) : format.format(number) + ' ' + (number === 1 ? singular : plural);
}

export default function AnalyticsDatasetChart({ payload, historical = false, capability, cutoffUtc = '', embedded = false }: {
  payload: JsonRow; historical?: boolean; capability?: 'activity' | 'cost'; cutoffUtc?: string; embedded?: boolean;
}) {
  const title = useId();
  const [period, setPeriod] = useState<Period>('week');
  const [model, setModel] = useState('all');
  const [measure, setMeasure] = useState<Measure>(capability === 'activity' ? 'activity' : 'tokens');
  const [from, setFrom] = useState('');
  const [through, setThrough] = useState('');
  const points = rows(asRow(payload.periods)[period]).flatMap(row => {
    const start = text(row.bucketStartUtc, '').slice(0, 10);
    if (!start || (historical && row.modelId !== model) || (from && start < from) || (through && start > through)) return [];
    const value = measure === 'activity' ? row.invocationCount : measure === 'estimatedCost'
      ? capability ? row.perMeasuredExecutionCost : row.meanEstimatedCost : capability ? row.observedTokens : row.meanTokens;
    const coverage = asRow(measure === 'estimatedCost' ? row.costCoverage : row.coverage);
    const unit = measure === 'estimatedCost' ? text(row.currency ?? payload.currency, '') : measure === 'tokens' ? 'tokens' : '';
    return [{ start, end: text(row.bucketEndUtc, '').slice(0, 10), value: finite(value),
      measured: finite(coverage.measuredCount ?? row.measuredPromptCount ?? row.measuredCount),
      tracked: finite(row.trackedPromptCount ?? row.distinctPromptCount ?? coverage.eligibleCount),
      sum: finite(measure === 'estimatedCost' ? row.estimatedCostSum : row.tokenSum), calls: finite(row.invocationCount), unit }];
  });
  const known = points.filter(point => point.value !== null);
  const max = Math.max(1, ...known.map(point => point.value ?? 0));
  const last = known[known.length - 1];
  const before = known[known.length - 2];
  const change = last && before && last.unit === before.unit ? (last.value ?? 0) - (before.value ?? 0) : null;
  const totalTracked = points.reduce((sum, point) => sum + (point.tracked ?? 0), 0);
  const totalMeasured = points.reduce((sum, point) => sum + (point.measured ?? 0), 0);
  const titleText = capability === 'cost' && measure === 'tokens' ? 'Observed tokens' : labels[measure];

  // A capability with no recorded activity gets one status line instead of an empty chart and filters.
  const inactive = capability && rows(asRow(payload.periods).week).every(row =>
    (finite(row.invocationCount) ?? 0) === 0 && (finite(asRow(row.coverage).eligibleCount) ?? 0) === 0);
  if (inactive) return <p className={styles.trend + ' ' + styles.note}>No recorded invocations in the published period.</p>;

  return <div className={styles.trend + ' ' + styles.datasetTrend + (embedded ? ' ' + styles.embedded : '')
    // Prompt measures carry a multi-line status whose length varies by filter, so its height is reserved.
    + (capability ? '' : ' ' + styles.statusReserved)}>
    <fieldset className={styles.controls}>
      <legend>Filter {historical ? 'historical consumption' : 'the chart'}</legend>
      {historical && <label>Model<select value={model} onChange={event => setModel(event.target.value)}>
        {rows(payload.modelOptions).map(option => <option key={text(option.id)} value={text(option.id)}>{text(option.label)}</option>)}
      </select></label>}
      <label>Group by<select value={period} onChange={event => setPeriod(event.target.value as Period)}>
        {Object.entries(periods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {(historical || capability === 'cost') && <label>Measure<select value={measure} onChange={event => setMeasure(event.target.value as Measure)}>
        <option value="tokens">{capability ? 'Observed tokens' : 'Mean tokens'}</option>
        <option value="estimatedCost">Mean estimated cost</option>
      </select></label>}
      {historical && <>
        <label>From period start (UTC)<input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
        <label>Through period start (UTC)<input type="date" value={through} onChange={event => setThrough(event.target.value)} /></label>
      </>}
    </fieldset>
    <figure className={styles.figure} aria-labelledby={title}>
      <figcaption id={title}>{titleText} by {period}</figcaption>
      {known.length === 0 && <div className={styles.plotEmpty} aria-hidden="true">No measured values for these filters.</div>}
      {known.length > 0 && <div className={styles.plot}>
        <>
          <div className={styles.axis} aria-hidden="true">{[1, 0.5, 0].map(ratio => <span key={ratio}>{tick.format(max * ratio)}</span>)}</div>
          <svg viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true">
            {[0, 59.5, 119].map(y => <line key={y} x1="0" x2="1000" y1={y} y2={y} vectorEffect="non-scaling-stroke" />)}
            {points.map(({ start, value }, index) => value !== null && <rect key={start}
              x={(index + 0.13) * 1000 / points.length} width={740 / points.length}
              y={119 * (1 - value / max)} height={Math.max(1, 119 * value / max)} rx="2" />)}
          </svg>
        </>
      </div>}
      {known.length > 0 && <div className={styles.chartDates}>
        <time dateTime={points[0].start}>{points[0].start}</time>
        {points.length > 1 && <time dateTime={points[points.length - 1].start}>{points[points.length - 1].start}</time>}
      </div>}
    </figure>
    <div className={styles.datasetStatus} role="status">
      {!capability && points.length > 0 && <p>{amount(totalMeasured)} measured out of {count(totalTracked, 'tracked prompt')} in these periods.</p>}
      <p className={!last && known.length === 0 ? styles.visuallyHidden : undefined}>{!last ? 'No measured values for these filters.'
        : capability === 'activity' ? count(last.calls, 'invocation') + ' in the latest period'
        : <>{summaryAmount(last.value, last.unit)} in the latest measured period.
          {' '}{amount(last.measured)} of {amount(last.tracked)} measured.
          {change !== null && <> Change from previous measured period {summaryAmount(change, last.unit)}
            {before && before.value !== null && before.value > 0 ? ' (' + amount(100 * change / before.value) + '%)' : ''}.</>}</>}</p>
    </div>
    <details className={styles.disclosure}>
      <summary>Exact values and coverage</summary>
      {points.length === 0 ? <p>No recorded periods match the filters.</p> :
      <div className={styles.tableRegion} role="region" tabIndex={0} aria-label={titleText + ' exact values'}>
        <table className={styles.table}>
          <caption>{titleText} and measurement coverage. Weeks start on Monday in UTC.
            {cutoffUtc && <> Snapshot cutoff <time dateTime={cutoffUtc}>{cutoffUtc.replace('T', ' ').replace(/(?:\.000)?Z$/, ' UTC')}</time>.</>}
          </caption>
          <thead><tr><th scope="col">Period starts</th><th scope="col">{titleText}</th>
            {!capability && <th scope="col">Period total</th>}<th scope="col">Measured</th><th scope="col">{capability ? 'Eligible' : 'Prompts'}</th></tr></thead>
          <tbody>{points.map(point => <tr key={point.start}>
            <th scope="row"><time dateTime={point.start}>{point.start}</time>{point.end && <small> to {point.end}{cutoffUtc && point.end > cutoffUtc.slice(0, 10) ? ' (partial period)' : ''}</small>}</th>
            <td>{amount(point.value, point.unit)}</td>{!capability && <td>{amount(point.sum, point.unit)}</td>}
            <td>{amount(point.measured)}</td><td>{amount(point.tracked)}</td></tr>)}</tbody>
        </table>
      </div>}
    </details>
  </div>;
}
