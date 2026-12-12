import Link from 'next/link';
import { caseStudyPath, feature, formatAmount, improvementLink, improvementPath, improvements } from '@/lib/factory/evolution';
import { improvementEditorial } from '@/content/factory/improvements';
import { EditorialArchive, EditorialCard, EditorialCards, EditorialProse } from '../FactoryEditorial';
import { RelatedEntities, factoryMetadata } from '../FactorySections';
import styles from '../FactoryEditorial.module.scss';

export const metadata = factoryMetadata('Improvement history',
  'Inspect the decisions, investment and evidence behind improvements to the Software Factory.', improvementPath);

export default function ImprovementsPage() {
  const setupPrompts = feature.setupRoots === 3 ? 'three' : formatAmount(feature.setupRoots);
  return <EditorialArchive section="improvements" title="Improvement history"
    lead="Every improvement is an investment. I record the problem, what changed, the evidence that it worked and what still needs to be measured. The goal is to demonstrate efficiency through comparable accepted work, not assume it.">
    <section aria-labelledby="efficiency">
      <EditorialProse>
        <h2 id="efficiency">Self-improvement efficiency</h2>
        <p>The original Evolution setup consumed {formatAmount(feature.setupUsage.total_tokens)} reconciled tokens across {setupPrompts} prompts. This is shared preflight investment, not the cost of any individual improvement.</p>
        <p>Savings and break-even have not been established. I need comparable accepted outcomes before making an efficiency claim. <Link href={caseStudyPath}>Read the measured feature case study</Link>.</p>
      </EditorialProse>
    </section>
    <section className={styles.changes} aria-labelledby="engineering-changes">
      <EditorialProse><h2 id="engineering-changes">Engineering changes</h2></EditorialProse>
      <EditorialCards>{improvements.map((change) =>
        <EditorialCard key={change.slug} title={change.title} href={improvementLink(change.slug)}
          date={change.date} summary={improvementEditorial[change.slug].summary} headingLevel={3} action="Read improvement">
          <RelatedEntities ids={change.links} />
        </EditorialCard>,
      )}</EditorialCards>
    </section>
  </EditorialArchive>;
}
