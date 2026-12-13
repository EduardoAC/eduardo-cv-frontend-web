import type { ReactNode } from 'react';
import Link from 'next/link';
import archiveStyles from '@/components/blog/Blog.module.scss';
import articleStyles from '@/components/blog/BlogPost.module.scss';
import Container from '@/components/layout/Container';
import type { BlogResponsiveImageContext } from '@/lib/blog/markdown';
import { factoryPath, navigation } from '@/lib/factory/evolution';
import { FactoryNavigation, type FactoryBreadcrumbItem } from './FactorySections';
import factoryStyles from './SoftwareFactoryPage.module.scss';
import styles from './FactoryEditorial.module.scss';
import FactoryImage from './FactoryImage';

export const formatEditorialDate = (date: string) => new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long', timeZone: 'UTC',
}).format(new Date(date));

type FactorySection = typeof navigation[number][1];

export function EditorialNav({ section, items, embedded = false }: {
  section: FactorySection; items?: readonly FactoryBreadcrumbItem[]; embedded?: boolean;
}) {
  const content = <FactoryNavigation active={section} items={items} />;
  if (embedded) return content;

  return <div className={`${factoryStyles.page} ${factoryStyles.articleNavigation}`}>
    {content}
  </div>;
}

export function EditorialArchive({ section, title, lead, children }: {
  section: Exclude<FactorySection, ''>; title: string; lead: string; children: ReactNode;
}) {
  const label = navigation.find(([, path]) => path === section)?.[0] ?? title;
  return <main>
    <Container padding="small" className={styles.archive}>
      <EditorialNav section={section} embedded items={[
        { label: 'Projects', href: '/projects' },
        { label: 'Software Factory', href: factoryPath },
        { label },
      ]} />
      <header className={`${archiveStyles['blog-header']} ${styles.heading}`}>
        <h1 className="text-align-left">{title}</h1>
        <p>{lead}</p>
      </header>
      {children}
    </Container>
  </main>;
}

export function EditorialCards({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <ul className={`${styles.cards} ${className}`.trimEnd()}>{children}</ul>;
}

export function EditorialCard({ title, href, date, summary, readingTime, image, imageAlt, action, headingLevel = 2, children }: {
  title: string; href: string; date?: string; summary: string; readingTime?: number;
  image?: BlogResponsiveImageContext; imageAlt?: string; action: string; headingLevel?: 2 | 3; children?: ReactNode;
}) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';

  return <li className={styles.cardItem}>
    <article className={styles.card}>
      {image && <FactoryImage image={image} alt={imageAlt ?? title} className={styles.cardImage} />}
      <div className={styles.cardBody}>
        <header className={styles.cardHeader}>
          <Heading className={styles.cardTitle}>{title}</Heading>
          {(date || readingTime !== undefined) && <div className={styles.cardMeta}>
            {date && <time dateTime={date}>{formatEditorialDate(date)}</time>}
            {readingTime !== undefined && <span>{date && '• '}{readingTime} min read</span>}
          </div>}
        </header>
        <p className={styles.cardDescription}>{summary}</p>
        {children}
        <Link className={styles.cardAction} href={href} aria-label={`${action}: ${title}`}>{action}</Link>
      </div>
    </article>
  </li>;
}

export function EditorialProse({ children }: { children: ReactNode }) {
  return <div className={`${articleStyles['blog-post-page']} ${styles.prose}`}>
    <div className="snap-markdown snap-markdown-article">
      <div className="snap-markdown-content">{children}</div>
    </div>
  </div>;
}

export function EditorialRecord({ section, title, lead, children }: {
  section: Exclude<FactorySection, ''>; title: string; lead: string; children: ReactNode;
}) {
  const label = navigation.find(([, path]) => path === section)?.[0] ?? title;
  const parent = factoryPath + '/' + section;
  return <main>
    <Container as="article" padding="small" variant="wide"
      className={`${articleStyles['blog-post-page']} ${styles.record}`}>
      <EditorialNav section={section} embedded items={[
        { label: 'Projects', href: '/projects' },
        { label: 'Software Factory', href: factoryPath },
        { label, href: parent },
        { label: title },
      ]} />
      <Link className={styles.back} href={parent}>Back to {label}</Link>
      <header className={`${articleStyles['blog-post-header']} ${styles.recordHeading}`}>
        <div className={articleStyles['blog-post-header-content']}>
          <h1 className={`text-align-left ${articleStyles['blog-post-title']}`}>{title}</h1>
          <p className={articleStyles['blog-post-dek']}>{lead}</p>
        </div>
      </header>
      {children}
    </Container>
  </main>;
}

export function EvidenceSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className={styles.evidence} aria-labelledby={id}>
    <EditorialProse><h2 id={id}>{title}</h2></EditorialProse>
    {children}
  </section>;
}
