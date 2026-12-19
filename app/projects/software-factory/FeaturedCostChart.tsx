'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { ArchiveDay } from '@/lib/factory/archive';
import { buckets, periodStart, summarize, type CostRow, type Period } from '@/lib/factory/cost-history';
import styles from './Overview.module.scss';

export type ChartRow = CostRow & { provenance?: string };
type Scope = 'archive' | 'history' | 'featured';
type TokenMetric = 'average' | 'total';

const periods = [['execution', 'Execution'], ['day', 'Day'], ['week', 'Week'], ['month', 'Month']] as const;
const metrics = [['average', 'Average tokens'], ['total', 'Total tokens']] as const;
const scopes = {
  archive: { option: 'Primary archive', label: 'Recorded primary executions' },
  history: { option: 'Published records', label: 'Published root prompt history' },
  featured: { option: 'Original Evolution', label: 'Original Evolution root prompts' },
} as const;
const exact = (value: number | null) => value === null ? 'Unavailable' : new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 }).format(value);
const compact = (value: number) => new Intl.NumberFormat('en-GB', {
  notation: 'compact', maximumFractionDigits: 2,
}).format(value).toUpperCase();
const formatDate = (date: string, monthOnly = false) => new Intl.DateTimeFormat('en-GB', {
  ...(monthOnly ? {} : { day: 'numeric' as const }), month: 'short', year: '2-digit', timeZone: 'UTC',
}).format(new Date(date + 'T00:00:00Z'));

function archiveMeasurement(days: ArchiveDay[], metric: TokenMetric) {
  const { count, measured, tokens } = days.reduce((total, day) => ({
    count: total.count + day.count,
    measured: total.measured + day.measured,
    tokens: total.tokens + day.tokens,
  }), { count: 0, measured: 0, tokens: 0 });
  return {
    eligible: count,
    measured,
    tokens: measured ? tokens : null,
    value: measured ? (metric === 'average' ? tokens / measured : tokens) : null,
  };
}

function archiveBuckets(days: ArchiveDay[], period: Period, metric: TokenMetric) {
  const groups = new Map<string, ArchiveDay[]>();
  for (const day of days) {
    const start = periodStart(day.day, period);
    const group = groups.get(start) ?? [];
    group.push(day);
    groups.set(start, group);
  }

  return Array.from(groups).sort(([left], [right]) => left.localeCompare(right)).map(([date, group]) => ({
    key: date, date, label: date, ...archiveMeasurement(group, metric),
  }));
}

export default function FeaturedCostChart({ archiveDays, archiveThrough, history, featured, id = 'featured-chart' }: {
  archiveDays: ArchiveDay[];
  archiveThrough: string;
  history: ChartRow[];
  featured: ChartRow[];
  id?: string;
}) {
  const [period, setPeriod] = useState<Period>('week');
  const [metric, setMetric] = useState<TokenMetric>('average');
  const [scope, setScope] = useState<Scope>('archive');
  const chartViewport = useRef<HTMLDivElement>(null);
  const [plotWidth, setPlotWidth] = useState(0);
  const rows = scope === 'history' ? history : featured;
  const individual = period === 'execution';
  const activeMetric = individual ? 'total' : metric;
  const periodsWithRecords = scope === 'archive' ? archiveBuckets(archiveDays, period, activeMetric) : buckets(rows, period, activeMetric);
  const data = scope === 'archive' ? periodsWithRecords.filter(({ value }) => value !== null) : periodsWithRecords;
  const summary = scope === 'archive' ? archiveMeasurement(archiveDays, activeMetric) : summarize(rows, activeMetric);
  const hasData = data.length > 0;
  const coverage = scope === 'archive' ? `${data.length} of ${periodsWithRecords.length} recorded periods have measured token totals.`
    : `${data.length} observed ${individual ? 'execution' : period + ' period'}${data.length === 1 ? '' : 's'}.`;

  // Follow the panel, not the number of selected periods. Expand the SVG only
  // when labels need additional horizontal space.
  useEffect(() => {
    const element = chartViewport.current;
    if (!element) return;

    const measure = () => {
      const width = Math.floor(element.clientWidth);
      if (width > 0) setPlotWidth((previous) => previous === width ? previous : width);
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      return () => observer.disconnect();
    }

    const frame = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
    };
  }, [hasData]);
  const cutoff = scope === 'archive' ? archiveThrough : rows.reduce((latest, row) => {
    const at = row.at ?? row.date;
    return at > latest ? at : latest;
  }, '');
  const lastBucket = cutoff && !individual ? periodStart(cutoff.slice(0, 10), period) : null;
  const scopeLabel = scopes[scope].label;
  const heading = individual ? 'Tokens per execution' : metric === 'total' ? 'Total tokens' : 'Average tokens per execution';
  const largest = Math.max(1, ...data.map(({ value }) => value ?? 0));
  const unit = 10 ** Math.floor(Math.log10(largest / 4));
  const step = Math.max(1, Math.ceil(largest / (4 * unit)) * unit);
  const baseline = 190;
  const plotHeight = 150;
  // Keep the plot full width with one or two buckets, even on narrow phones.
  // Only overflow when there is insufficient space for readable labels.
  const minimumChartWidth = Math.max(156, 60 + data.length * (individual ? 64 : 90));
  const chartWidth = Math.max(plotWidth || 240, minimumChartWidth);
  const scrollable = plotWidth > 0 && minimumChartWidth > plotWidth;
  const axisLabel = (individual ? 'Execution number' : period === 'week' ? 'Week beginning (Mon)' : period === 'month' ? 'Month' : 'Day') + ' · UTC';
  const right = chartWidth - 12;
  const gap = (right - 48) / Math.max(1, data.length);
  const barWidth = Math.min(72, gap * 0.62);
  const chartLabel = `${heading}, ${scopeLabel}, UTC. ` + data.map((row, index) =>
    `${individual ? `Execution ${index + 1}, ${row.label}` : formatDate(row.date, period === 'month')}: ${exact(row.value)} tokens (${row.measured}/${row.eligible} measured)`).join('; ');

  return <article className={styles.panel} aria-labelledby={id}>
    <div className={styles.panelTop}>
      <div>
        <h3 id={id}>{heading}</h3>
        <p>{scopeLabel} · {summary.measured}/{summary.eligible} measured · UTC</p>
      </div>
    </div>
    <fieldset className={styles.chartControls}>
      <legend className={styles.visuallyHidden}>Token chart filters</legend>
      <label className={styles.chartFilter}>
        <span>Scope</span>
        <select value={scope} onChange={(event) => {
          const nextScope = event.target.value as Scope;
          if (nextScope === 'archive' && individual) setPeriod('week');
          setScope(nextScope);
        }}>
          {Object.entries(scopes).map(([key, { option }]) => <option key={key} value={key}>{option}</option>)}
        </select>
      </label>
      <label className={styles.chartFilter}>
        <span>Group by</span>
        <select value={period} onChange={(event) => setPeriod(event.target.value as Period)}>
          {periods.filter(([key]) => scope !== 'archive' || key !== 'execution')
            .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className={styles.chartFilter}>
        <span>Metric</span>
        <select value={activeMetric} disabled={individual} aria-describedby={individual ? `${id}-metric-help` : undefined} onChange={(event) => setMetric(event.target.value as TokenMetric)}>
          {metrics.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
    </fieldset>
    {individual && <p id={`${id}-metric-help`} className={styles.visuallyHidden}>Individual executions always show total tokens.</p>}
    <p role="status" className={styles.visuallyHidden}>{heading}. {scopeLabel}. {coverage} {summary.measured} of {summary.eligible} primary executions measured. Total: {exact(summary.tokens)} tokens.</p>
    {hasData ? <figure className={styles.chartFigure}>
      {scrollable && <p id={`${id}-scroll-help`} className={styles.scrollHint}>Scroll the chart horizontally to see all observations. Keyboard: focus the chart and use the arrow keys.</p>}
      <div ref={chartViewport} className={styles.chartViewport} tabIndex={scrollable ? 0 : undefined} role={scrollable ? 'region' : undefined} aria-label={scrollable ? 'Scrollable token chart' : undefined} aria-describedby={scrollable ? `${id}-scroll-help` : undefined}>
      <svg className={styles.chart} style={{ width: chartWidth }} viewBox={`0 0 ${chartWidth} 218`} role="img" aria-label={chartLabel}>
        {Array.from({ length: 5 }, (_, index) => {
          const y = baseline - index * plotHeight / 4;
          return <g key={index}>
            <line x1="48" x2={right} y1={y} y2={y} />
            <text x="42" y={y + 4} textAnchor="end">{compact(step * index)}</text>
          </g>;
        })}
        {data.map(({ key, label, date, value, measured, eligible }, index) => {
          const x = 48 + gap * (index + 0.5);
          const height = value === null ? 0 : value / (step * 4) * plotHeight;
          return <g key={key}>
            <title>{`${label}: ${exact(value)} tokens · ${measured}/${eligible} measured`}</title>
            {value !== null && <rect x={x - barWidth / 2} y={baseline - height} width={barWidth} height={height} rx="3"
              className={measured < eligible || date === lastBucket ? styles.partialBar : undefined} />}
            <text className={styles.chartValue} x={x} y={baseline - height - 7} textAnchor="middle">{value === null ? 'N/A' : compact(value)}</text>
            <text x={x} y="207" textAnchor="middle">{individual ? `#${index + 1}` : formatDate(date, period === 'month')}{date === lastBucket ? '*' : ''}{measured < eligible ? '†' : ''}</text>
          </g>;
        })}
      </svg>
      </div>
      <figcaption className={styles.chartAxis}>{axisLabel}</figcaption>
    </figure> : <p>No published observations are available for this scope.</p>}
    <dl className={styles.chartTotals}>
      <div><dt>Average per measured root</dt><dd>{summary.tokens === null || summary.measured === 0 ? 'Unavailable' : compact(summary.tokens / summary.measured)}</dd></div>
      <div><dt>Total measured root tokens</dt><dd>{summary.tokens === null ? 'Unavailable' : compact(summary.tokens)}</dd></div>
    </dl>
    <p className={styles.chartNote}>{coverage}
      {cutoff && <> {scope === 'archive' ? 'Archive coverage date' : 'Latest observation cutoff'}: <time dateTime={cutoff}>{scope === 'archive' ? cutoff + ' UTC' : cutoff.replace('T', ' ').replace('Z', ' UTC')}</time>.</>}
      {lastBucket && (scope === 'archive' ? ' * The latest archive period may be partial.' : ' * Latest period is shown through the observation cutoff only.')}
      {summary.measured < summary.eligible && ' † Some roots in these periods are unmeasured and excluded from totals and averages.'}
      {' '}Periods without records are not assumed to have zero consumption. Root-only measurements exclude separately reported delegates and do not establish whole-task cost or efficiency.
      {data.length === 1 && ' One observation does not establish a trend.'}</p>
    <details className={styles.exactValues}>
      <summary>Exact values and accounting boundaries</summary>
      <div tabIndex={0} role="region" aria-label="Exact token values, horizontally scrollable if needed">
        <table>
          <caption>{scopeLabel} · UTC</caption>
          <thead>{individual
            ? <tr><th scope="col">Execution</th><th scope="col">Provenance</th><th scope="col">Cutoff (UTC)</th><th scope="col">Tokens</th></tr>
            : <tr><th scope="col">Period start</th><th scope="col">Measured</th><th scope="col">Total</th><th scope="col">Average</th></tr>}</thead>
          <tbody>{periodsWithRecords.map((point, index) => {
            const row = individual ? rows.find(({ id: rowId }) => rowId === point.key) : undefined;
            return individual ? <tr key={point.key}>
              <th scope="row">#{index + 1} {row?.href ? <Link href={row.href}>{point.label}</Link> : point.label}</th>
              <td>{row?.provenance ?? 'Published record'}</td>
              <td><time dateTime={row?.at ?? point.date}>{(row?.at ?? point.date).replace('T', ' ').replace('Z', '')}</time></td>
              <td>{exact(point.tokens)}</td>
            </tr> : <tr key={point.key}>
              <th scope="row"><time dateTime={point.date}>{point.date}</time>{point.date === lastBucket && ' (through cutoff)'}</th>
              <td>{point.measured}/{point.eligible}</td><td>{exact(point.tokens)}</td>
              <td>{exact(point.tokens === null || point.measured === 0 ? null : point.tokens / point.measured)}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      {scope === 'archive'
        ? <p>This view uses the published reference archive, the same daily aggregates as the archive trend under <Link href="/projects/software-factory/analytics#archive-trends">Historical consumption</Link>. The average divides observed tokens by executions with reconciled request counters. The archive is published as daily aggregates.</p>
        : <p>Published prompt records include reviewed root records and original prompt summaries deduplicated by cutoff. Original Evolution shows the four roots from that delivery. These scopes overlap. A reconciled root does not imply complete participant coverage.</p>}
    </details>
  </article>;
}
