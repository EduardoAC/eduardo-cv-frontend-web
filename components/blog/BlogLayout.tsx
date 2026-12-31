import React from 'react';
import Link from 'next/link';
import type { BlogBreadcrumbItem } from '@/lib/blog/breadcrumbs';
import Container from '@/components/layout/Container';
import type { MeaningfulTagArchiveSummary } from '@/lib/blog/archive';
import type { ArchivePaginationData } from '@/lib/blog/pagination';
import type { BlogTopicSummary } from '@/lib/blog/topics';
import Tag from '../content/Tag';
import { ArchivePagination } from './ArchivePagination';
import Breadcrumbs from '@/components/content/Breadcrumbs';
import { TopicHubGrid } from './TopicHubGrid';
import styles from './Blog.module.scss';

interface BlogLayoutProps {
  children: React.ReactNode;
  title: string;
  description: string;
  supportingText?: string;
  resultsSummary: string;
  topics?: ReadonlyArray<BlogTopicSummary>;
  currentTag?: string;
  tags: ReadonlyArray<MeaningfulTagArchiveSummary>;
  pagination: ArchivePaginationData;
  breadcrumbs: ReadonlyArray<BlogBreadcrumbItem>;
}

export function BlogLayout({
  children,
  title,
  description,
  supportingText,
  resultsSummary,
  topics = [],
  currentTag,
  pagination,
  tags,
  breadcrumbs,
}: BlogLayoutProps) {
  const topTags = tags.slice(0, 3);
  const currentTagEntry = currentTag ? tags.find((tag) => tag.tag === currentTag) : undefined;
  const visibleTagEntries = currentTagEntry && !topTags.some((tag) => tag.slug === currentTagEntry.slug)
    ? [...topTags, currentTagEntry]
    : topTags;
  const visibleTagSlugs = new Set(visibleTagEntries.map((tag) => tag.slug));
  const overflowTags = tags.filter((tag) => !visibleTagSlugs.has(tag.slug));

  const renderTag = (tag: MeaningfulTagArchiveSummary) => (
    <Tag
      key={tag.slug}
      href={`/blog/tag/${tag.slug}`}
      ariaLabel={`Browse ${tag.count} articles tagged ${tag.tag}`}
      className={currentTag === tag.tag ? styles['archive-tag-active'] : ''}
    >
      {`${tag.tag} (${tag.count})`}
    </Tag>
  );

  // The whole archive, heading included, is the page's main landmark.
  return (
    <Container as="main" variant="default" padding="small" className={styles['blog-layout']}>
      <header className={`${styles['blog-header']}`}>
        <Breadcrumbs items={breadcrumbs} className={styles['archive-breadcrumbs']} />
        <h1 className="text-align-left">
          {title}
        </h1>
        <p>
          {description}
        </p>
        {supportingText && <p>{supportingText}</p>}
      </header>

      <div className={styles['blog-navigation']}>
        {topics.length > 0 && <TopicHubGrid topics={topics} />}

        {tags.length > 0 && (
          <section className={styles['archive-tags-panel']} aria-label="Browse blog tags">
            <div className={styles['archive-tags-header']}>
              <h2 className="heading4">Explore by tag</h2>
              {currentTag && (
                <Link className={`snap-link snap-read-more ${styles['archive-inline-link']}`} href="/blog">
                  View all posts
                </Link>
              )}
            </div>
            <div className={`${styles['archive-tag-list']} ${styles['archive-tag-list-desktop']}`}>
              {tags.map(renderTag)}
            </div>
            <div className={`${styles['archive-tag-list']} ${styles['archive-tag-list-mobile']}`}>
              {visibleTagEntries.map(renderTag)}
            </div>
            {overflowTags.length > 0 && (
              <details className={styles['archive-tag-disclosure']}>
                <summary className={styles['archive-tag-summary']}>
                  {`Show ${overflowTags.length} more topic${overflowTags.length === 1 ? '' : 's'}`}
                </summary>
                <div className={`${styles['archive-tag-list']} ${styles['archive-tag-list-overflow']}`}>
                  {overflowTags.map(renderTag)}
                </div>
              </details>
            )}
          </section>
        )}

        <div className={styles['archive-top-pagination']}>
          <ArchivePagination
            pagination={pagination}
            summary={resultsSummary}
            ariaLabel="Article archive overview and pagination"
          />
        </div>
      </div>

      <div>{children}</div>
    </Container>
  );
};
