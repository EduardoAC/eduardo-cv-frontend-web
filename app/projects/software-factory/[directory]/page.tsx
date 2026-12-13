import Link from 'next/link';
import { notFound } from 'next/navigation';
import { entities, entityHistory, entityKinds, entityPath } from '@/lib/factory/evolution';
import { capabilitySummary, directoryLead } from '@/content/factory/capability-editorial';
import Card from '@/components/content/Card';
import topicStyles from '@/components/blog/Blog.module.scss';
import { EditorialArchive } from '../FactoryEditorial';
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
    <ul className={`${topicStyles['topic-hub-grid']} ${styles.capabilityGrid}`}>
      {entities.filter((entity) => entity.kind === kind).map((entity) => {
        const observed = entityHistory(entity).length;
        return <li key={entity.slug}>
          <Card className={`${topicStyles['topic-hub-card']} ${styles.capabilityCard}`}>
            <h2 className={topicStyles['topic-hub-title']}>{entity.label}</h2>
            <p>{capabilitySummary(entity)}</p>
            {observed > 0 && <div className={topicStyles['topic-hub-meta']}>
              <small className={topicStyles['topic-hub-count']}>{observed} observed {observed === 1 ? 'invocation' : 'invocations'}</small>
            </div>}
            <Link className={`snap-link snap-read-more ${topicStyles['topic-hub-cta']}`}
              href={entityPath(kind, entity.slug)} aria-label={`${actions[kind]}: ${entity.label}`}>
              {actions[kind]} →
            </Link>
          </Card>
        </li>;
      })}
    </ul>
  </EditorialArchive>;
}
