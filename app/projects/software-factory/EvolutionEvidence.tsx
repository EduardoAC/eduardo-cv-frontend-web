import Link from 'next/link';
import { analyticsPath, entityPath, executionPath, executions, feature, formatAmount, improvementLink,
  improvements } from '@/lib/factory/evolution';
import styles from './SoftwareFactoryPage.module.scss';

const beforeAfter = [
  ['Automatic telemetry', 'The previous hook configuration pointed to another worktree.', 'The regular checkout captured and reconciled an ordinary prompt.'],
  ['Public measurement', 'Five selected historical windows with different accounting boundaries.', 'A per-execution denominator and a separate history for those five windows.'],
  ['Navigation', 'One showcase and three learning articles.', 'Linked agent, skill and tool profiles, execution details and improvements.'],
];

export default function EvolutionEvidence() {
  const setup = feature.setupUsage;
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
      <p>The table covers {feature.setupRoots} preflight prompts through <time dateTime={feature.setupThrough}>{feature.setupThrough}</time> under evidence ID <code>{feature.id}</code>. Implementation, review and the delivery reply are outside this published subtotal. The full feature cost is pending deterministic closeout.</p>
      <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable setup investment">
        <table>
          <caption>Reconciled preflight investment</caption>
          <thead><tr><th scope="col">Observed measure</th><th scope="col">Tokens</th></tr></thead>
          <tbody>{[
            ['Input', setup?.input_tokens],
            ['Cached input', setup?.cached_input_tokens],
            ['Output', setup?.output_tokens],
            ['Reasoning output', setup?.reasoning_output_tokens],
            ['Total for preflight', setup?.total_tokens],
          ].map(([label, value]) => <tr key={label}><th scope="row">{label}</th>
            <td>{formatAmount(typeof value === 'number' ? value : null)}</td></tr>)}</tbody>
        </table>
      </div>
      <p>Cached input and reasoning output are included in their parent measures. Monetary cost and exclusive skill and tool costs are unavailable.</p>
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
