import { CapabilityDatasetStats } from '../CapabilityDatasetViews';
import { archiveCapabilities, archiveTotals } from '@/lib/factory/archive';
import { notFound } from 'next/navigation';
import { entities, entityId, entityKinds, entityPath } from '@/lib/factory/evolution';
import { capabilitySummary, directoryLead } from '@/content/factory/capability-editorial';
import { EditorialArchive, EditorialCard, EditorialCards } from '../FactoryEditorial';
import styles from '../FactoryEditorial.module.scss';
import { factoryMetadata } from '../FactorySections';

type Props = { params: Promise<{ directory: string }> };
const directories = {
  agents: { title: 'Agents', summary: 'The configured agents and the guidance that shapes their work.' },
  skills: { title: 'Skills', summary: 'Reusable guidance, its activation scope and the agents that draw on it.' },
  tools: { title: 'Tools', summary: 'The documented tools that capture, verify and inspect the work.' },
};

export const dynamicParams = false;
export function generateStaticParams() {
  return entityKinds.map((directory) => ({ directory }));
}
async function getDirectory({ params }: Props) {
  const { directory } = await params;
  const kind = entityKinds.find((kind) => kind === directory);
  if (!kind) notFound();
  return { kind, ...directories[kind] };
}
export async function generateMetadata(props: Props) {
  const { kind, title, summary } = await getDirectory(props);
  return factoryMetadata(title, summary, entityPath(kind));
}
const actions = { agents: 'Explore agent', skills: 'Explore skill', tools: 'Explore tool' };

export default async function DirectoryPage(props: Props) {
  const { kind, title } = await getDirectory(props);
  return <EditorialArchive section={kind} title={title} lead={directoryLead[kind]}>
    <EditorialCards>
      {entities.filter((entity) => entity.kind === kind).map((entity) => {
        const observed = archiveTotals(archiveCapabilities.get(entityId(entity)) ?? []).count;
        const unit = kind === 'agents' ? 'execution' : kind === 'skills' ? 'verified invocation' : 'tool item';
        return <EditorialCard reference="topic" key={entity.slug} title={entity.label} href={entityPath(kind, entity.slug)}
          summary={capabilitySummary(entity)} action={actions[kind]}>
          <small className={styles.cardMeta}><CapabilityDatasetStats kind={kind} slug={entity.slug}>{observed > 0
            ? `${observed.toLocaleString('en-GB')} recorded ${unit}${observed === 1 ? '' : 's'}`
            // Unknown usage is left off the card rather than shown as a placeholder; the detail page explains it.
            : null}</CapabilityDatasetStats></small>
        </EditorialCard>;
      })}
    </EditorialCards>
  </EditorialArchive>;
}
