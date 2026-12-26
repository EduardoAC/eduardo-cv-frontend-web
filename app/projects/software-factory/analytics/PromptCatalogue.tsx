'use client';

import { useState } from 'react';
import Link from 'next/link';
import { asRow, finite, publicSlug, rows as datasetRows, text, useAnalyticsDataset } from '@/lib/factory/analytics-datasets';
import layout from './Analytics.module.scss';
import styles from '../SoftwareFactoryPage.module.scss';

export type CatalogueRow = {
  id: string; label: string; cutoff: string; href: string | null; json: string;
  model: string | null; outcome: string | null;
  category?: string; workflow?: string; tokens?: number | null; cost?: number | null;
};

export default function PromptCatalogue({ rows: referenceRows }: { rows: CatalogueRow[] }) {
  const dataset = useAnalyticsDataset('analytics/published-prompts.json');
  const rows = dataset.status === 'ready' ? datasetRows(dataset.payload.prompts).flatMap((row): CatalogueRow[] => {
    const id = publicSlug(row.slug);
    if (!id) return [];
    const href = '/projects/software-factory/executions/' + id;
    return [{ id, href, label: text(row.title, id), cutoff: text(row.approvedDate, ''),
      json: href + '/telemetry.json', model: text(row.modelId, '') || null, outcome: text(row.outcome, '') || null,
      workflow: text(row.workflow), category: text(row.category), tokens: finite(asRow(row.usage).totalTokens),
      cost: finite(row.estimatedCost) }];
  }) : referenceRows;
  const [query, setQuery] = useState('');
  const [model, setModel] = useState('');
  const [outcome, setOutcome] = useState('');
  const [from, setFrom] = useState('');
  const [through, setThrough] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(20);
  const models = Array.from(new Set(rows.flatMap(row => row.model ? [row.model] : []))).sort();
  const outcomes = Array.from(new Set(rows.flatMap(row => row.outcome ? [row.outcome] : []))).sort();
  const active = Boolean(query || model || outcome || from || through);
  const visible = rows.filter(row => [row.label, row.category, row.workflow].filter(Boolean).join(' ').toLocaleLowerCase('en-GB').includes(query.trim().toLocaleLowerCase('en-GB'))
    && (!model || model === row.model) && (!outcome || outcome === row.outcome)
    && (!from || row.cutoff.slice(0, 10) >= from) && (!through || row.cutoff.slice(0, 10) <= through));
  return <>
    <fieldset className={`${styles.filters} ${layout.catalogueFilters}`}>
      <legend>Filter published prompts</legend>
      <label>Execution<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      {models.length > 0 && <label>Configured model<select value={model} onChange={(event) => setModel(event.target.value)}>
        <option value="">All models</option>
        {models.map(value => <option key={value}>{value}</option>)}
      </select></label>}
      {outcomes.length > 0 && <label>Outcome<select value={outcome} onChange={(event) => setOutcome(event.target.value)}>
        <option value="">All outcomes</option>
        {outcomes.map(value => <option key={value}>{value}</option>)}
      </select></label>}
      <label>Cutoff from (UTC)<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label>Cutoff through (UTC)<input type="date" value={through} onChange={(event) => setThrough(event.target.value)} /></label>
    </fieldset>
    {active && <p role="status" className={layout.catalogueStatus}>{visible.length
      ? <>{visible.length} {visible.length === 1 ? 'prompt matches' : 'prompts match'} the filters.</>
      : 'No published prompts match the filters.'}</p>}
    {visible.length > 0 && <ul className={layout.promptList}>{visible.slice(0, visibleLimit).map(row => <li key={row.id}>
      <div>
        {row.href ? <Link href={row.href}>{row.label}</Link> : row.label}
        <small>{row.href ? 'Published cutoff' : 'Root window through'} <time dateTime={row.cutoff}>
          {row.cutoff.replace('T', ' ').replace('Z', ' UTC')}
        </time></small>
        {row.category && <small>{row.category === 'Unavailable' ? 'Category unavailable' : row.category}
          {' · '}{row.workflow === 'Unavailable' ? 'Workflow unavailable' : row.workflow}
          {' · '}{row.tokens === null || row.tokens === undefined ? 'Tokens unavailable' : row.tokens.toLocaleString('en-GB') + ' tokens'}
          {' · '}{row.cost === null || row.cost === undefined ? 'Cost unavailable' : row.cost.toLocaleString('en-GB') + ' estimated cost'}</small>}
      </div>
      <a href={row.json} download aria-label={'Download JSON for ' + row.label}>JSON</a>
    </li>)}</ul>}
    {visible.length > visibleLimit && <button type="button" className={styles.showMore} onClick={() => setVisibleLimit(limit => limit + 20)}>Show more published prompts</button>}
  </>;
}
