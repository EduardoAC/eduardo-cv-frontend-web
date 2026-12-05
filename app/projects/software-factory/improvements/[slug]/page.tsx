import Link from 'next/link';
import { notFound } from 'next/navigation';
import { analyticsPath, caseStudyPath, improvementLink, improvements } from '@/lib/factory/evolution';
import { FactoryHeader, RelatedEntities, SourceLink, factoryMetadata } from '../../FactorySections';
import styles from '../../SoftwareFactoryPage.module.scss';

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return improvements.map(({ slug }) => ({ slug }));
}
async function getImprovement({ params }: Props) {
  const { slug } = await params;
  const change = improvements.find((change) => change.slug === slug);
  if (!change) notFound();
  return change;
}
export async function generateMetadata(props: Props) {
  const change = await getImprovement(props);
  return factoryMetadata(change.title, change.problem, improvementLink(change.slug));
}
export default async function ImprovementPage(props: Props) {
  const change = await getImprovement(props);
  return <main className={styles.page}>
    <FactoryHeader section="improvements" title={change.title} description={change.problem} />
    <section className={styles.section} aria-labelledby="decision">
      <h2 id="decision">Engineering decision</h2><p>{change.rationale}</p>
      <p><SourceLink source={change.source} /></p>
      <RelatedEntities ids={change.links} />
    </section>
    <section className={styles.section} aria-labelledby="outcome">
      <h2 id="outcome">Observed outcome</h2><p>{change.result}</p>
      <dl>
        <dt>Responsible</dt><dd>{change.responsible}</dd>
        <dt>Investment</dt><dd>{change.investment}. The <Link href={caseStudyPath + '#investment'}>feature evidence</Link> records the measured subset and attribution limits.</dd>
        <dt>Verification evidence</dt><dd><Link href={change.evidence}>Inspect the measured result</Link></dd>
      </dl>
      <p>A quality-equivalent comparison has yet to establish an efficiency gain.</p>
      <p><Link href={caseStudyPath}>Read the feature case study</Link> · <Link href={analyticsPath}>Inspect the accounting method</Link></p>
    </section>
  </main>;
}
