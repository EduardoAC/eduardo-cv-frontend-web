'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { EntityKind } from '@/lib/factory/evolution';
import { formatDuration } from '@/lib/factory/format';
import type { CapabilityRow } from '@/scripts/factory/capability-history.mjs';
import layout from './CapabilityHistory.module.scss';
import styles from './SoftwareFactoryPage.module.scss';

type HistoryRow = CapabilityRow & { title: string; href: string };
const number = new Intl.NumberFormat('en-GB');

const methodLabels: Record<string, string> = {
  native_measured: 'Native request counters',
  scoped_allocation: 'Scoped allocation from measured requests',
  shared_unattributed: 'Shared requests without unique attribution',
};

function amount(value: number | null, unit = '') {
  return value === null ? 'Not measured' : number.format(value) + unit;
}

export default function CapabilityHistory({ kind, rows }: { kind: EntityKind; rows: HistoryRow[] }) {
  const [from, setFrom] = useState('');
  const [through, setThrough] = useState('');
  const visible = rows.filter(({ cutoff }) => (!from || cutoff.slice(0, 10) >= from)
    && (!through || cutoff.slice(0, 10) <= through));
  const measured = visible.filter(({ exclusive }) => exclusive !== null).length;
  const failures = visible.filter(({ status }) => status === 'failed').length;
  const knownOutcomes = visible.filter(({ status }) => status && status !== 'open').length;
  const hasTrace = visible.some(({ mode }) => mode === 'trace');
  const retries = visible.filter(({ retry }) => retry).length;

  return <>
    <noscript><style>{'[data-capability-filters] { display: none; }'}</style></noscript>
    <fieldset data-capability-filters className={`${styles.filters} ${layout.filters}`}>
      <legend>Filter capability history</legend>
      <label>Cutoff from (UTC)<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label>Cutoff through (UTC)<input type="date" value={through} onChange={(event) => setThrough(event.target.value)} /></label>
    </fieldset>
    <p role="status">{visible.length > 0
      ? <>{new Set(visible.map(({ execution }) => execution)).size} published executions. Usage measured or allocated on {measured} of {visible.length} activity rows.</>
      : 'No published execution evidence matches these cutoffs.'}</p>
    {visible.length > 0 && <>
      {hasTrace && <p>{knownOutcomes > 0 ? <>{failures} failures across {knownOutcomes} trace rows with a recorded outcome.</>
        : 'Outcomes unavailable for these trace rows.'} {retries} explicitly linked retries.</p>}
      <ul className={layout.history} role="list">{visible.map((row) => <li key={row.id}>
        <Link href={row.href}>{row.title}</Link>
        <p className={layout.cutoff}>Published cutoff <time dateTime={row.cutoff}>{row.cutoff.replace('T', ' ').replace('Z', ' UTC')}</time></p>
        <dl>
          {kind === 'agents' && <div><dt>Inclusive tokens</dt><dd>{amount(row.inclusive)}</dd></div>}
          <div><dt>{kind === 'tools' ? 'Associated model tokens' : 'Exclusive tokens'}</dt><dd>{amount(row.exclusive)}</dd></div>
          <div><dt>Attribution</dt><dd>{row.methods.length ? row.methods.map((method) => methodLabels[method]).join(', ')
            : row.exclusive === null ? 'Unavailable' : row.mode === 'legacy' ? 'Published scoped allocation' : 'Verified zero direct requests'}</dd></div>
          <div><dt>Direct request coverage</dt><dd>{row.coverage === 'empty' ? 'Verified empty'
            : row.coverage ?? 'Unavailable'}</dd></div>
          {kind === 'tools' && <div><dt>{row.mode === 'legacy' ? 'Summed invocation time' : 'Elapsed time'}</dt>
            <dd>{row.duration === null ? 'Unavailable' : formatDuration(row.duration)}</dd></div>}
          {row.legacyTool && <>
            <div><dt>Recorded invocations</dt><dd>{number.format(row.legacyTool.invocations)}</dd></div>
            <div><dt>Failures</dt><dd>{row.legacyTool.outcomes > 0
              ? number.format(row.legacyTool.failures) + ' of ' + number.format(row.legacyTool.outcomes) + ' known outcomes'
              : 'Outcomes unavailable'}</dd></div>
            <div><dt>Retries</dt><dd>Links unavailable</dd></div>
          </>}
          {row.status && <div><dt>Outcome</dt><dd>{row.status}</dd></div>}
          {row.retry && <div><dt>Attempt</dt><dd>Recorded retry</dd></div>}
        </dl>
      </li>)}</ul>
    </>}
  </>;
}
