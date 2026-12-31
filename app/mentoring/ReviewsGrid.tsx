import { Fragment } from 'react';
import type { PublicTestimonial } from '@/lib/mentoring/testimonials';
import { getSiteImageProps } from '@/components/SiteImage';
import ReviewerAvatar, { type AvatarImage } from './ReviewerAvatar';
import TestimonialsArchive from './TestimonialsArchive';
import { platformNames } from './data';
import styles from './ReviewsGrid.module.scss';

function ReviewText({ text, languages }: Pick<PublicTestimonial, 'text' | 'languages'>) {
  if (!text.trim()) return null;
  const parts = text.split(/(\n\s*\n)/);
  return (
    <blockquote className={styles.quote}>
      {languages?.length === (parts.length + 1) / 2
        ? parts.map((part, i) => i % 2 === 0
          ? <span key={i} lang={languages[i / 2]}>{part}</span>
          : <Fragment key={i}>{part}</Fragment>)
        : text}
    </blockquote>
  );
}

function avatarImage({ portrait, legacyAvatar }: PublicTestimonial['author']): AvatarImage | undefined {
  const src = portrait?.src ?? legacyAvatar;
  if (!src) return undefined;
  const width = portrait?.width ?? 56;
  const height = portrait?.height ?? 56;
  const image = getSiteImageProps({ src, width, height, alt: '', sizes: '52px', unoptimized: !portrait });
  return { src: image.src, width, height, external: !portrait };
}

function ReviewCard({ review }: { review: PublicTestimonial }) {
  const { author, date, originalTags, rating, source } = review;
  const platform = platformNames[source.platform];
  return (
    <article className={styles.card} aria-labelledby={review.anchor + '-name'}>
      <header className={styles.author}>
        <ReviewerAvatar name={author.name} image={avatarImage(author)} />
        <div>
          <h3 id={review.anchor + '-name'}>{author.name}</h3>
          {author.role && <p>{author.role}</p>}
        </div>
      </header>
      <ReviewText text={review.text} languages={review.languages} />
      {rating && (
        <p className={styles.rating}>
          <span className={styles.srOnly}>{rating.value} out of {rating.scale}</span>
          <span aria-hidden="true">{'★'.repeat(rating.value)}{'☆'.repeat(rating.scale - rating.value)}</span>
        </p>
      )}
      {originalTags.length > 0 && (
        <ul className={styles.tags} aria-label="Original review tags">
          {originalTags.map((tag, index) => <li key={tag + index}>{tag}</li>)}
        </ul>
      )}
      <footer className={styles.source}>
        {source.link
          ? <a href={source.link.href}>{source.link.kind === 'review' ? 'Read the review on ' : 'View profile on '}{platform}</a>
          : <span>{platform}</span>}
        {date && <><span aria-hidden="true">·</span><time dateTime={date.iso}>{date.label}</time></>}
        <a href={'#' + review.anchor} aria-label={'Permalink to the testimonial by ' + author.name}>Permalink</a>
      </footer>
    </article>
  );
}

export default function ReviewsGrid({ reviews }: { reviews: readonly PublicTestimonial[] }) {
  const ordered = [...reviews].sort((left, right) =>
    (right.date?.iso ?? '').localeCompare(left.date?.iso ?? '') || left.id.localeCompare(right.id));
  return <TestimonialsArchive items={ordered.map(review => ({
    anchor: review.anchor,
    platform: review.source.platform,
    year: review.date?.iso.slice(0, 4) ?? null,
    content: <ReviewCard review={review} />,
  }))} />;
}
