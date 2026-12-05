import Link from 'next/link';
import { notFound } from 'next/navigation';
import { analyticsPath, caseStudyPath, entityPath, executionPath, executions, formatAmount,
  observations, verifiedExecutionTitle } from '@/lib/factory/evolution';
import { FactoryHeader, factoryMetadata } from '../../FactorySections';
import styles from '../../SoftwareFactoryPage.module.scss';

type Stream = typeof executions[number]['streams'][number];
function StreamTree({ streams, parent = null }: { streams: Stream[]; parent?: string | null }) {
  const children = streams.filter((stream) => stream.parent === parent);
  if (!children.length) return null;
  return <ul>{children.map((stream) => <li key={stream.id}>
    {parent ? 'Observed delegate' : 'Owner prompt'} · {formatAmount(stream.exclusive?.total_tokens ?? null)} exclusive tokens
    {stream.tools.some((tool) => tool.slug === 'shell') && <> · <Link href={entityPath('tools', 'shell')}>Shell invocations</Link></>}
    <StreamTree streams={streams} parent={stream.id} />
  </li>)}</ul>;
}

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return [...executions, ...observations].map(({ id }) => ({ slug: id }));
}

async function getExecution({ params }: Props) {
  const { slug } = await params;
  const execution = executions.find((record) => record.id === slug);
  const window = observations.find((record) => record.id === slug);
  if (!execution && !window) notFound();
  return { execution, window, slug, title: window?.label ?? verifiedExecutionTitle };
}
export async function generateMetadata(props: Props) {
  const { title, slug } = await getExecution(props);
  return factoryMetadata(title, 'Inspect the accounting boundary, measured consumption and coverage for this observation.', executionPath(slug));
}

export default async function ExecutionPage(props: Props) {
  const { execution, window, title } = await getExecution(props);
  const root = execution?.streams[0];
  const usage = root?.exclusive;
  const fields = [
    ['Input', usage?.input_tokens ?? window?.input],
    ['Cached input', usage?.cached_input_tokens ?? window?.cached],
    ['Output', usage?.output_tokens ?? window?.output],
    ['Reasoning output', usage?.reasoning_output_tokens ?? window?.reasoning],
    ['Total tokens', usage?.total_tokens ?? window?.total],
  ] as const;
  return <main className={styles.page}>
    <FactoryHeader section="analytics" title={title} description={window?.boundary
      ?? 'An ordinary prompt in the regular checkout, automatically saved and reconciled against the native response counters.'} />
    <section className={styles.section} aria-labelledby="boundary">
      <h2 id="boundary">Scope and coverage</h2>
      {execution && <p><time dateTime={execution.finished}>{execution.finished.slice(0, 10)}</time>
        {' · '}{execution.outcome} · {execution.charges.length} observed model requests.
        {root?.model && <> Configured model {root.model}{root.effort ? ' · ' + root.effort + ' effort' : ''}.</>}
        {' '}Native cutoff <time dateTime={execution.cutoff}>{execution.cutoff}</time>.</p>}
      {window && <p>{window.date} · {window.role} · {window.model}. {window.qualityEvidence}</p>}
      <p>{execution ? 'The values below cover the root stream. API-equivalent and billed costs remain unavailable.'
        : 'This published historical window retains its original scope. It is outside the per-execution average.'}</p>
      <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable token composition">
        <table><caption>Token composition</caption>
          <thead><tr><th scope="col">Measure</th><th scope="col">Observed tokens</th></tr></thead>
          <tbody>{fields.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{formatAmount(value ?? null)}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
    {execution && <section className={styles.section} aria-labelledby="participants">
      <h2 id="participants">Execution streams</h2>
      <StreamTree streams={execution.streams} />
      <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable request charges">
        <table>
          <caption>Unique observed model requests</caption>
          <thead><tr><th scope="col">Request</th><th scope="col">Stream</th><th scope="col">Input</th>
            <th scope="col">Output</th><th scope="col">Total tokens</th></tr></thead>
          <tbody>{execution.charges.map((charge, index) => <tr key={charge.id}>
            <th scope="row">{index + 1}</th><td>{charge.owner === execution.id ? 'Owner prompt' : 'Delegate'}</td>
            <td>{formatAmount(charge.usage?.input_tokens ?? null)}</td><td>{formatAmount(charge.usage?.output_tokens ?? null)}</td>
            <td>{formatAmount(charge.usage?.total_tokens ?? null)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <p><Link href={caseStudyPath}>See how this execution established the feature’s measurement baseline</Link></p>
    </section>}
    <p><Link href={analyticsPath}>Return to factory analytics</Link></p>
  </main>;
}
