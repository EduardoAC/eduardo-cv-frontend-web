import Link from 'next/link';
import { analyticsPath, entityPath, executionPath, executions, improvementLink,
  improvements } from '@/lib/factory/evolution';
import DeliveryMeasurement from './DeliveryMeasurement';
import styles from './SoftwareFactoryPage.module.scss';

const beforeAfter = [
  ['Automatic telemetry', 'The previous hook configuration pointed to another worktree.', 'The regular checkout captured and reconciled an ordinary prompt.'],
  ['Public measurement', 'Five selected historical windows with different accounting boundaries.', 'A per-execution denominator and a separate history for those five windows.'],
  ['Navigation', 'One showcase and three learning articles.', 'Linked agent, skill and tool profiles, execution details and improvements.'],
];

export default function EvolutionEvidence() {
  const execution = executions[0];
  return <>
    <section aria-labelledby="before-after">
      <h2 id="before-after">What changed</h2>
      <p>I froze the baseline at revision <code>08c4d90</code> and captured it at desktop and mobile sizes in both themes.</p>
      <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable before and after comparison">
        <table>
          <caption>Software Factory capabilities before and after this feature</caption>
          <thead><tr><th scope="col">Area</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
          <tbody>{beforeAfter.map(([area, before, after]) => <tr key={area}>
            <th scope="row">{area}</th><td>{before}</td><td>{after}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
    <section aria-labelledby="investment">
      <h2 id="investment">How much I measured</h2>
      <p>I reconciled the original delivery after the final reply. The root subtotal includes setup and delivery. I kept the reviewer figures separate because I could not establish how the streams overlap.</p>
      <DeliveryMeasurement />
      <ul className={styles.linkList}>
        <li><Link href={executionPath(execution.id)}>Inspect the automatic verification execution</Link></li>
        <li><Link href={entityPath('skills', 'software-factory')}>Read the Software Factory skill profile</Link></li>
        <li><Link href={entityPath('tools', 'collector')}>Follow the collector’s evidence and limits</Link></li>
        <li><Link href={entityPath('agents', 'engineering-quality-reviewer')}>See the configured engineering reviewer</Link></li>
        <li><Link href={analyticsPath}>Explore the measurement methodology</Link></li>
      </ul>
    </section>
    <section aria-labelledby="changes">
      <h2 id="changes">What the factory can reuse</h2>
      <ul>{improvements.map((change) => <li key={change.slug}>
        <Link href={improvementLink(change.slug)}>{change.title}</Link>
      </li>)}</ul>
    </section>
  </>;
}
