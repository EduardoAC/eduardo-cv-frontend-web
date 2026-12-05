import type { Metadata } from 'next';
import Link from 'next/link';
import { factoryPath, navigation, type Entity, entityPath, findEntity, sourceUrl } from '@/lib/factory/evolution';
import styles from './SoftwareFactoryPage.module.scss';

export function factoryMetadata(title: string, description: string, route: string): Metadata {
  return { title: title + ' | Software Factory', description, alternates: { canonical: route },
    openGraph: { title, description, url: route } };
}

export function FactoryNav({ active, className = styles.localNavigation }: { active: string; className?: string }) {
  return <nav className={className} aria-label="Software Factory">
    <ul>{navigation.map(([label, route]) => <li key={route}>
      <Link href={route ? factoryPath + '/' + route : factoryPath}
        aria-current={active === route ? 'location' : undefined}>{label}</Link>
    </li>)}</ul>
  </nav>;
}

export function FactoryHeader({ section, title, description }: {
  section: string; title: string; description?: string;
}) {
  const sectionLabel = navigation.find(([, key]) => key === section)?.[0];
  return <>
    <nav className={styles.breadcrumb} aria-label="Breadcrumb">
      <ol>
        <li><Link href={factoryPath}>Software Factory</Link></li>
        {sectionLabel && sectionLabel !== title
          && <li><Link href={factoryPath + '/' + section}>{sectionLabel}</Link></li>}
        <li aria-current="page">{title}</li>
      </ol>
    </nav>
    <FactoryNav active={section} />
    <header className={styles.subpageHeader}>
      <h1>{title}</h1>
      {description && <p className={styles.lead}>{description}</p>}
    </header>
  </>;
}

export function SourceLink({ source }: { source: string }) {
  return <a href={sourceUrl(source)}>View the repository definition</a>;
}

export function EntityLink({ entity }: { entity: Entity }) {
  return <Link href={entityPath(entity.kind, entity.slug)}>{entity.label}</Link>;
}

export function RelatedEntities({ ids }: { ids: readonly string[] }) {
  return <ul className={styles.linkList}>{ids.map((id) => {
    const entity = findEntity(id);
    return entity && <li key={id}><EntityLink entity={entity} /></li>;
  })}</ul>;
}
