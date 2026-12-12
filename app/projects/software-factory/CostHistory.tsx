'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { buckets, periodStart, summarize, type CostRow, type Metric, type Period } from '@/lib/factory/cost-history';
import styles from './SoftwareFactoryPage.module.scss';

const periods = { execution: 'Per execution', day: 'Daily', week: 'Weekly', month: 'Monthly' };
const metrics = { average: 'Tokens per measured execution', total: 'Total reconciled tokens',
  duration: 'Average observed duration', estimate: 'API-equivalent cost per measured execution' };
const filterOptions = { average: 'Tokens per execution', total: 'Total tokens', duration: 'Average duration', estimate: 'API-equivalent cost' };
const labels = { average: 'tokens per measured execution', total: 'tokens', duration: 'seconds', estimate: '' };
const number = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
const day = /^\d{4}-\d{2}-\d{2}$/;
type EntityOption = { id: string; label: string; unit: string; rows: CostRow[]; cutoff?: string };
const noOptions: EntityOption[] = [];
type Filters = { period: Period; metric: Metric; from: string; to: string; entity: string };

function format(value: number | null, currency?: string | null) {
  if (value === null) return 'Unavailable';
  return currency ? new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(value)
    : number.format(value);
}

export default function CostHistory({ rows, filters = false, unit: defaultUnit = 'execution', options = noOptions, cutoff }: {
  rows: CostRow[]; filters?: boolean; unit?: string;
  options?: EntityOption[]; cutoff?: string;
}) {
  const [selected, setSelected] = useState<Filters>({ period: 'execution', metric: 'average', from: '', to: '', entity: '' });
  useEffect(() => {
    if (!filters) return;
    const read = () => {
      const url = new URLSearchParams(window.location.search);
      const period = url.get('period') ?? '';
      const metric = url.get('metric') ?? '';
      const from = url.get('from') ?? '';
      const to = url.get('to') ?? '';
      const entity = url.get('entity') ?? '';
      setSelected({ period: Object.prototype.hasOwnProperty.call(periods, period) ? period as Period : 'execution',
        metric: Object.prototype.hasOwnProperty.call(metrics, metric) ? metric as Metric : 'average',
        from: day.test(from) ? from : '', to: day.test(to) ? to : '',
        entity: options.some((option) => option.id === entity) ? entity : '' });
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, [filters, options]);

  function update(key: keyof Filters, value: string) {
    const next = { ...selected, [key]: value };
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    window.history.replaceState(window.history.state, '', url);
    setSelected(next);
  }
  const { period, metric, from, to, entity } = selected;
  const option = options.find((option) => option.id === entity);
  const source = option?.rows ?? rows;
  const unit = option?.unit ?? defaultUnit;
  const visible = source.filter((row) => (!from || row.date >= from) && (!to || row.date <= to));
  const summary = summarize(visible, metric);
  const points = buckets(visible, period, metric);
  const selectedCutoff = option?.cutoff ?? cutoff;
  const latestBucket = period !== 'execution' && selectedCutoff
    ? periodStart(selectedCutoff.slice(0, 10), period) : null;
  const known = points.filter((point) => point.value !== null);
  const max = Math.max(1, ...known.map((point) => point.value ?? 0));
  const printableMetric = metrics[metric].replace('execution', unit);

  return <div className={styles.costHistory}>
    {filters && <fieldset className={styles.filters}>
      <legend>Filter history</legend>
      <label>Group by<select value={period} onChange={(event) => update('period', event.target.value)}>
        {Object.entries(periods).map(([key, label]) => <option key={key} value={key}>{label.replace('execution', unit)}</option>)}
      </select></label>
      <label>Metric<select value={metric} onChange={(event) => update('metric', event.target.value)}>
        {Object.entries(filterOptions).map(([key, label]) => <option key={key} value={key}>{label.replace('execution', unit)}</option>)}
      </select></label>
      {options.length > 0 && <label>Entity<select value={entity} onChange={(event) => update('entity', event.target.value)}>
        <option value="">Factory</option>
        {options.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>}
      <label>From (UTC)<input type="date" value={from} onChange={(event) => update('from', event.target.value)} /></label>
      <label>Through (UTC)<input type="date" value={to} onChange={(event) => update('to', event.target.value)} /></label>
    </fieldset>}
    <p role="status">
      {summary.value === null ? <strong>{printableMetric} unavailable.</strong> : <>
        <strong>{format(summary.value, summary.currency)}</strong>{' '}{labels[metric].replace('execution', unit)}
      </>}{' '}
      {summary.measured} measured of {summary.eligible} {unit}{summary.eligible === 1 ? '' : 's'} in this view.
      {summary.tokens !== null && metric !== 'total' && (metric !== 'average' || summary.measured > 1) && <> Reconciled volume {format(summary.tokens)} tokens.</>}
      {summary.partialCount > 0 && <> {summary.partialCount} partial observations are outside the measured cohort.</>}
    </p>
    {known.length > 1 && new Set(known.map((point) => point.currency)).size <= 1 && <figure className={styles.costChart}>
      <figcaption>{printableMetric}</figcaption>
      <div aria-hidden="true">{known.map((point) => <div key={point.key} className={styles.chartRow}>
        <span>{point.label}</span>
        <span className={styles.chartTrack}>
          <span style={{ inlineSize: (100 * (point.value ?? 0) / max) + '%' }} />
        </span>
        <span>{format(point.value, point.currency)}</span>
      </div>)}</div>
    </figure>}
    {points.length > 0 && <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable cost history">
      <table>
        <caption>{printableMetric} and measurement coverage</caption>
        <thead><tr><th scope="col">Period (UTC)</th><th scope="col">Value</th><th scope="col">Measured</th></tr></thead>
        <tbody>{points.map((point) => <tr key={point.key}>
          <th scope="row">{period === 'execution' ? <Link href={visible.find((row) => row.id === point.key)!.href}>{point.label}</Link> : <>{point.label}{point.date === latestBucket && ' (through cutoff)'}</>}</th>
          <td>{format(point.value, point.currency)}</td>
          <td>{point.measured} of {point.eligible}</td>
        </tr>)}</tbody>
      </table>
    </div>}
    {period !== 'execution' && points.length > 0 && <p>Period totals cover the observed attempts within the selected dates. Weeks start on Monday UTC.{selectedCutoff && <> Observation cutoff <time dateTime={selectedCutoff}>{selectedCutoff}</time>.</>}</p>}
  </div>;
}
