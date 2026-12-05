import Link from 'next/link';
import { analyticsPath, caseStudyPath, entities, entityHistory, entityId, formatAmount, historicalWindows,
  history, executions, improvementPath } from '@/lib/factory/evolution';
import CostHistory from '../CostHistory';
import DeliveryMeasurement from '../DeliveryMeasurement';
import FactoryMethodology from './FactoryMethodology';
import { FactoryHeader, factoryMetadata } from '../FactorySections';
import styles from '../SoftwareFactoryPage.module.scss';

export const metadata = factoryMetadata('Factory analytics',
  'Follow measured execution cost, historical observations and the coverage behind each result.', analyticsPath);

export default function AnalyticsPage() {
  return <main className={styles.page}>
    <FactoryHeader section="analytics" title="Factory analytics" />
    <section className={styles.section} aria-labelledby="cost">
      <h2 id="cost">Cost per execution</h2>
      <p>Cost per execution shows the measured resources needed to complete an execution. Total consumption also depends on how much work the factory performs.</p>
      <CostHistory rows={history} cutoff={executions[executions.length - 1]?.cutoff} filters options={entities.map((entity) => ({
        id: entityId(entity), label: entity.label, rows: entityHistory(entity),
        unit: entity.kind === 'agents' ? 'agent execution' : entity.kind === 'skills' ? 'skill invocation' : 'tool invocation',
      }))} />
    </section>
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
