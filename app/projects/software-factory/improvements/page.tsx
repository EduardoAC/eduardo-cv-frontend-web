import Link from 'next/link';
import { caseStudyPath, feature, formatAmount, improvementLink, improvementPath, improvements } from '@/lib/factory/evolution';
import { FactoryHeader, RelatedEntities, factoryMetadata } from '../FactorySections';
import styles from '../SoftwareFactoryPage.module.scss';

export const metadata = factoryMetadata('Improvement history',
  'Inspect the decisions, investment and evidence behind improvements to the Software Factory.', improvementPath);

export default function ImprovementsPage() {
  return <main className={styles.page}>
    <FactoryHeader section="improvements" title="Improvement history" />
    <section className={styles.section} aria-labelledby="efficiency">
      <h2 id="efficiency">Self-improvement efficiency</h2>
      <p>The setup for this feature used {formatAmount(feature.setupUsage?.total_tokens ?? null)} reconciled tokens across {feature.setupRoots} prompts. This is shared preflight investment. Individual improvements have no exclusive allocation.</p>
      <p>Equivalent accepted work is needed to establish savings or break-even. <Link href={caseStudyPath}>Read the measured feature case study</Link>.</p>
    </section>
    <ol className={styles.directory}>{improvements.map((change) => <li key={change.slug}>
      <time dateTime={change.date}>{change.date}</time>
      <h2><Link href={improvementLink(change.slug)}>{change.title}</Link></h2>
      <p>{change.result}</p>
      <RelatedEntities ids={change.links} />
    </li>)}</ol>
  </main>;
}
