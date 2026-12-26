import Link from 'next/link';
import type { BlogBreadcrumbItem } from '@/lib/blog/breadcrumbs';
import type { BlogPostMeta } from '@/lib/blog/markdown';
import type { ArchivePaginationData } from '@/lib/blog/pagination';
import type { BlogTopicDefinition, BlogTopicSubthemeGroup } from '@/lib/blog/topics';
import { getAppearanceById, talkPath } from '@/lib/speaker/appearances';
import { ArchivePagination } from './ArchivePagination';
import { BlogLayout } from './BlogLayout';
import { BlogList } from './BlogList';
import styles from './Blog.module.scss';

const relatedTalkIds: Record<string, readonly string[]> = {
  'testing-strategy': [
    'jsmonthly-london-july-2026',
    'building-payment-confidence-2026-02-26',
  ],
  'frontend-architecture': [
    'halfstack-vienna-2026',
    'aws-ug-uk-2026',
  ],
  'web-performance-reliability-security': [
    'react-alicante-2026',
    'cityjs-london-2026',
  ],
  'developer-experience': [
    'halfstack-london-2025',
    'jsmonthly-london-october-2024',
  ],
  'engineering-leadership': [
    'mentorship-at-scale',
  ],
};

interface BlogTopicPageProps {
  topic: BlogTopicDefinition;
  posts: ReadonlyArray<BlogPostMeta>;
  resultsSummary: string;
  pagination: ArchivePaginationData;
  showBottomPagination: boolean;
  subthemes: ReadonlyArray<BlogTopicSubthemeGroup>;
  structuredData: Record<string, unknown>;
  breadcrumbs: ReadonlyArray<BlogBreadcrumbItem>;
}

export function BlogTopicPage({
  topic,
  posts,
  resultsSummary,
  pagination,
  showBottomPagination,
  subthemes,
  structuredData,
  breadcrumbs,
}: Readonly<BlogTopicPageProps>) {
  const talks = pagination.currentPage === 1
    ? (relatedTalkIds[topic.slug] ?? []).map(getAppearanceById).filter((talk) => talk !== undefined)
    : [];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData),
        }}
      />

      <BlogLayout
        title={topic.name}
        description={topic.description}
        supportingText={topic.intro}
        resultsSummary={resultsSummary}
        topics={[]}
        tags={[]}
        pagination={pagination}
        breadcrumbs={breadcrumbs}
      >
        {subthemes.length > 0 && (
          <section className={styles['topic-subthemes']} aria-labelledby="topic-subthemes-heading">
            <div className={styles['topic-subthemes-header']}>
              <h2 id="topic-subthemes-heading" className="heading4">
                Sub-themes
              </h2>
            </div>
            <ul className={styles['topic-subtheme-grid']}>
              {subthemes.map((subtheme) => (
                <li key={subtheme.name} className={styles['topic-subtheme-card']}>
                  <h3 className={styles['topic-subtheme-title']}>{subtheme.name}</h3>
                  {subtheme.description && <p className={styles['topic-subtheme-description']}>{subtheme.description}</p>}
                  <p className={styles['topic-subtheme-count']}>
                    {subtheme.posts.length} post{subtheme.posts.length === 1 ? '' : 's'}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className={styles['topic-posts-section']} aria-labelledby="topic-posts-heading">
          <div className={styles['topic-posts-header']}>
            <h2 id="topic-posts-heading" className="heading4">
              All posts in this topic
            </h2>
          </div>
          <BlogList posts={posts} emptyMessage="No posts have been assigned to this topic yet." headingLevel={3} />
        </section>
        {showBottomPagination && (
          <div className={styles['archive-bottom-pagination']}>
            <ArchivePagination pagination={pagination} />
          </div>
        )}
        {talks.length > 0 && (
          <section className={styles['topic-subthemes']} aria-labelledby="topic-talks-heading">
            <h2 id="topic-talks-heading" className="heading4">
              {topic.slug === 'engineering-leadership' ? 'Related conversation' : 'Related talks'}
            </h2>
            <ul className={styles['topic-subtheme-grid']}>
              {talks.map((talk) => (
                <li key={talk.id} className={styles['topic-subtheme-card']}>
                  <h3 className={styles['topic-subtheme-title']}>
                    <Link href={talkPath(talk.slug)} prefetch={false}>{talk.seo?.title ?? talk.title}</Link>
                  </h3>
                  <p className={styles['topic-subtheme-description']}>{talk.premise}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </BlogLayout>
    </>
  );
}
