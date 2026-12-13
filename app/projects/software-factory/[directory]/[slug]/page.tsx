import Link from 'next/link';
import { notFound } from 'next/navigation';
import { capabilitySummary } from '@/content/factory/capability-editorial';
import { caseStudyPath, entities, entityHistory, entityId, entityKinds, entityPath, executions, findEntity, formatAmount, improvementLink,
  improvements, linksFor } from '@/lib/factory/evolution';
import CostHistory from '../../CostHistory';
import { EditorialProse, EditorialRecord, EvidenceSection } from '../../FactoryEditorial';
import { EntityLink, SourceLink, factoryMetadata } from '../../FactorySections';
import styles from '../../SoftwareFactoryPage.module.scss';

type Props = { params: Promise<{ directory: string; slug: string }> };
const costLabels = { agents: 'agent execution', skills: 'skill invocation', tools: 'tool invocation' };

export const dynamicParams = false;
export function generateStaticParams() {
  return entities.map((entity) => ({ directory: entity.kind, slug: entity.slug }));
}
async function getEntity({ params }: Props) {
  const { directory, slug } = await params;
  const kind = entityKinds.find((value) => value === directory);
  const entity = findEntity(directory + '/' + slug);
  if (!kind || !entity) notFound();
  return { kind, entity };
}
export async function generateMetadata(props: Props) {
  const { entity } = await getEntity(props);
  return factoryMetadata(entity.label, entity.purpose, entityPath(entity.kind, entity.slug));
}

export default async function EntityPage(props: Props) {
  const { kind, entity } = await getEntity(props);
  const id = entityId(entity);
  const unit = costLabels[kind];
  const related = linksFor(id);
  const rows = entityHistory(entity);
  const tools = kind === 'tools' ? executions.flatMap((execution) => execution.streams.flatMap((stream) =>
    stream.tools.filter((tool) => tool.slug === entity.slug))) : [];
  const failed = tools.filter((tool) => tool.outcome === 'failed').length;
  const knownOutcomes = tools.filter((tool) => tool.outcome !== null && tool.outcome !== 'inProgress').length;
  const timed = tools.filter(({ duration }) => duration !== null);
  const duration = timed.reduce((total, tool) => total + (tool.duration ?? 0), 0);
  const changes = improvements.filter((record) => record.links.includes(id));

  return <EditorialRecord section={kind} title={entity.label} lead={capabilitySummary(entity)}>
    <EvidenceSection id="definition" title="Purpose and responsibility">
      <EditorialProse>
        <p>{entity.purpose}</p>
        <p><SourceLink source={entity.source} /></p>
      </EditorialProse>
    </EvidenceSection>

    <EvidenceSection id="participation" title="How it participates">
      <EditorialProse>
        {'model' in entity && <p>Configured model {entity.model}, {entity.effort} effort. Served model is measured separately when available. The repository definition and linked guidance describe the review contract.</p>}
        {kind === 'skills' && <p>The repository definition records activation guidance, constraints and tracked changes. The related capabilities below show where the registry lists this guidance.</p>}
        {kind === 'tools' && <p>Tool observations record identity and timing where available. Shared model consumption has no independent tool charge here.</p>}
      </EditorialProse>
    </EvidenceSection>

    <EvidenceSection id="cost" title="Observed execution evidence">
      <EditorialProse>
        {rows.length > 0 ? <>
          <p>Direct cost is not measured. These observed invocations have independent timing when the runtime exposes it.</p>
          <p>{timed.length} of {tools.length} invocations have timing{timed.length > 0 && <> ({formatAmount(duration / 1_000)} seconds summed)</>}.
            {' '}{failed} observed failures across {knownOutcomes} recorded outcomes.</p>
        </> : <p>There is no verified public {unit} history for this definition yet.</p>}
      </EditorialProse>
      {rows.length > 0 ? <CostHistory rows={rows} filters unit={unit} /> :
        <EditorialProse><dl><dt>Direct consumption</dt><dd>Not measured</dd></dl></EditorialProse>}
    </EvidenceSection>

    <EvidenceSection id="related-capabilities" title="Related capabilities">
      <EditorialProse>
        {related.length > 0 ? <ul className={styles.relationshipList} role="list">{related.map(({ entity: linked, relation }) =>
          <li key={entityId(linked) + relation}><EntityLink entity={linked} compact relation={relation} /></li>)}</ul>
          : <p>No related capabilities are listed in the current registry.</p>}
      </EditorialProse>
    </EvidenceSection>

    {changes.length > 0 && <EvidenceSection id="contributions" title="Related improvements">
      <EditorialProse>
        <ul>{changes.map((change) => <li key={change.slug}><Link href={improvementLink(change.slug)}>{change.title}</Link></li>)}</ul>
        <p><Link href={caseStudyPath}>Read the Software Factory case study</Link></p>
      </EditorialProse>
    </EvidenceSection>}
  </EditorialRecord>;
}
