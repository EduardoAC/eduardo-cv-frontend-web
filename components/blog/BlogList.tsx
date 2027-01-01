import { Fragment, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import EagerImage from '@/components/EagerImage';
import { getMeaningfulTagHref } from '@/lib/blog/archive';
import type { BlogPostMeta, BlogResponsiveImageContext } from '@/lib/blog/markdown';
import Card from '../content/Card';
import Tag from '../content/Tag';
import card from '../content/EditorialCard.module.scss';
import styles from './BlogList.module.scss';

interface BlogListProps {
  posts: ReadonlyArray<BlogPostMeta>;
  emptyMessage?: string;
  interstitial?: ReactNode;
  interstitialAfter?: number;
  // Card titles sit one level below the list's own heading; archives use h2, nested lists h3.
  headingLevel?: 2 | 3;
}

const getImageContext = (post: BlogPostMeta): BlogResponsiveImageContext | null => post.coverImage?.contexts.card ?? null;

const getImageFrameStyle = (post: BlogPostMeta): CSSProperties | undefined => {
  const cardImage = getImageContext(post);
  const imageWidth = cardImage?.width ?? post.imageWidth;
  const imageHeight = cardImage?.height ?? post.imageHeight;

  if (!imageWidth || !imageHeight) {
    return undefined;
  }

  return {
    '--blog-image-aspect': `${imageWidth} / ${imageHeight}`,
  } as CSSProperties;
};

function BlogListItem({ post, isFirst, headingLevel }: { post: BlogPostMeta; isFirst: boolean; headingLevel: 2 | 3 }) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  const articleHref = `/blog/${post.slug}`;
  const tagLinks = post.tags.map((tag) => ({
    tag,
    href: getMeaningfulTagHref(tag) ?? undefined,
  }));
  const cardImage = getImageContext(post);
  const CardImage = isFirst ? EagerImage : 'img';

  return (
    <Card className={card.card}>
      {(cardImage || post.image) && (
        <Link className={`snap-link ${card.coverLink}`} href={articleHref} aria-label={`Read blog post: ${post.title}`}>
          <div className={styles['blog-image-frame']} style={getImageFrameStyle(post)}>
            {/* EagerImage keeps the first card's preload hint out of the RSC payload. */}
            <CardImage
              src={cardImage?.src ?? post.image}
              alt={post.imageAlt ?? post.title}
              className={styles['blog-image']}
              // The first card is usually on screen when an archive page opens.
              loading={isFirst ? 'eager' : 'lazy'}
              decoding="async"
              width={cardImage?.width ?? post.imageWidth}
              height={cardImage?.height ?? post.imageHeight}
              srcSet={cardImage?.srcSet}
              sizes={cardImage?.sizes}
            />
          </div>
        </Link>
      )}

      <div className={card.body}>
        <header className={card.header}>
          <Heading className={card.title}>
            <Link className={`snap-link ${card.titleLink}`} href={articleHref}>
              {post.title}
            </Link>
          </Heading>

          <div className={card.meta}>
            <time dateTime={post.date}>
              {new Date(post.date).toLocaleDateString('en-GB', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </time>
            <span>• {post.readingTime} min read</span>
          </div>
        </header>

        <p className={card.description}>{post.summary ?? post.description}</p>

        <div className={card.footer}>
          <Link className={`snap-link snap-read-more ${card.readMore}`} href={articleHref}>
            Read article
          </Link>

          <div className={styles['blog-tags']}>
            {tagLinks.map(({ tag, href }) => (
              <Tag
                key={tag}
                href={href}
                ariaLabel={href ? `Browse articles tagged ${tag}` : undefined}
              >
                {tag}
              </Tag>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

export function BlogList({
  posts,
  emptyMessage = 'No posts found.',
  interstitial,
  interstitialAfter = 4,
  headingLevel = 2,
}: Readonly<BlogListProps>) {
  const showInlineInterstitial = Boolean(interstitial) && posts.length > interstitialAfter;
  const showFallbackInterstitial = Boolean(interstitial) && posts.length > 0 && !showInlineInterstitial;

  return (
    <section aria-label="Blog posts list">
      {posts.length === 0 ? (
        <p>{emptyMessage}</p>
      ) : (
        <ul className={`${styles.blogList} ${card.typography}`}>
          {posts.map((post, index) => (
            <Fragment key={post.slug}>
              <li className={styles.blogListItem}>
                <BlogListItem post={post} isFirst={index === 0} headingLevel={headingLevel} />
              </li>
              {showInlineInterstitial && index === interstitialAfter - 1 && (
                <li className={styles.blogListItem}>
                  {interstitial}
                </li>
              )}
            </Fragment>
          ))}
        </ul>
      )}
      {showFallbackInterstitial && (
        <div className={styles.blogListSecondaryCta}>
          {interstitial}
        </div>
      )}
    </section>
  );
}
