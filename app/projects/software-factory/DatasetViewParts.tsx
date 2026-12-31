import type { ReactNode } from 'react';
import { amount, count } from './AnalyticsDatasetChart';
import { asRow, finite, publicSlug, strings, text, useAnalyticsDataset, type JsonRow } from '@/lib/factory/analytics-datasets';
import styles from './ArchiveAnalytics.module.scss';

export const factoryPath = '/projects/software-factory';
export type CapabilityKind = 'agents' | 'skills' | 'tools';
// A value under its own label needs no unit name when it is missing.
export const labelled = (value: unknown, unit: string) => finite(value) === null ? 'Unavailable' : amount(value, unit);
// Mid-sentence cost text: "Estimated cost unavailable" rather than a capitalised bare value.
export const estimatedCost = (value: unknown, currency: unknown) => finite(value) === null ? 'Estimated cost unavailable'
  : 'Estimated cost ' + amount(value, text(currency, ''));
export function RecordLink({ kind, slug, children }: { kind: CapabilityKind | 'executions' | 'improvements'; slug: unknown; children?: ReactNode }) {
  const safe = publicSlug(slug);
  if (!safe) return children ?? null;
  return <a href={factoryPath + '/' + kind + '/' + safe}>{children ?? safe}</a>;
}
export function Metrics({ pairs }: { pairs: [string, ReactNode][] }) {
  return <dl className={styles.summary}>
    {pairs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}
export function Dataset({ file, label, fallback, children }: {
  file: string; label?: string; fallback?: ReactNode; children: (payload: JsonRow, coverage: JsonRow, metadata: JsonRow) => ReactNode;
}) {
  const state = useAnalyticsDataset(file);
  if (state.status === 'ready') return children(state.payload, state.coverage, state.metadata);
  if (fallback !== undefined) return <>{fallback}
    {label && state.status === 'unavailable' && <p role="status">{label} data unavailable. Showing the reference archive.</p>}</>;
  if (!label) return null;
  return <p role="status">{state.status === 'loading' ? 'Loading ' + label.toLowerCase() + '…' : label + ' data unavailable.'}</p>;
}
export function Coverage({ value }: { value: unknown }) {
  const row = asRow(value);
  return <p className={styles.note}>{amount(row.measuredCount)} of {amount(row.eligibleCount)} eligible observations measured.
    {typeof row.provisionalCount === 'number' && row.provisionalCount > 0 && <> {count(row.provisionalCount, 'provisional observation')}.</>}</p>;
}
export function PromptRefs({ refs }: { refs: unknown }) {
  const slugs = strings(refs);
  if (!slugs.length) return <p>No published prompt details in this cohort.</p>;
  return <ul>{slugs.map(slug => <li key={slug}><RecordLink kind="executions" slug={slug} /></li>)}</ul>;
}
