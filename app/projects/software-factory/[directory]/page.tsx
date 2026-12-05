import { notFound } from 'next/navigation';
import { entities, entityHistory, entityKinds, entityPath } from '@/lib/factory/evolution';
import { EntityLink, FactoryHeader, factoryMetadata } from '../FactorySections';
import styles from '../SoftwareFactoryPage.module.scss';
import agentStyles from './AgentsDirectory.module.scss';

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
export default async function DirectoryPage(props: Props) {
  const { kind, title, summary } = await getDirectory(props);
  return <main className={styles.page}>
    <FactoryHeader section={kind} title={title} description={summary} />
    <ul className={kind === 'agents' ? agentStyles.agents : styles.directory}>{entities.filter((entity) => entity.kind === kind).map((entity) => {
      const observed = entityHistory(entity).length;
      return <li key={entity.slug}>
        {kind === 'agents' ? <>
          <div className={agentStyles.cardHeading}>
            <h2><EntityLink entity={entity} /></h2>
            {observed > 0 && <span className={agentStyles.activity}>{observed} observed {observed === 1 ? 'invocation' : 'invocations'}</span>}
          </div>
          <p>{entity.purpose}</p>
        </> : <>
          <h2><EntityLink entity={entity} /></h2><p>{entity.purpose}</p>
          {observed > 0 && <p>{observed} observed {observed === 1 ? 'invocation' : 'invocations'}</p>}
        </>}
      </li>;
    })}</ul>
  </main>;
}
