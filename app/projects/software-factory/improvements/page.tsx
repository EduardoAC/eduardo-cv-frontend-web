import { improvementLink, improvementPath, improvements } from '@/lib/factory/evolution';
import { improvementEditorial } from '@/content/factory/improvements';
import { EditorialArchive, EditorialCard, EditorialCards } from '../FactoryEditorial';
import { EditorialProse } from '../EditorialProse';
import EfficiencyEvidence from '../EfficiencyEvidence';
import { RelatedEntities, factoryMetadata } from '../FactorySections';
import styles from '../FactoryEditorial.module.scss';

export const metadata = factoryMetadata('Improvement history',
  'Inspect the decisions, investment and evidence behind improvements to the Software Factory.', improvementPath);

export default function ImprovementsPage() {
  return <EditorialArchive section="improvements" title="Improvement history"
    lead="Every improvement is an investment. I record the problem, what changed, the evidence that it worked and what still needs to be measured. The goal is to demonstrate efficiency through comparable accepted work, not assume it.">
    <section aria-labelledby="efficiency">
      <EfficiencyEvidence />
    </section>
    <section className={styles.changes} aria-labelledby="engineering-changes">
      <EditorialProse><h2 id="engineering-changes">Engineering changes</h2></EditorialProse>
      <EditorialCards>{improvements.map((change) =>
        <EditorialCard reference="article" key={change.slug} title={change.title} href={improvementLink(change.slug)}
          date={change.date} summary={improvementEditorial[change.slug].summary} headingLevel={3} action="Read improvement">
          <RelatedEntities ids={change.links} />
        </EditorialCard>,
      )}</EditorialCards>
    </section>
  </EditorialArchive>;
}
