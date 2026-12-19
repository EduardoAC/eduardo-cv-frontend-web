'use client';

import { useMemo, useState } from 'react';
import { formatDuration } from '@/lib/factory/format';
import type { BreakdownNode } from '@/scripts/factory/execution-breakdown.mjs';
import styles from './ExecutionBreakdown.module.scss';

type Row = BreakdownNode & { label: string; link: string | null };
const batch = 20;
const number = new Intl.NumberFormat('en-GB');
const percent = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 2 });
const lifecycle: Record<string, string> = {
  completed: 'Completed', failed: 'Failed', cancelled: 'Cancelled', interrupted: 'Interrupted', open: 'Open',
};

function readTokens(value: number | null, denominator: number | null) {
  if (value === null) return 'Unavailable';
  return denominator ? percent.format(value / denominator) : number.format(value);
}

const methodLabels: Record<string, string> = {
  native_measured: 'Native request counters',
  scoped_allocation: 'Allocated from measured requests',
  shared_unattributed: 'Measured requests without a unique attribution',
};
const coverageLabels: Record<string, string> = {
  complete: 'Complete direct request coverage', empty: 'Verified zero direct requests',
  partial: 'Partial direct request coverage', unavailable: 'Direct request coverage unavailable',
};

function BreakdownBranch({ row, branches, denominator, retries, legacy, depth = 0 }: {
  row: Row; branches: Map<string | null, Row[]>; denominator: number | null; retries: Map<string, string>; legacy: boolean; depth?: number;
}) {
  const children = branches.get(row.id) ?? [];
  const [expanded, setExpanded] = useState(depth === 0);
  const [limit, setLimit] = useState(batch);
  const name = <span className={styles.label}>{row.label}</span>;
  const stream = legacy && (row.kind === 'prompt' || row.kind === 'agent');
  const counters = <span className={styles.counters}>
    <span><small>Inclusive</small>{readTokens(row.inclusive, denominator)}</span>
    <span><small>{stream ? 'Stream subtotal' : legacy ? 'Allocation' : 'Exclusive'}</small>{readTokens(row.exclusive, denominator)}</span>
  </span>;
  const metadata = (row.status || row.duration !== null || row.retryOf || row.link || row.coverage) && <div className={styles.metadata}>
    {row.coverage && <span>{coverageLabels[row.coverage]}</span>}
    {row.methods?.map(method => <span key={method}>{methodLabels[method]}</span>)}
    {row.status && <span>{lifecycle[row.status]}</span>}
    {row.duration !== null && <span>{formatDuration(row.duration)}</span>}
    {row.retryOf && <span>Retry of {retries.get(row.retryOf)}</span>}
    {row.link && <a href={row.link}>{row.label} profile</a>}
  </div>;
  const nested = depth >= 1 && depth <= 3 ? styles.nested : undefined;

  if (!children.length) return <li className={nested}>
    <div className={styles.row}>{name}{counters}</div>
    {metadata}
  </li>;
  return <li className={nested}><details open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}>
    <summary className={styles.row}>{name}{counters}</summary>
    {metadata}
    {expanded && <ul className={styles.list}>
      {children.slice(0, limit).map(child => <BreakdownBranch key={child.id} row={child} branches={branches}
        denominator={denominator} retries={retries} legacy={legacy} depth={depth + 1} />)}
      {children.length > limit && <li className={styles.more}><button type="button"
        onClick={() => setLimit(limit + batch)}>Show more activity for {row.label}</button></li>}
    </ul>}
  </details></li>;
}

export default function ExecutionBreakdown({ rows, legacy = false, rootScope = null }: { rows: Row[]; legacy?: boolean; rootScope?: number | null }) {
  const [shares, setShares] = useState(false);
  const roots = rows[0]?.inclusive ?? null;
  const { branches, labels } = useMemo(() => {
    const branches = new Map<string | null, Row[]>();
    const labels = new Map<string, string>();
    for (const row of rows) {
      labels.set(row.id, row.label);
      const group = branches.get(row.parent) ?? [];
      group.push(row);
      branches.set(row.parent, group);
    }
    return { branches, labels };
  }, [rows]);
  if (!rows.length) return <p>Execution-level attribution is unavailable for this observation.</p>;
  return <>
    <noscript>
      <style>{'[data-interactive-breakdown] { display: none; }'}</style>
      <p>{rootScope === null ? 'Published owner subtotal unavailable.' : <>Published owner subtotal {readTokens(rootScope, null)} tokens.</>}
        {' '}<a href="#participants">Read the published stream and request tables</a>.</p>
    </noscript>
    <div className={styles.panel} data-interactive-breakdown>
    {roots !== null && roots > 0 && <button type="button" aria-pressed={shares} onClick={() => setShares(!shares)}>
      Show share of root
    </button>}
    <ul className={styles.list}>
      <BreakdownBranch row={rows[0]} branches={branches} retries={labels} legacy={legacy} denominator={shares ? roots : null} />
    </ul>
    </div>
  </>;
}
