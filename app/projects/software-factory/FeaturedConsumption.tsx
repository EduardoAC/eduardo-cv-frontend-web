import Link from 'next/link';
import { entityPath, formatAmount } from '@/lib/factory/evolution';
import { compactTokens, featuredDelivery, featuredRootComposition } from '@/lib/factory/featured-delivery';
import styles from './Overview.module.scss';

export default function FeaturedConsumption() {
  const { reviewers, rootTokens, details } = featuredDelivery;
  const ordered = [...reviewers].sort((left, right) => right.tokens - left.tokens);
  return <article className={styles.panel}>
    <h3>Original Evolution consumption</h3>
    <p>Featured delivery only · Root prompt token composition</p>
    <div className={styles.composition} aria-hidden="true">
      {featuredRootComposition.map(({ label, tokens }) => <span key={label} style={{ width: tokens / rootTokens * 100 + '%' }} />)}
    </div>
    <dl className={styles.legend}>
      {featuredRootComposition.map(({ label, tokens }) => <div key={label}>
        <dt>{label}</dt><dd>{formatAmount(tokens)}</dd>
      </div>)}
    </dl>
    <h4 className={styles.reviewerHeading}>Separately measured reviewer streams</h4>
    {ordered.map(({ slug, role, tokens, windows }) => {
      const coverage = windows + '/' + details.registeredReviewers[slug as keyof typeof details.registeredReviewers];
      return <div className={styles.reviewer} key={slug}>
        <Link href={entityPath('agents', slug)}>{role.replace(/ reviewer$/, '')}</Link>
        <span><small title="Measured / registered attempts">{coverage}<span className={styles.visuallyHidden}> attempts measured, </span></small> <strong>{compactTokens(tokens)}</strong></span>
        <div className={styles.track} role="img" aria-label={formatAmount(tokens) + ' observed tokens'}>
          <span style={{ width: tokens / ordered[0].tokens * 100 + '%' }} />
        </div>
      </div>;
    })}
    <p className={styles.chartNote}>Reviewer windows are incomplete and may overlap root totals. Monetary cost remains unverified.</p>
  </article>;
}
