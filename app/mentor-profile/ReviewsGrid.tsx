import Image from 'next/image';
import { Fragment } from 'react';
import type { PublicTestimonial } from '@/lib/mentoring/testimonials';
import TestimonialsArchive from './TestimonialsArchive';
import { platformNames } from './data';
import styles from './ReviewsGrid.module.scss';

function ReviewerAvatar({ name, portrait }: PublicTestimonial['author']) {
  if (portrait) {
    return <Image src={portrait.src} width={portrait.width} height={portrait.height}
      alt="" sizes="56px" loading="lazy" className={styles.avatar} />;
  }

  const parts = name.trim().split(/\s+/);
  const initials = [parts[0], parts.length > 1 ? parts[parts.length - 1] : undefined]
    .map(part => Array.from(part ?? '')[0] ?? '').join('').toUpperCase();

  return <span aria-hidden="true" className={`${styles.avatar} ${styles.avatarFallback}`}>{initials}</span>;
}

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

function ReviewCard({ review }: { review: PublicTestimonial }) {
  const { author, date, originalTags, rating, source } = review;
  const platform = platformNames[source.platform];
  return (
    <article className={styles.card} aria-labelledby={review.anchor + '-name'}>
      <header className={styles.author}>
        <ReviewerAvatar {...author} />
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
        <a href={'#' + review.anchor} aria-label={'Link to testimonial by ' + author.name}>Permalink</a>
      </footer>
    </article>
  );
}

export default function ReviewsGrid({ reviews }: { reviews: readonly PublicTestimonial[] }) {
  const ordered = [...reviews].sort((left, right) =>
    (right.date?.iso ?? '').localeCompare(left.date?.iso ?? '') || left.id.localeCompare(right.id));
  return <TestimonialsArchive items={ordered.map(review => ({
    anchor: review.anchor, categories: review.categories, content: <ReviewCard review={review} />,
  }))} />;
}
