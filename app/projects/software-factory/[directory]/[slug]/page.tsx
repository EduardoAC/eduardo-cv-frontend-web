import { CapabilityDatasetEvidence } from '../../CapabilityDatasetViews';
import { ArchiveCapability } from '../../ArchiveAnalytics';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { capabilitySummary } from '@/content/factory/capability-editorial';
import { caseStudyPath, entities, entityHistory, entityId, entityKinds, entityPath, executions, findEntity, formatAmount, improvementLink,
  improvements, linksFor, inventoryVersion, executionPath, executionTitle } from '@/lib/factory/evolution';
import { capabilityHistory } from '@/scripts/factory/capability-history.mjs';
import { publicBreakdowns } from '@/lib/factory/public-breakdowns';
import { promptExecutions } from '@/lib/factory/prompt-records';
import CapabilityHistory from '../../CapabilityHistory';
import CostHistory from '../../CostHistory';
import { EditorialRecord } from '../../FactoryEditorial';
import { EditorialProse, EvidenceSection } from '../../EditorialProse';
import { EntityLink, SourceLink, factoryMetadata } from '../../FactorySections';
import styles from '../../SoftwareFactoryPage.module.scss';

type Props = { params: Promise<{ directory: string; slug: string }> };
const observations = capabilityHistory(publicBreakdowns);
const prompts = new Map(promptExecutions.map((execution) => [execution.id, execution]));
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
  const history = [...(observations.get(id) ?? [])].sort((first, second) => second.cutoff.localeCompare(first.cutoff));
  const evidence = history.map((row) => ({
    ...row, title: executionTitle(prompts.get(row.execution) ?? { id: row.execution }),
    href: executionPath(row.execution) + '#breakdown',
  }));
  const observedLinks = Array.from(new Set(history.flatMap((row) => row.related)))
    .flatMap((reference) => findEntity(reference) ?? []);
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
        <p>Registry version {inventoryVersion}. Changes to this definition are recorded in its source history.</p>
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

    <CapabilityDatasetEvidence kind={kind} slug={entity.slug} />

    <EvidenceSection id="archive-activity" title="Activity in the recovered archive">
      <ArchiveCapability id={id} />
    </EvidenceSection>

    <EvidenceSection id="cost" title="Observed execution evidence">
      <EditorialProse>
        {rows.length > 0 ? <>
          <p>Direct cost is not measured. These observed invocations have independent timing when the runtime exposes it.</p>
          <p>{timed.length} of {tools.length} invocations have timing{timed.length > 0 && <> ({formatAmount(duration / 1_000)} seconds summed)</>}.
            {' '}{failed} observed failures across {knownOutcomes} recorded outcomes.</p>
        </> : evidence.length > 0
          ? <p><Link href="#execution-history">Read the published capability history</Link>.</p>
          : <p>No standalone {unit} receipt has been published for this definition.</p>}
      </EditorialProse>
      {rows.length > 0 ? <CostHistory rows={rows} filters unit={unit} /> : evidence.length === 0 &&
        <EditorialProse><dl><dt>Direct consumption</dt><dd>Not measured</dd></dl></EditorialProse>}
    </EvidenceSection>

    <EvidenceSection id="execution-history" title="Published capability history">
      <EditorialProse>
        {kind === 'agents' && <p>Exclusive usage covers requests assigned directly to the agent. Inclusive usage includes
          verified descendants. Inclusive values overlap with descendant rows and cannot be added to them.</p>}
        {kind === 'skills' && <p>Usage may come from native counters or a scoped allocation. The published breakdown has
          no separate measure of the context a skill adds to each request.</p>}
        {kind === 'tools' && <p>Elapsed time and model usage describe different measurements. Associated tokens come from
          attributed model requests. CPU, memory and direct charges are unavailable in these public records.</p>}
        {evidence.length > 0
          ? <p>Rows use the cutoff of each published execution. Values are shown separately because windows can overlap.</p>
          : <p>No published breakdown identifies this capability among the individual prompt receipts.</p>}
      </EditorialProse>
      {evidence.length > 0 && <CapabilityHistory kind={kind} rows={evidence} />}
    </EvidenceSection>

    <EvidenceSection id="related-capabilities" title="Related capabilities">
      <EditorialProse>
        {observedLinks.length > 0 && <>
          <p>Directly connected activities in the published breakdowns</p>
          <ul>{observedLinks.map((linked) => <li key={entityId(linked)}>
            <Link href={entityPath(linked.kind, linked.slug)}>{linked.label}</Link>
          </li>)}</ul>
        </>}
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
