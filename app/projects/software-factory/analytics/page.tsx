import { ArchiveCapabilityLinks, ArchiveConsumption, ArchiveDevelopment, ArchiveModels, ArchiveOverview, ArchiveTools, ArchiveWorkflows } from '../ArchiveAnalytics';
import Link from 'next/link';
import { analyticsPath, caseStudyPath, entities, entityHistory, entityId, executionJsonPath, executionPath, executionTitle, experiments, formatAmount, historicalWindows,
  history, historyCutoff, improvementPath } from '@/lib/factory/evolution';
import { promptExecutions, promptSummaries } from '@/lib/factory/prompt-records';
import CostHistory from '../CostHistory';
import DeliveryMeasurement from '../DeliveryMeasurement';
import EvolutionEvidence from './EvolutionEvidence';
import { AnalyticsEvidenceDatasets, ArchiveDatasetMetrics, HistoricalDataset } from '../AnalyticsDatasetViews';
import FactoryMethodology from './FactoryMethodology';
import PromptCatalogue from './PromptCatalogue';
import { EditorialArchive } from '../FactoryEditorial';
import { EditorialProse } from '../EditorialProse';
import { factoryMetadata } from '../FactorySections';
import layout from './Analytics.module.scss';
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

  return <EditorialArchive section="analytics" title="Factory analytics"
    lead="Understand the measured resources behind engineering work, how that work was verified and where measurement is still incomplete.">
    <div className={layout.analytics}>
      <section className={layout.section} aria-labelledby="archive-at-a-glance">
        <EditorialProse><h2 id="archive-at-a-glance">The measured archive</h2></EditorialProse>
        <ArchiveDatasetMetrics><ArchiveOverview /></ArchiveDatasetMetrics>
      </section>
      <section className={layout.section} aria-labelledby="archive-trends">
        <EditorialProse>
          <h2 id="archive-trends">Historical consumption</h2>
          <p>Compare measured consumption per execution by period and model. Dates are in UTC.
            The reference archive retains the separate primary and delegate streams and the recorded date for older executions.</p>
        </EditorialProse>
        <HistoricalDataset><ArchiveConsumption /></HistoricalDataset>
      </section>
      <section className={layout.section} aria-labelledby="archive-models">
        <EditorialProse><h2 id="archive-models">Consumption by model</h2></EditorialProse>
        <ArchiveModels />
      </section>
      <section className={layout.section} aria-labelledby="archive-workflows">
        <EditorialProse><h2 id="archive-workflows">Consumption by workflow</h2></EditorialProse>
        <ArchiveWorkflows />
      </section>
      <section className={layout.section} aria-labelledby="archive-development">
        <EditorialProse><h2 id="archive-development">Building the Factory</h2></EditorialProse>
        <ArchiveDevelopment />
      </section>
      <section className={layout.section} aria-labelledby="archive-activity">
        <EditorialProse>
          <h2 id="archive-activity">Capability activity</h2>
          <p>Tool items and verified skill loads can occur inside other executions. These activity counts describe their own scope. Direct Factory commands on tool profiles are already included in shell activity.</p>
        </EditorialProse>
        <ArchiveCapabilityLinks />
        <ArchiveTools />
      </section>
      <EvolutionEvidence />
      <AnalyticsEvidenceDatasets />
      <section className={layout.section} aria-labelledby="cost">
        <EditorialProse>
          <h2 id="cost">Consumption per execution</h2>
          <p>Compare measured consumption within the selected scope. A lower total may reflect less work rather than greater efficiency.</p>
          <p>The default view covers the recorded Factory execution series. Choose a specific stream to inspect its own window. The <Link href="#delivery-evidence">original Evolution delivery</Link> has a separate measurement boundary.</p>
        </EditorialProse>
        <div className={layout.historyPanel}><CostHistory rows={history} cutoff={historyCutoff} filters options={[...entities.map((entity) => ({
          id: entityId(entity), label: entity.label, rows: entityHistory(entity),
          unit: entity.kind === 'agents' ? 'agent execution' : entity.kind === 'skills' ? 'skill invocation' : 'tool invocation',
        })), ...experimentOptions]} /></div>
      </section>
      <section className={layout.section} aria-labelledby="prompt-telemetry">
        <EditorialProse>
          <h2 id="prompt-telemetry">Published prompt telemetry</h2>
          <p>Open a recorded prompt to inspect its observed model requests, execution streams, activity and measurement coverage.</p>
        </EditorialProse>
        <PromptCatalogue rows={[...promptExecutions.map((execution) => ({
          id: execution.id, label: executionTitle(execution), cutoff: execution.cutoff,
          href: executionPath(execution.id), json: executionJsonPath(execution.id),
          model: execution.streams[0]?.model ?? null, outcome: execution.outcome,
        })), ...promptSummaries.map((prompt) => ({
          id: prompt.id, label: prompt.role, cutoff: prompt.cutoff,
          href: null, json: executionJsonPath(prompt.id), model: null, outcome: null,
        }))]} />
      </section>
      {experiments.map((experiment) => <section key={experiment.id} className={layout.section} aria-labelledby={experiment.id}>
        <EditorialProse>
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
          {experiment.windows.length > 0 &&
            <p>Select an experiment stream in the history filter to view its daily, weekly or monthly observations. Stream totals are kept separate while inclusion remains unresolved.</p>}
        </EditorialProse>
        {experiment.windows.length > 0 &&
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
        }
      </section>)}
      <section className={layout.section} aria-labelledby="delivery-evidence">
        <EditorialProse>
          <h2 id="delivery-evidence">Software Factory evolution delivery</h2>
          <p>This evidence describes the original delivery and sits outside the per-execution series above.</p>
        </EditorialProse>
        <DeliveryMeasurement />
      </section>
      <section className={layout.section} aria-labelledby="history">
        <EditorialProse>
          <h2 id="history">Historical engineering observations</h2>
          <p>These published windows retain their original boundaries. Some overlap or exclude work from the same delivery, so each remains a separate observation.</p>
        </EditorialProse>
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
      <section className={layout.section} aria-labelledby="return">
        <EditorialProse>
          <h2 id="return">Self-improvement efficiency</h2>
          <p>Comparable accepted work is needed to establish savings or break-even. <Link href={improvementPath}>Explore the investment behind each improvement</Link> or <Link href={caseStudyPath}>read the feature case study</Link>.</p>
          <p><Link href={improvementPath + '#efficiency'}>Read the comparison criteria and published limits</Link>.</p>
        </EditorialProse>
      </section>
      <section className={layout.section} aria-labelledby="method">
        <EditorialProse>
          <h2 id="method">How I measure cost</h2>
          <p>Each reconciled response contributes once to its execution. Cached input is part of input and reasoning is part of output. The denominator includes measured terminal attempts, including failures or interruptions when their boundaries reconcile.</p>
          <p>Historical API-equivalent estimates require the model and tier actually served, plus a rate in force at the time. The figures in this release have no supported monetary estimate.</p>
        </EditorialProse>
        <FactoryMethodology />
      </section>
    </div>
  </EditorialArchive>;
}
