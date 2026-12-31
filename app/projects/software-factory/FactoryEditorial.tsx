import type { ReactNode } from 'react';
import Link from 'next/link';
import Card from '@/components/content/Card';
import type { BlogResponsiveImageContext } from '@/lib/blog/markdown';
import { factoryPath, navigation } from '@/lib/factory/evolution';
import { FactoryNavigation, type FactoryBreadcrumbItem } from './FactorySections';
import styles from './FactoryEditorial.module.scss';
// Card styles load after the section reset so card typography wins at equal specificity.
import editorialCard from '@/components/content/EditorialCard.module.scss';
import topicCard from '@/components/content/TopicCard.module.scss';
import FactoryImage, { type FactoryImageSource } from './FactoryImage';

// The card context also lists every variant; the client image needs only these.
// Its sizes describe a Blog archive card, so a Factory grid passes its own.
export const factoryImageSource = (image: BlogResponsiveImageContext, sizes = image.sizes): FactoryImageSource =>
  ({ src: image.src, srcSet: image.srcSet, sizes, width: image.width, height: image.height });

// Image slots measured from 320 to 1920 px. Update them with the grid styles.
export const factoryImageSizes = {
  // Overview lesson cards: one column, two from 768 px, three from 1024 px.
  lessons: '(min-width: 1232px) 322px, (min-width: 1024px) calc(33vw - 80px), (min-width: 768px) calc(50vw - 75px), calc(100vw - 75px)',
  // Learning archive cards: one column, two from 768 px.
  learning: '(min-width: 1232px) 522px, (min-width: 768px) calc(50vw - 82px), calc(100vw - 80px)',
  // Overview case study image: beside the text from 768 px.
  story: '(min-width: 1232px) 492px, (min-width: 768px) 40vw, calc(100vw - 75px)',
};

export const formatEditorialDate = (date: string) => new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long', timeZone: 'UTC',
}).format(new Date(date));

type FactorySection = typeof navigation[number][1];

export function EditorialNav({ section, items }: {
  section: FactorySection; items: readonly FactoryBreadcrumbItem[];
}) {
  return <FactoryNavigation active={section} items={items} />;
}

export function EditorialArchive({ section, title, lead, children }: {
  section: Exclude<FactorySection, ''>; title: string; lead: string; children: ReactNode;
}) {
  const label = navigation.find(([, path]) => path === section)?.[0] ?? title;
  return <main>
    <div className={styles.container}>
      <EditorialNav section={section} items={[
        { label: 'Projects', href: '/projects' },
        { label: 'Software Factory', href: factoryPath },
        { label },
      ]} />
      <header className={styles.heading}>
        <h1 className="text-align-left">{title}</h1>
        <p>{lead}</p>
      </header>
      {children}
    </div>
  </main>;
}

export function EditorialCards({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <ul className={`${styles.cards} ${className}`.trimEnd()}>{children}</ul>;
}

export function EditorialCard({ title, href, date, summary, readingTime, image, imageSizes, imageFallbackSrc, imageAlt, action, headingLevel = 2, reference, children }: {
  title: string; href: string; date?: string; summary: string; readingTime?: number;
  image?: BlogResponsiveImageContext; imageSizes?: string; imageFallbackSrc?: string; imageAlt?: string; action: string; headingLevel?: 2 | 3; reference?: 'article' | 'topic'; children?: ReactNode;
}) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';

  if (reference === 'topic') {
    return <li className={styles.cardItem}>
      <Card className={`${topicCard.card} ${styles.referenceCard}`}>
        <Heading className={topicCard.title}>{title}</Heading>
        <p>{summary}</p>
        {children}
        <Link className={`snap-link snap-read-more ${topicCard.cta}`} href={href}
          aria-label={`${action}: ${title}`}>{action}</Link>
      </Card>
    </li>;
  }

  if (reference === 'article') {
    return <li className={styles.cardItem}>
      <Card className={`${editorialCard.card} ${editorialCard.typography} ${styles.referenceCard}`}>
        {(image || imageFallbackSrc) && <FactoryImage image={image && factoryImageSource(image, imageSizes)} fallbackSrc={imageFallbackSrc}
          alt={imageAlt ?? title} className={styles.cardImage} />}
        <div className={`${editorialCard.body} ${styles.referenceBody}`}>
          <header className={editorialCard.header}>
            <Heading className={editorialCard.title}>{title}</Heading>
            {(date || readingTime !== undefined) && <div className={editorialCard.meta}>
              {date && <time dateTime={date}>{formatEditorialDate(date)}</time>}
              {readingTime !== undefined && <span>{date && '• '}{readingTime} min read</span>}
            </div>}
          </header>
          <p className={editorialCard.description}>{summary}</p>
          {children}
          <Link className={`snap-link snap-read-more ${editorialCard.readMore}`} href={href}
            aria-label={`${action}: ${title}`}>{action}</Link>
        </div>
      </Card>
    </li>;
  }

  return <li className={styles.cardItem}>
    <article className={styles.card}>
      {(image || imageFallbackSrc) && <FactoryImage image={image && factoryImageSource(image, imageSizes)} fallbackSrc={imageFallbackSrc} alt={imageAlt ?? title} className={styles.cardImage} />}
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

export function EditorialRecord({ section, title, lead, meta, children }: {
  section: Exclude<FactorySection, ''>; title: string; lead: string; meta?: ReactNode; children: ReactNode;
}) {
  const label = navigation.find(([, path]) => path === section)?.[0] ?? title;
  const parent = factoryPath + '/' + section;
  return <main>
    <article className={`${styles.container} ${styles.record}`}>
      <EditorialNav section={section} items={[
        { label: 'Projects', href: '/projects' },
        { label: 'Software Factory', href: factoryPath },
        { label, href: parent },
        { label: title },
      ]} />
      <header className={styles.recordHeading}>
        <h1>{title}</h1>
        <p>{lead}</p>
        {meta && <div className={styles.recordMeta}>{meta}</div>}
      </header>
      {children}
    </article>
  </main>;
}
