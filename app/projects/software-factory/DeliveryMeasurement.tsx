import Link from 'next/link';
import { entityPath, feature, formatAmount } from '@/lib/factory/evolution';
import styles from './SoftwareFactoryPage.module.scss';

export default function DeliveryMeasurement() {
  const { delivery } = feature;
  if (!delivery) return null;

  return <>
    <p>Evidence <code>{feature.id}</code> covers {delivery.roots} reconciled root prompts through{' '}
      <time dateTime={delivery.through}>{delivery.through}</time>.</p>
    <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable root measurements">
      <table>
        <caption>Root usage for the original delivery</caption>
        <thead><tr><th scope="col">Scope</th><th scope="col">Tokens</th></tr></thead>
        <tbody>
          <tr><th scope="row">Preflight investment ({feature.setupRoots} prompts)</th>
            <td>{formatAmount(feature.setupUsage.total_tokens)}</td></tr>
          <tr><th scope="row">Delivery execution</th><td>{formatAmount(delivery.executionTokens)}</td></tr>
          <tr><th scope="row">Measured root subtotal</th><td>{formatAmount(delivery.rootTokens)}</td></tr>
        </tbody>
      </table>
    </div>
    <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable reviewer measurements">
      <table>
        <caption>Separately measured reviewer streams</caption>
        <thead><tr><th scope="col">Reviewer</th><th scope="col">Measured windows</th><th scope="col">Observed tokens</th></tr></thead>
        <tbody>{delivery.reviewers.map((reviewer) => <tr key={reviewer.slug}>
          <th scope="row"><Link href={entityPath('agents', reviewer.slug)}>{reviewer.role}</Link></th>
          <td>{reviewer.windows}</td><td>{formatAmount(reviewer.tokens)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p>Some reviewer windows had no reconciled counters. Inclusion between root and reviewer streams remains unresolved,
      so the figures stay separate and the combined unique feature total is unavailable.</p>
    <p>The deterministic reconciliation recorded {formatAmount(delivery.closeout.elapsedMs)} ms elapsed and{' '}
      {formatAmount(delivery.closeout.cpuMs)} ms CPU time, with {delivery.closeout.modelRequests} additional model requests.
      Monetary expenditure, exclusive skill and tool costs, and verified savings remain unavailable.</p>
  </>;
}
