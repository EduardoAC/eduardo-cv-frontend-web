'use client';

import { useId, useState } from 'react';
import { periodStart } from '@/lib/factory/cost-history';
import type { ArchiveDay } from '@/lib/factory/archive';
import styles from './ArchiveAnalytics.module.scss';

const number = new Intl.NumberFormat('en-GB');
const axisNumber = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });

function axisLabel(value: number) {
  for (const [scale, suffix] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const) {
    if (value >= scale) return axisNumber.format(value / scale) + suffix;
  }
  return axisNumber.format(value);
}
const periods = { day: 'Daily', week: 'Weekly', month: 'Monthly' } as const;
const metrics = { count: 'Activity', tokens: 'Observed tokens', duration: 'Timed hours' } as const;
type Period = keyof typeof periods;
type Metric = keyof typeof metrics;
type Series = { id: string; label: string; days: ArchiveDay[] };

export default function ArchiveTrend({ series, defaultMetric = 'tokens' }: { series: Series[]; defaultMetric?: Metric }) {
  const title = useId();
  const [scope, setScope] = useState(series[0]?.id ?? '');
  const [period, setPeriod] = useState<Period>('week');
  const [metric, setMetric] = useState<Metric>(defaultMetric);
  const [cumulative, setCumulative] = useState(false);
  const [from, setFrom] = useState('');
  const [through, setThrough] = useState('');
  const selected = series.find((item) => item.id === scope);
  const groups = new Map<string, { value: number; measured: number; count: number }>();
  for (const row of selected?.days ?? []) {
    if ((from && row.day < from) || (through && row.day > through)) continue;
    const key = periodStart(row.day, period);
    const group = groups.get(key) ?? { value: 0, measured: 0, count: 0 };
    group.count += row.count;
    group.measured += metric === 'tokens' ? row.measured : metric === 'duration' ? row.timed : row.count;
    group.value += metric === 'tokens' ? row.tokens : metric === 'duration' ? row.milliseconds / 3_600_000 : row.count;
    groups.set(key, group);
  }

  let running = 0;
  const points = [];
  for (const [day, row] of Array.from(groups).sort(([a], [b]) => a.localeCompare(b))) {
    running += row.value;
    points.push({ day, ...row, display: row.measured ? (cumulative ? running : row.value) : null });
  }
  const known = points.filter(({ display }) => display !== null);
  const max = known.reduce((peak, point) => Math.max(peak, point.display ?? 0), 1);
  const line = [0, 0.5, 1];
  const label = (cumulative ? 'Cumulative ' : '') + metrics[metric];
  const exact = (value: number) => metric === 'duration' ? value.toLocaleString('en-GB', { maximumFractionDigits: 2 }) : number.format(value);

  return <div className={styles.trend} data-archive-analytics data-archive-trend>
    <fieldset className={styles.controls}>
      <legend>Filter recorded history</legend>
      {series.length > 1 && <label>Scope<select value={scope} onChange={(event) => setScope(event.target.value)}>
        {series.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>}
      <label>Group by<select value={period} onChange={(event) => setPeriod(event.target.value as Period)}>
        {Object.entries(periods).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
      </select></label>
      <label>Measure<select value={metric} onChange={(event) => setMetric(event.target.value as Metric)}>
        {Object.entries(metrics).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
      </select></label>
      <label>From (UTC)<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label>Through (UTC)<input type="date" value={through} onChange={(event) => setThrough(event.target.value)} /></label>
      <label className={styles.checkbox}><input type="checkbox" checked={cumulative}
        onChange={(event) => setCumulative(event.target.checked)} /> Cumulative</label>
    </fieldset>
    {/* The slot keeps its height when the status moves into the plot, so the chart does not jump. */}
    <div className={styles.statusSlot}><p className={known.length ? styles.status : styles.visuallyHidden} role="status">
      {known.length ? <><strong>{exact(running)}</strong> {metrics[metric].toLowerCase()}.
        {' '}{known.length} of {points.length} recorded periods have {metric === 'tokens' ? 'measured token totals' : 'values for this measure'}.</>
        : 'No measured values for these filters.'}
    </p></div>
    <figure className={styles.figure} aria-labelledby={title}>
      <figcaption id={title}>{label} · {selected?.label}</figcaption>
      {known.length === 0 && <div className={styles.plotEmpty} aria-hidden="true">No measured values for these filters.</div>}
      {known.length > 0 && <div className={styles.plot}>
        {<>
          <div className={styles.axis} aria-hidden="true">{[1, 0.5, 0].map((step) => <span key={step}>{axisLabel(max * step)}</span>)}</div>
          <svg aria-hidden="true" viewBox="0 0 1000 120" preserveAspectRatio="none">
            {line.map((step) => <line key={step} x1="0" x2="1000" y1={119 * step} y2={119 * step} vectorEffect="non-scaling-stroke" />)}
            {known.map(({ day, display }, index) => display !== null && display > 0 && <rect key={day}
              x={(index + 0.13) * 1000 / known.length} width={740 / known.length}
              y={119 * (1 - display / max)} height={119 * display / max} rx="2" />)}
          </svg>
        </>}
      </div>}
      {known.length > 0 && <div className={styles.chartDates}><time dateTime={known[0].day}>{known[0].day}</time>
        {known.length > 1 && <time dateTime={known[known.length - 1].day}>{known[known.length - 1].day}</time>}
      </div>}
    </figure>
    {points.length > 0 && <details className={styles.disclosure}>
      <summary>Exact values and coverage</summary>
      <table className={styles.table}>
        <caption>{label} by period starting in UTC. The chart plots periods with a measured value. Weeks start on Monday.</caption>
        <thead><tr><th scope="col">Starts</th><th scope="col">Value</th><th scope="col">Measured</th></tr></thead>
        <tbody>{points.map((point) => <tr key={point.day}><th scope="row">{point.day}</th>
          <td>{point.display === null ? 'Unavailable' : exact(point.display)}</td>
          <td>{number.format(point.measured)} of {number.format(point.count)}</td></tr>)}</tbody>
      </table>
    </details>}
  </div>;
}
