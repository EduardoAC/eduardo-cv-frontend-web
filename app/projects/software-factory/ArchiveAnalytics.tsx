import Link from 'next/link';
import type { ReactNode } from 'react';
import { archive, archiveCapabilities, archiveDelegates, archiveRoot, archiveTotals, primaryArchiveDays, type ArchiveMeasures } from '@/lib/factory/archive';
import { analyticsPath, entities, entityId, entityPath } from '@/lib/factory/evolution';
import ArchiveTrend from './ArchiveTrend';
import { EditorialProse } from './FactoryEditorial';
import styles from './ArchiveAnalytics.module.scss';

// Shows short totals in seconds or minutes so a measured duration never rounds to 0 h.
const hours = (milliseconds: number) => milliseconds < 60_000
  ? (milliseconds / 1000).toLocaleString('en-GB', { maximumFractionDigits: 2 }) + ' s'
  : milliseconds < 3_600_000 ? (milliseconds / 60_000).toLocaleString('en-GB', { maximumFractionDigits: 1 }) + ' min'
    : (milliseconds / 3_600_000).toLocaleString('en-GB', { maximumFractionDigits: 2 }) + ' h';
const number = (value: number) => value.toLocaleString('en-GB');
const amount = (value: ArchiveMeasures) => value.measured ? number(value.tokens) : 'Unavailable';
const elapsed = (value: ArchiveMeasures) => value.timed ? hours(value.milliseconds) : 'Unavailable';

function Metrics({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className={styles.summary} data-archive-analytics>
    {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

export function ArchiveOverview() {
  const tools = archiveTotals(archive.tools);
  const skills = archiveTotals(archive.capabilities.filter(({ capability }) => capability.startsWith('skills/')));
  return <>
    <Metrics rows={[
      ['Recorded prompts', number(archive.prompts)], ['Workflows observed', number(archive.workflows)],
      ['Terminal executions', number(archiveRoot.count + archiveDelegates.count)],
      ['Observed primary tokens', amount(archiveRoot)], ['Summed primary elapsed time', elapsed(archiveRoot)],
      ['Recorded tool items', number(tools.count)], ['Verified skill invocations', number(skills.count)],
      ['Delegate executions', number(archiveDelegates.count)],
    ]} />
    <EditorialProse>
      <p>Execution evidence spans <time dateTime={archive.first}>{archive.first}</time> through <time dateTime={archive.through}>{archive.through}</time> (UTC).
        {' '}{number(archiveRoot.measured)} of {number(archiveRoot.count)} primary executions have reconciled request counters.
        {' '}{number(archive.itemDated)} older executions use a recorded message date.
        {' '}Archive-wide API-equivalent cost and actual subscription expenditure are unavailable.</p>
      <p><Link href={analyticsPath + '#archive-trends'}>Explore trends, model usage and coverage</Link>.</p>
    </EditorialProse>
  </>;
}

export function ArchiveConsumption() {
  const lanes = [{ id: 'root', label: 'Primary' }, { id: 'delegate', label: 'Delegate' }];
  return <ArchiveTrend series={[
    ...lanes.map(({ id, label }) => ({
      id, label: label + ' execution streams', days: id === 'root' ? primaryArchiveDays : archive.days.filter((row) => row.lane === id),
    })),
    ...lanes.flatMap(({ id, label }) => {
      const rows = archive.models.filter((row) => row.lane === id);
      return Array.from(new Set(rows.map(({ model }) => model))).sort().map((model) => ({
        id: id + ':' + model, label: label + ' · ' + model,
        days: rows.filter((row) => row.model === model),
      }));
    }),
  ]} />;
}

function MeasureTable({ caption, label, rows, activity = 'Executions' }: {
  caption: string; label: string; rows: { id: string; label: ReactNode; measures: ArchiveMeasures }[]; activity?: string;
}) {
  return <div className={styles.tableRegion} tabIndex={0} role="region" aria-label={caption}>
    <table className={styles.table + ' ' + styles.measureTable}>
      <caption>{caption}</caption>
      <thead><tr><th scope="col">{label}</th><th scope="col">{activity}</th><th scope="col">Observed tokens</th>
        <th scope="col">Summed time</th><th scope="col">Failed</th><th scope="col">Interrupted</th></tr></thead>
      <tbody>{rows.map(({ id, label, measures }) => <tr key={id}><th scope="row">{label}</th>
        <td>{number(measures.count)}</td><td>{amount(measures)}{measures.measured > 0 && measures.measured < measures.count
          && <> ({number(measures.measured)} measured)</>}</td><td>{elapsed(measures)}</td>
        <td>{measures.completed + measures.failed + measures.interrupted ? number(measures.failed) : 'Unavailable'}</td>
        <td>{measures.completed + measures.failed + measures.interrupted ? number(measures.interrupted) : 'Unavailable'}</td></tr>)}</tbody>
    </table>
  </div>;
}

export function ArchiveModels() {
  return <>
    <EditorialProse><p>Model identities come from per-request records. Requests without a recognised model identity
      are shown as unattributed. The primary and delegate streams have separate accounting boundaries. Select a model in the history filter to track its request counts and tokens.</p></EditorialProse>
    {(['root', 'delegate'] as const).map((lane) => {
      const rows = archive.models.filter((row) => row.lane === lane);
      const labels = Array.from(new Set(rows.map(({ model }) => model))).sort();
      return <div key={lane} className={styles.tableRegion}>
        <table className={styles.table}>
          <caption>{lane === 'root' ? 'Primary' : 'Delegate'} streams by observed model</caption>
          <thead><tr><th scope="col">Model</th><th scope="col">Requests</th><th scope="col">Tokens</th></tr></thead>
          <tbody>{labels.map((model) => {
            const measures = archiveTotals(rows.filter((row) => row.model === model));
            return <tr key={model}><th scope="row">{model}</th><td>{number(measures.count)}</td><td>{amount(measures)}</td></tr>;
          })}</tbody>
        </table>
      </div>;
    })}
  </>;
}

export function ArchiveWorkflows() {
  const measured = archive.workflowRows.filter((row) => row.measured > 0);
  return <>
    <EditorialProse><p>{number(measured.length)} of {number(archive.workflows)} workflows have reconciled usage in at least
      one primary execution. A workflow groups turns from one conversation. Published prompt receipts below expose individual measurements.</p></EditorialProse>
    <details className={styles.disclosure}>
      <summary>Compare measured workflows</summary>
      <MeasureTable caption="Primary usage by workflow, ordered by observed tokens" label="First recorded activity (UTC)"
        rows={measured.map((row, index) => ({ id: String(index), label: 'Workflow ' + (index + 1) + ' · ' + row.day, measures: row }))} />
    </details>
  </>;
}

const phases = ['Discovery', 'Implementation', 'Testing', 'Review', 'Corrective work', 'Telemetry development', 'Unattributed'];
export function ArchiveDevelopment() {
  return <>
    <EditorialProse>
      <p>The archive identifies {number(archive.factoryThreads)} threads associated with building or reviewing the Factory.
        Recorded roles, dedicated Factory branches and fully matched closeout request sets support phase assignments. Mixed work stays unattributed.</p>
      <p>Summed time can include overlapping attempts. API-equivalent prices require a verified rate and request identity.
        Subscription expenditure is unavailable. The original delivery evidence below retains its own measurement boundary.</p>
    </EditorialProse>
    {(['root', 'delegate'] as const).map((lane) => {
      const rows = archive.development.filter((row) => row.lane === lane);
      return <MeasureTable key={lane} caption={lane === 'root' ? 'Primary development streams' : 'Delegate development streams'}
        label="Phase" rows={phases.map((phase) => ({
          id: phase, label: phase, measures: archiveTotals(rows.filter((row) => row.phase === phase)),
        }))} />;
    })}
  </>;
}

export function ArchiveTools() {
  const labels = Array.from(new Set(archive.tools.map(({ tool }) => tool))).sort();
  return <MeasureTable caption="Recorded tool items by category" label="Tool category" activity="Items"
    rows={labels.map((label) => {
      const slug = label.toLowerCase();
      return { id: label, label: slug === 'shell' || slug === 'browser' ? <Link href={entityPath('tools', slug)}>{label}</Link> : label,
        measures: archiveTotals(archive.tools.filter((row) => row.tool === label)) };
    })} />;
}

export function ArchiveCapabilityLinks() {
  const named = archiveTotals(archive.capabilities.filter(({ capability }) => capability.startsWith('agents/'))).count;
  return <EditorialProse><p>{number(named)} delegate executions map to a registered agent.
    {' '}{number(archiveDelegates.count - named)} have no registered agent attribution.</p><ul>{(['agents', 'skills', 'tools'] as const).map((kind) => {
    const matching = entities.filter((entity) => entity.kind === kind && archiveCapabilities.has(entityId(entity))).length;
    return <li key={kind}><Link href={entityPath(kind)}>{matching} {kind} with archive evidence</Link></li>;
  })}</ul></EditorialProse>;
}

export function ArchiveCapability({ id }: { id: string }) {
  const days = archiveCapabilities.get(id);
  if (!days?.length) return <EditorialProse><p>The recovered archive has no attributable records for this capability.</p></EditorialProse>;
  const totals = archiveTotals(days);
  const agent = id.startsWith('agents/');
  const label = agent ? 'Agent executions' : id.startsWith('skills/') ? 'Verified skill invocations' : 'Recorded tool items';
  const outcomes = totals.completed + totals.failed + totals.interrupted;
  return <>
    <Metrics rows={[[label, number(totals.count)], ['Observed tokens', amount(totals)], ['Summed time', elapsed(totals)],
      ['Failed or interrupted', outcomes ? number(totals.failed + totals.interrupted) : 'Unavailable']]} />
    <EditorialProse><p>{number(totals.measured)} with reconciled tokens, {number(totals.timed)} with timing
      and {number(outcomes)} with a known outcome. API-equivalent cost is unavailable for this archive series.</p></EditorialProse>
    <ArchiveTrend series={[{ id, label, days }]} defaultMetric={agent ? 'tokens' : 'count'} />
  </>;
}
