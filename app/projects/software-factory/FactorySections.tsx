import type { Metadata } from 'next';
import Link from 'next/link';
import ActiveFactoryTab from './ActiveFactoryTab';
import { factoryPath, navigation, type Entity, entityPath, findEntity, sourceUrl } from '@/lib/factory/evolution';
import styles from './SoftwareFactoryPage.module.scss';

export function factoryMetadata(title: string, description: string, route: string): Metadata {
  return { title: title + ' | Software Factory', description, alternates: { canonical: route },
    openGraph: { title, description, url: route } };
}

export function FactoryNav({ active }: { active: string }) {
  return <nav className={styles.localNavigation} aria-label="Software Factory">
    <ul>{navigation.map(([label, route]) => <li key={route}>
      <ActiveFactoryTab href={route ? factoryPath + '/' + route : factoryPath} active={active === route}>{label}</ActiveFactoryTab>
    </li>)}</ul>
  </nav>;
}

export type FactoryBreadcrumbItem = { label: string; href?: string };

export function FactoryBreadcrumbs({ items }: { items: readonly FactoryBreadcrumbItem[] }) {
  return <nav className={styles.breadcrumb} aria-label="Breadcrumb">
    <ol>{items.map(({ label, href }, index) => <li key={index}>
      {index === items.length - 1
        ? <span aria-current="page">{label}</span>
        : href ? <Link href={href}>{label}</Link> : <span>{label}</span>}
    </li>)}</ol>
  </nav>;
}

export function FactoryNavigation({ active, items }: {
  active: string; items?: readonly FactoryBreadcrumbItem[];
}) {
  return <div className={styles.navigationGroup}>
    {items && <FactoryBreadcrumbs items={items} />}
    <FactoryNav active={active} />
  </div>;
}

export function FactoryHeader({ section, title, description }: {
  section: string; title: string; description?: string;
}) {
  const sectionLabel = navigation.find(([, key]) => key === section)?.[0];
  const items: FactoryBreadcrumbItem[] = [
    { label: 'Projects', href: '/projects' },
    { label: 'Software Factory', href: factoryPath },
  ];
  if (section && sectionLabel && sectionLabel !== title) {
    items.push({ label: sectionLabel, href: factoryPath + '/' + section });
  }
  if (section || title !== 'Software Factory') items.push({ label: title });

  return <>
    <FactoryNavigation active={section} items={items} />
    <header className={styles.subpageHeader}>
      <h1>{title}</h1>
      {description && <p className={styles.lead}>{description}</p>}
    </header>
  </>;
}

export function SourceLink({ source }: { source: string }) {
  return <a className={styles.sourceAction} href={sourceUrl(source)}>View the repository definition</a>;
}

export function EntityLink({ entity, compact = false, relation }: { entity: Entity; compact?: boolean; relation?: string }) {
  return <Link className={compact ? styles.relationshipLink : styles.sourceAction} href={entityPath(entity.kind, entity.slug)}>
    {compact ? <><span className={styles.relationshipLabel}>{entity.label}</span>{relation && <span className={styles.relationshipMeta}>{relation}</span>}</> : entity.label}
  </Link>;
}

export function RelatedEntities({ ids }: { ids: readonly string[] }) {
  return <ul className={styles.linkList}>{ids.map((id) => {
    const entity = findEntity(id);
    return entity && <li key={id}><EntityLink entity={entity} /></li>;
  })}</ul>;
}
