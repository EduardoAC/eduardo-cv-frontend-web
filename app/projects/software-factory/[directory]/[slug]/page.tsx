import Link from 'next/link';
import { notFound } from 'next/navigation';
import { caseStudyPath, entities, entityHistory, entityId, entityPath, executions, findEntity, formatAmount, improvementLink,
  improvements, linksFor } from '@/lib/factory/evolution';
import CostHistory from '../../CostHistory';
import { EntityLink, FactoryHeader, SourceLink, factoryMetadata } from '../../FactorySections';
import styles from '../../SoftwareFactoryPage.module.scss';

type Props = { params: Promise<{ directory: string; slug: string }> };
const costLabels = { agents: 'agent execution', skills: 'skill invocation', tools: 'tool invocation' };

export const dynamicParams = false;
export function generateStaticParams() {
  return entities.map((entity) => ({ directory: entity.kind, slug: entity.slug }));
}
async function getEntity({ params }: Props) {
  const { directory, slug } = await params;
  const entity = findEntity(directory + '/' + slug);
  if (!entity) notFound();
  return entity;
}
export async function generateMetadata(props: Props) {
  const entity = await getEntity(props);
  return factoryMetadata(entity.label, entity.purpose, entityPath(entity.kind, entity.slug));
}
export default async function EntityPage(props: Props) {
  const entity = await getEntity(props);
  const id = entityId(entity);
  const kind = entity.kind as keyof typeof costLabels;
  const unit = costLabels[kind];
  const related = linksFor(id);
  const rows = entityHistory(entity);
  const tools = executions.flatMap((execution) => execution.streams.flatMap((stream) =>
    stream.tools.filter((tool) => tool.slug === entity.slug)));
  const failed = tools.filter((tool) => tool.outcome === 'failed').length;
  const knownOutcomes = tools.filter((tool) => tool.outcome !== null && tool.outcome !== 'inProgress').length;
  const timed = tools.filter(({ duration }) => duration !== null);
  const duration = timed.reduce((total, tool) => total + (tool.duration ?? 0), 0);
  const changes = improvements.filter((record) => record.links.includes(id));
  return <main className={styles.page}>
    <FactoryHeader section={kind} title={entity.label} description={entity.purpose} />
    <section className={styles.section} aria-labelledby="cost">
      <h2 id="cost">Cost per {unit}</h2>
      {rows.length > 0 ? <>
        <p>Direct cost is not measured. These observed invocations have independent timing when the runtime exposes it.</p>
        <p>{timed.length} of {tools.length} invocations have timing{timed.length > 0 && <> ({formatAmount(duration / 1_000)} seconds summed)</>}.
          {' '}{failed} observed failures across {knownOutcomes} recorded outcomes.</p>
        <CostHistory rows={rows} filters unit={unit} />
      </> : <p>There is no verified public {unit} history for this definition yet.</p>}
    </section>
    <section className={styles.section} aria-labelledby="definition">
      <h2 id="definition">Definition and scope</h2>
      {'model' in entity && <p>Configured model {entity.model}, {entity.effort} effort. Served model is measured separately when available.</p>}
      {kind === 'skills' && <p>Follow the definition for activation guidance, constraints and tracked changes.</p>}
      {kind === 'tools' && <p>Tool observations record identity and timing where available. Shared model consumption has no independent tool charge here.</p>}
      <p><SourceLink source={entity.source} /></p>
      {related.length > 0 && <>
        <h3>Related agents, skills and tools</h3>
        <ul className={styles.linkList}>{related.map(({ entity: linked, relation }) =>
          <li key={entityId(linked) + relation}><EntityLink entity={linked} /> · {relation}</li>)}</ul>
      </>}
    </section>
    {changes.length > 0 && <section className={styles.section} aria-labelledby="contributions">
      <h2 id="contributions">Related improvements</h2>
      <ul className={styles.linkList}>{changes.map((change) =>
        <li key={change.slug}><Link href={improvementLink(change.slug)}>{change.title}</Link></li>)}</ul>
      <p><Link href={caseStudyPath}>Read the Software Factory case study</Link></p>
    </section>}
  </main>;
}
