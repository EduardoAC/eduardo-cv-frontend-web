import Link from 'next/link';
import { notFound } from 'next/navigation';
import { improvementEditorial } from '@/content/factory/improvements';
import { analyticsPath, caseStudyPath, improvementLink, improvementPath, improvements, inventoryVersion } from '@/lib/factory/evolution';
import { EditorialRecord, formatEditorialDate } from '../../FactoryEditorial';
import { EditorialProse } from '../../EditorialProse';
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
const tokens = new Intl.NumberFormat('en-GB');

export default async function ImprovementPage(props: Props) {
  const change = await getImprovement(props);
  const copy = improvementEditorial[change.slug];
  const measured = 'measured' in change ? change.measured : undefined;
  return <EditorialRecord section="improvements" title={change.title} lead={copy.summary}
    meta={<time dateTime={change.date}>{formatEditorialDate(change.date)}</time>}>
      <section className={styles.outcome} aria-labelledby="outcome">
        <EditorialProse>
          <h2 id="outcome">Observed outcome</h2>
          <p>{copy.outcome}</p>
          <p><Link href={change.evidence}>Inspect the measured result</Link></p>
        </EditorialProse>
      </section>
      {measured && <EditorialProse>
        <h2 id="measurement">Measured result</h2>
        <p>{measured.method}</p>
        <dl>{measured.tasks.map((task) => <div key={task.label}>
          <dt>{task.label}</dt>
          <dd>{tokens.format(task.baseline)} → {tokens.format(task.candidate)} tokens per run,{' '}
            {Math.round((1 - task.candidate / task.baseline) * 100)}% fewer</dd>
        </div>)}</dl>
      </EditorialProse>}
      <EditorialProse>
        <h2>Problem</h2>
        <p>{copy.problem} {change.problem}</p>
        <h2 id="decision">Change</h2>
        <p>{copy.change} {change.rationale}</p>
        <p><SourceLink source={change.source} /></p>
        <h2>Investment and measurement scope</h2>
        <p>{copy.investment} The <Link href={caseStudyPath + '#investment'}>feature evidence</Link> records the measured subset and attribution limits.</p>
        <dl>
          <dt>Responsible</dt><dd>{change.responsible}</dd>
          <dt>Shared investment</dt><dd>{change.investment}</dd>
          <dt>Comparable outcomes</dt><dd>{measured
            ? 'Matched benchmark runs, not accepted delivery tasks. See the measured result above.'
            : 'No matched accepted tasks are linked to this improvement.'}
            <Link href={improvementPath + '#efficiency'}> See the comparison criteria and evidence.</Link></dd>
          <dt>Savings and break-even</dt><dd>{measured ? measured.breakEven : 'Not established for this improvement.'}</dd>
        </dl>
        <p><Link href={caseStudyPath}>Read the feature case study</Link> · <Link href={analyticsPath}>Inspect the accounting method</Link></p>
        <h2>What I can reuse</h2>
        <p>{copy.takeaway}</p>
        <h2>Next validation</h2>
        <p>{copy.next}</p>
        <h2>Related capabilities</h2>
        <p>These links use capability registry version {inventoryVersion}. The evidence does not establish which revision of each capability ran.</p>
        <RelatedEntities ids={change.links} />
      </EditorialProse>
  </EditorialRecord>;
}
