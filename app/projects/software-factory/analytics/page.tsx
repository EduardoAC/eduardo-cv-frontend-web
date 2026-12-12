import Link from 'next/link';
import { analyticsPath, caseStudyPath, entities, entityHistory, entityId, executionJsonPath, executionPath, executionTitle, experiments, formatAmount, historicalWindows,
  history, historyCutoff, improvementPath } from '@/lib/factory/evolution';
import { promptExecutions, promptSummaries } from '@/lib/factory/prompt-records';
import CostHistory from '../CostHistory';
import DeliveryMeasurement from '../DeliveryMeasurement';
import FactoryMethodology from './FactoryMethodology';
import { FactoryHeader, factoryMetadata } from '../FactorySections';
import styles from '../SoftwareFactoryPage.module.scss';

export const metadata = factoryMetadata('Factory analytics',
  'Follow measured execution cost, historical observations and the coverage behind each result.', analyticsPath);

export default function AnalyticsPage() {
  const experimentOptions = experiments.flatMap((experiment) =>
    Array.from(new Set(experiment.windows.map(({ stream }) => stream))).map((stream) => {
      const windows = experiment.windows.filter((row) => row.stream === stream);
      return {
        id: experiment.id + '-' + stream,
        label: experiment.label + ' · ' + stream.replace(/-/g, ' '),
        unit: 'native response window',
        cutoff: windows.map(({ through }) => through).sort().pop(),
        rows: windows.map((row) => ({
          id: row.through,
          date: row.through.slice(0, 10),
          at: row.through,
          title: row.phase,
          href: '#' + experiment.id,
          measured: row.coverage === 'complete_core',
          tokens: row.total,
          seconds: (Date.parse(row.through) - Date.parse(row.after)) / 1000,
          estimate: null,
        })),
      };
    }));

  return <main className={styles.page}>
    <FactoryHeader section="analytics" title="Factory analytics" />
    <section className={styles.section} aria-labelledby="cost">
      <h2 id="cost">Cost per execution</h2>
      <p>Cost per execution shows the measured resources needed to complete an execution. Total consumption also depends on how much work the factory performs.</p>
      <CostHistory rows={history} cutoff={historyCutoff} filters options={[...entities.map((entity) => ({
        id: entityId(entity), label: entity.label, rows: entityHistory(entity),
        unit: entity.kind === 'agents' ? 'agent execution' : entity.kind === 'skills' ? 'skill invocation' : 'tool invocation',
      })), ...experimentOptions]} />
    </section>
    <section className={styles.section} aria-labelledby="prompt-telemetry">
      <h2 id="prompt-telemetry">Published prompt telemetry</h2>
      <p>Open a prompt to see its measured execution streams, activity and attribution coverage.</p>
      <ul>{promptExecutions.map((execution) => <li key={execution.id}>
        <Link href={executionPath(execution.id)}>{executionTitle(execution)}</Link>
        {' · '}<a href={executionJsonPath(execution.id)} download aria-label={'Download JSON for ' + executionTitle(execution)}>JSON</a>
      </li>)}{promptSummaries.map((prompt) => <li key={prompt.id}>
        {prompt.role} · <a href={executionJsonPath(prompt.id)} download aria-label={'Download JSON for ' + prompt.role}>JSON</a>
      </li>)}</ul>
    </section>
    {experiments.map((experiment) => <section key={experiment.id} className={styles.section} aria-labelledby={experiment.id}>
      <h2 id={experiment.id}>{experiment.label}</h2>
      <p>{experiment.result}</p>
      {experiment.verification && <>
        <p>{experiment.verification.scope}</p>
        <p>{experiment.verification.evidence}</p>
        <p>{new Set(experiment.windows.map(({ stream }) => stream)).size} native streams observed
          {experiment.verification.requiredStreams === null ? '. Registered count unavailable.' : ` of ${experiment.verification.requiredStreams} registered.`}
          {' '}{experiment.verification.accountEvidence === 'shared_allowance_only'
            ? 'A shared allowance was observed. Task-attributable account consumption is unavailable.'
            : 'Account evidence unavailable.'}</p>
      </>}
      <p>Planning turns matched {formatAmount(experiment.planningPromptsMatched ?? null)}. With native usage {formatAmount(experiment.planningPromptsWithUsage ?? null)}.
        {' '}{experiment.pendingTail && 'The final reporting tail is pending. '}Bills and API-equivalent costs are unavailable for these windows.</p>
      {experiment.windows.length > 0 && <>
        <p>Select an experiment stream in the history filter to view its daily, weekly or monthly observations. Stream totals are kept separate while inclusion remains unresolved.</p>
        <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable experiment observations">
          <table>
            <caption>Observed windows, ordered by token volume</caption>
            <thead><tr><th scope="col">Phase</th><th scope="col">Stream</th><th scope="col">Cutoff (UTC)</th>
              <th scope="col">Observed tokens</th><th scope="col">Elapsed seconds</th><th scope="col">Coverage</th></tr></thead>
            <tbody>{[...experiment.windows].sort((left, right) => (right.total ?? -1) - (left.total ?? -1)).map((row) => <tr key={row.stream + row.through}>
              <th scope="row">{row.phase}</th><td>{row.stream.replace(/-/g, ' ')}</td><td>{row.through}</td>
              <td>{formatAmount(row.total)}</td><td>{formatAmount((Date.parse(row.through) - Date.parse(row.after)) / 1000)}</td>
              <td>{row.coverage.replace(/_/g, ' ')}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </>}
    </section>)}
    <section className={styles.section} aria-labelledby="delivery-evidence">
      <h2 id="delivery-evidence">Software Factory evolution delivery</h2>
      <p>This evidence describes the original delivery and sits outside the per-execution series above.</p>
      <DeliveryMeasurement />
    </section>
    <section className={styles.section} aria-labelledby="history">
      <h2 id="history">Historical engineering observations</h2>
      <p>These published windows retain their original boundaries. Some overlap or exclude work from the same delivery, so each remains a separate observation.</p>
      <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable historical observations">
        <table>
          <caption>Observed usage by historical window</caption>
          <thead><tr><th scope="col">Date (UTC)</th><th scope="col">Observation</th><th scope="col">Observed tokens</th></tr></thead>
          <tbody>{historicalWindows.map((row) => <tr key={row.id}>
            <td>{row.date}</td><th scope="row"><Link href={row.href}>{row.title}</Link></th><td>{formatAmount(row.tokens)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
    <section className={styles.section} aria-labelledby="return">
      <h2 id="return">Self-improvement efficiency</h2>
      <p>No quality-equivalent comparison yet. The history describes measured consumption. Verified savings and break-even remain unavailable.</p>
      <p><Link href={improvementPath}>Explore the investment behind each improvement</Link> or <Link href={caseStudyPath}>read the feature case study</Link>.</p>
    </section>
    <section className={styles.section} aria-labelledby="method">
      <h2 id="method">How I measure cost</h2>
      <p>Each reconciled response contributes once to its execution. Cached input is part of input and reasoning is part of output. The denominator includes measured terminal attempts, including failures or interruptions when their boundaries reconcile.</p>
      <p>Historical API-equivalent estimates require the model and tier actually served, plus a rate in force at the time. The figures in this release have no supported monetary estimate.</p>
    </section>
    <FactoryMethodology />
  </main>;
}
