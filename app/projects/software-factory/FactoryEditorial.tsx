/* eslint-disable @next/next/no-img-element */
import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import Breadcrumbs from '@/components/blog/Breadcrumbs';
import archiveStyles from '@/components/blog/Blog.module.scss';
import cardStyles from '@/components/blog/BlogList.module.scss';
import articleStyles from '@/components/blog/BlogPost.module.scss';
import Card from '@/components/content/Card';
import Container from '@/components/layout/Container';
import type { BlogResponsiveImageContext } from '@/lib/blog/markdown';
import { factoryPath, navigation } from '@/lib/factory/evolution';
import { FactoryNav } from './FactorySections';
import factoryStyles from './SoftwareFactoryPage.module.scss';
import styles from './FactoryEditorial.module.scss';

export const formatEditorialDate = (date: string) => new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long', timeZone: 'UTC',
}).format(new Date(date));

type FactorySection = typeof navigation[number][1];

export function EditorialNav({ section }: { section: FactorySection }) {
  return <div className={`${factoryStyles.page} ${factoryStyles.articleNavigation}`}>
    <FactoryNav active={section} />
  </div>;
}

export function EditorialArchive({ section, title, lead, children }: {
  section: Exclude<FactorySection, ''>; title: string; lead: string; children: ReactNode;
}) {
  const label = navigation.find(([, path]) => path === section)?.[0] ?? title;
  return <main>
    <EditorialNav section={section} />
    <Container padding="small" className={styles.archive}>
      <header className={archiveStyles['blog-header']}>
        <Breadcrumbs className={archiveStyles['archive-breadcrumbs']} items={[
          { label: 'Software Factory', href: factoryPath },
          { label, href: `${factoryPath}/${section}` },
          { label: title, isVisuallyHidden: true },
        ]} />
        <h1 className="text-align-left">{title}</h1>
        <p>{lead}</p>
      </header>
      {children}
    </Container>
  </main>;
}

export function EditorialCards({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <ul className={`${cardStyles.blogList} ${styles.cards} ${className}`.trimEnd()}>{children}</ul>;
}

export function EditorialCard({ title, href, date, summary, readingTime, image, imageAlt, action, headingLevel = 2, children }: {
  title: string; href: string; date?: string; summary: string; readingTime?: number;
  image?: BlogResponsiveImageContext; imageAlt?: string; action: string; headingLevel?: 2 | 3; children?: ReactNode;
}) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';

  return <li className={cardStyles.blogListItem}>
    <Card className={`${cardStyles['blog-card']} ${styles.card}`}>
      {image && <div className={cardStyles['blog-image-frame']}
        style={{ '--blog-image-aspect': `${image.width} / ${image.height}` } as CSSProperties}>
        <img className={cardStyles['blog-image']} src={image.src} srcSet={image.srcSet} sizes={image.sizes}
          width={image.width} height={image.height} alt={imageAlt ?? title} loading="lazy" decoding="async" />
      </div>}
      <div className={`${cardStyles['blog-card-body']} ${styles.cardBody}`}>
        <header className={cardStyles['blog-card-header']}>
          <Heading className={cardStyles['blog-card-title']}>
            {title}
          </Heading>
          {(date || readingTime !== undefined) && <div className={cardStyles['blog-card-meta']}>
            {date && <time dateTime={date}>{formatEditorialDate(date)}</time>}
            {readingTime !== undefined && <span>{date ? '• ' : ''}{readingTime} min read</span>}
          </div>}
        </header>
        <p className={cardStyles['blog-card-description']}>{summary}</p>
        {children}
        <Link className={`snap-link snap-read-more ${cardStyles['blog-card-read-more']} ${styles.cardAction}`}
          href={href} aria-label={`${action}: ${title}`}>{action} →</Link>
      </div>
    </Card>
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
    <EditorialNav section={section} />
    <Container as="article" padding="small" variant="wide"
      className={`${articleStyles['blog-post-page']} ${styles.record}`}>
      <Link className={styles.back} href={parent}>Back to {label}</Link>
      <header className={articleStyles['blog-post-header']}>
        <Breadcrumbs className={articleStyles['blog-post-breadcrumbs']} items={[
          { label: 'Software Factory', href: factoryPath },
          { label, href: parent },
          { label: title, isVisuallyHidden: true },
        ]} />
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
