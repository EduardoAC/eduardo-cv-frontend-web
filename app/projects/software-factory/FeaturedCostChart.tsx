'use client';

import { useState } from 'react';
import { buckets, type Period } from '@/lib/factory/cost-history';
import { compactTokens, featuredDate, featuredDelivery, featuredPrompts } from '@/lib/factory/featured-delivery';
import { formatAmount } from '@/lib/factory/evolution';
import styles from './Overview.module.scss';

const formatDate = (date: string) => new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
}).format(new Date(date + 'T00:00:00Z'));

const periods = [['execution', 'Execution'], ['day', 'Day'], ['week', 'Week'], ['month', 'Month']] as const;

export default function FeaturedCostChart({ id = 'featured-chart' }: { id?: string }) {
  const [period, setPeriod] = useState<Period>('execution');
  const individual = period === 'execution';
  const data = buckets(featuredPrompts, period, individual ? 'total' : 'average');
  const singleBucket = !individual && data.length === 1 ? data[0] : undefined;
  const largest = Math.max(1, ...data.map(({ value }) => value ?? 0));
  const unit = 10 ** Math.floor(Math.log10(largest / 4));
  const step = Math.ceil(largest / (4 * unit)) * unit;
  const baseline = 220;
  const plotHeight = 176;
  const gap = 520 / Math.max(1, data.length);
  const barWidth = Math.min(90, gap * 0.62);

  const chartLabel = data.map((row) =>
    `${row.label}: ${formatAmount(row.value)} tokens (${row.measured}/${row.eligible} measured)`).join('; ');

  return <article className={styles.panel} aria-labelledby={id}>
    <div className={styles.panelTop}>
      <div>
        <h3 id={id}>{individual ? 'Measured root tokens' : 'Average tokens per execution'}</h3>
        <p>{featuredPrompts.length}/{featuredDelivery.roots} reconciled prompts · Original Evolution feature</p>
      </div>
      <div className={styles.periods} role="group" aria-label="Aggregate execution measurements">
        {periods.map(([key, label]) => <button key={key} type="button"
          aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}
      </div>
    </div>
    {singleBucket ? <div className={styles.singleBucket}>
      <dl>
        <div><dt>Average per measured prompt</dt><dd>{singleBucket.value === null ? 'Unavailable' : compactTokens(singleBucket.value)}</dd></div>
        <div><dt>Total tokens</dt><dd>{singleBucket.tokens === null ? 'Unavailable' : compactTokens(singleBucket.tokens)}</dd></div>
      </dl>
      <p>{formatDate(singleBucket.date)} · {singleBucket.measured}/{singleBucket.eligible} measured · UTC</p>
    </div> : <svg className={styles.chart} viewBox="0 0 580 265" role="img" aria-label={chartLabel}>
      {Array.from({ length: 5 }, (_, index) => {
        const y = baseline - index * plotHeight / 4;
        return <g key={index}>
          <line x1="49" x2="569" y1={y} y2={y} />
          <text x="41" y={y + 4} textAnchor="end">{compactTokens(step * index)}</text>
        </g>;
      })}
      {data.map(({ key, label, date, value }, index) => {
        const x = 49 + gap * (index + 0.5);
        const height = value === null ? 0 : value / (step * 4) * plotHeight;
        return <g key={key}>
          {value !== null && <rect x={x - barWidth / 2} y={baseline - height} width={barWidth} height={height}
            rx="4" className={key === 'delivery' ? styles.deliveryBar : undefined} />}
          <text className={styles.chartValue} x={x} y={baseline - height - 9} textAnchor="middle">
            {value === null ? 'Unavailable' : compactTokens(value)}
          </text>
          <text x={x} y="241" textAnchor="middle">{individual ? label : formatDate(date)}</text>
        </g>;
      })}
      <text x="309" y="260" textAnchor="middle">{individual ? featuredDate + ' · UTC' : 'Average per measured prompt · UTC'}</text>
    </svg>}
    <p role="status" className={styles.chartNote}>{individual
      ? 'Preflight prompts and delivery have different scopes. The chart describes consumption across those scopes.'
      : `${data.length} observed ${period} ${data.length === 1 ? 'bucket' : 'buckets'} · ${formatAmount(featuredDelivery.rootTokens)} total tokens. The average combines different task scopes.${singleBucket ? ' One observed period does not establish a trend.' : ''}`}</p>
    <details className={styles.exactValues}>
      <summary>Exact values and accounting boundaries</summary>
      <div tabIndex={0} role="region" aria-label="Scrollable chart values">
        <table>
          <caption>Original Evolution feature · UTC</caption>
          <thead>{individual
            ? <tr><th scope="col">Execution</th><th scope="col">Provenance</th><th scope="col">Cutoff (UTC)</th><th scope="col">Tokens</th></tr>
            : <tr><th scope="col">Period start</th><th scope="col">Measured</th><th scope="col">Total</th><th scope="col">Average</th></tr>}</thead>
          <tbody>{individual
            ? featuredPrompts.map((row) => <tr key={row.id}><th scope="row">{row.title}</th>
              <td>{row.provenance === 'canonical' ? 'Canonical' : 'Recovered native'}</td>
              <td><time dateTime={row.cutoff}>{row.cutoff.replace('T', ' ').replace('Z', '')}</time></td>
              <td>{formatAmount(row.tokens)}</td></tr>)
            : data.map((row) => <tr key={row.key}><th scope="row"><time dateTime={row.date}>{formatDate(row.date)}</time></th><td>{row.measured}/{row.eligible}</td>
              <td>{formatAmount(row.tokens)}</td><td>{formatAmount(row.value)}</td></tr>)}</tbody>
        </table>
      </div>
    </details>
  </article>;
}
