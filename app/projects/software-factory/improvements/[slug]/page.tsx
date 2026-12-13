import Link from 'next/link';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/blog/Breadcrumbs';
import articleStyles from '@/components/blog/BlogPost.module.scss';
import Container from '@/components/layout/Container';
import { improvementEditorial } from '@/content/factory/improvements';
import { analyticsPath, caseStudyPath, factoryPath, improvementLink, improvementPath, improvements } from '@/lib/factory/evolution';
import { EditorialNav, EditorialProse, formatEditorialDate } from '../../FactoryEditorial';
import { RelatedEntities, SourceLink, factoryMetadata } from '../../FactorySections';
import styles from '../../FactoryEditorial.module.scss';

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
  const copy = improvementEditorial[change.slug];
  return <main className={styles.detail}>
    <EditorialNav section="improvements" />
    <Container as="article" padding="small" variant="wide" className={articleStyles['blog-post-page']}>
      <Link className={styles.back} href={improvementPath}>Back to Improvements</Link>
      <header className={`${articleStyles['blog-post-header']} ${styles.recordHeading}`}>
        <Breadcrumbs className={articleStyles['blog-post-breadcrumbs']} items={[
          { label: 'Software Factory', href: factoryPath },
          { label: 'Improvements', href: improvementPath },
          { label: change.title, isVisuallyHidden: true },
        ]} />
        <div className={articleStyles['blog-post-header-content']}>
          <h1 className={`text-align-left ${articleStyles['blog-post-title']}`}>{change.title}</h1>
          <p className={articleStyles['blog-post-dek']}>{copy.summary}</p>
          <div className={articleStyles['blog-post-meta']}>
            <time dateTime={change.date}>{formatEditorialDate(change.date)}</time>
          </div>
        </div>
      </header>
      <EditorialProse>
        <h2>Problem</h2>
        <p>{copy.problem} {change.problem}</p>
        <h2 id="decision">Change</h2>
        <p>{copy.change} {change.rationale}</p>
        <p><SourceLink source={change.source} /></p>
        <h2 id="outcome">Observed outcome</h2>
        <p>{copy.outcome}</p>
        <p><Link href={change.evidence}>Inspect the measured result</Link></p>
        <h2>Investment and measurement scope</h2>
        <p>{copy.investment} The <Link href={caseStudyPath + '#investment'}>feature evidence</Link> records the measured subset and attribution limits.</p>
        <dl>
          <dt>Responsible</dt><dd>{change.responsible}</dd>
          <dt>Shared investment</dt><dd>{change.investment}</dd>
          <dt>Savings and break-even</dt><dd>Unavailable. A quality-equivalent comparison has yet to establish an efficiency gain.</dd>
        </dl>
        <p><Link href={caseStudyPath}>Read the feature case study</Link> · <Link href={analyticsPath}>Inspect the accounting method</Link></p>
        <h2>Next validation</h2>
        <p>{copy.next}</p>
        <h2>Related capabilities</h2>
        <RelatedEntities ids={change.links} />
      </EditorialProse>
    </Container>
  </main>;
}
