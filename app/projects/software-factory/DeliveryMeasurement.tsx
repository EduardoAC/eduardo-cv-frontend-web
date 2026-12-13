import Link from 'next/link';
import { entityPath, feature, formatAmount } from '@/lib/factory/evolution';
import { featuredPrompts, featuredRootComposition } from '@/lib/factory/featured-delivery';
import { EditorialProse } from './FactoryEditorial';
import styles from './SoftwareFactoryPage.module.scss';

export default function DeliveryMeasurement() {
  const { delivery } = feature;
  if (!delivery) return null;

  const reasoning = featuredPrompts.reduce((sum, prompt) => sum + prompt.usage.reasoning_output_tokens, 0);

  return <>
    <EditorialProse>
      <p>Evidence <code>{feature.id}</code> covers {delivery.roots} reconciled root prompts through{' '}
        <time dateTime={delivery.through}>{delivery.through}</time>.</p>
    </EditorialProse>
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
    <div className={styles.comparisonTable} tabIndex={0} role="region" aria-label="Scrollable root token composition">
      <table>
        <caption>What the measured root subtotal includes</caption>
        <thead><tr><th scope="col">Counter</th><th scope="col">Tokens</th></tr></thead>
        <tbody>
          {featuredRootComposition.map(({ label, tokens }) => <tr key={label}>
            <th scope="row">{label}</th><td>{formatAmount(tokens)}</td>
          </tr>)}
          <tr><th scope="row">Reasoning included in output</th><td>{formatAmount(reasoning)}</td></tr>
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
    <EditorialProse>
    <p>Some reviewer windows had no reconciled counters. Inclusion between root and reviewer streams remains unresolved,
      so the figures stay separate and the combined unique feature total is unavailable.</p>
    <p>The deterministic reconciliation recorded {formatAmount(delivery.closeout.elapsedMs)} ms elapsed and{' '}
      {formatAmount(delivery.closeout.cpuMs)} ms CPU time, with {delivery.closeout.modelRequests} additional model requests.
      Monetary expenditure, exclusive skill and tool costs, and verified savings remain unavailable.</p>
    </EditorialProse>
  </>;
}
