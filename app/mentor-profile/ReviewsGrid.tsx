import React, { useId } from 'react';
import Image from 'next/image';
import type { PublicTestimonial } from '@/lib/mentoring/testimonials';
import styles from './ReviewsGrid.module.scss';

interface ReviewsGridProps {
  reviews: PublicTestimonial[];
  initialCount?: number;
}

function ReviewerAvatar({ name, portrait }: PublicTestimonial['author']) {
  if (portrait) {
    return <Image {...portrait} alt="" sizes="56px" loading="lazy" className={styles.avatar} />;
  }

  const parts = name.trim().split(/\s+/);
  const initials = [parts[0], parts.length > 1 ? parts[parts.length - 1] : undefined]
    .map(part => Array.from(part ?? '')[0] ?? '').join('').toUpperCase();

  return <span aria-hidden="true" className={`${styles.avatar} ${styles.avatarFallback}`}>{initials}</span>;
}

function Stars({ rating }: { rating: number }) {
  return (
    <div style={{ display: 'flex', gap: 2, marginTop: 4, marginBottom: 4 }}>
      {[...Array(5)].map((_, i) => (
        <svg
          key={i}
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill={i < rating ? '#FFD700' : 'none'}
          stroke="#FFD700"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ marginRight: 2 }}
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </div>
  );
}

export default function ReviewsGrid({ reviews, initialCount = 3 }: ReviewsGridProps) {
  const hasMore = reviews.length > initialCount;
  const toggleId = useId();
  return (
    <div className={styles.reviewsGridWrapper}>
      <input type="checkbox" id={toggleId} className={styles.toggleCheckbox} />
      <div className={styles.gridWrapper}>
        <div className={`snap-grid ${styles.grid}`}> 
          {reviews.map((review, idx) => (
            <div
              className={
                idx < initialCount
                  ? `snap-col snap-col-sm-6 snap-col-md-4 snap-col-lg-3 ${styles.card}`
                  : `snap-col snap-col-sm-6 snap-col-md-4 snap-col-lg-3 ${styles.card} ${styles.hiddenReview}`
              }
              id={review.anchor}
              key={review.id}
            >
              <div className={styles.avatarRow}>
                <ReviewerAvatar {...review.author} />
                <div>
                  <div className={styles.name}>{review.author.name}</div>
                  <div className={styles.title}>{review.author.role}</div>
                  {review.date && <time className={styles.date} dateTime={review.date.iso}>{review.date.label}</time>}
                </div>
              </div>
              <div className={styles.text}>{review.text}</div>
              {review.rating && (
                <Stars rating={review.rating.value} />
              )}
              {review.originalTags.length > 0 && (
                <div className={styles.badges}>
                  {review.originalTags.map((badge, i) => (
                    <span className={styles.badge} key={i}>{badge}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      {hasMore && (
        <label htmlFor={toggleId} className={`${styles.seeMoreBtn} text-align-center`}>
          <span className={styles.showMoreText}>See more</span>
          <span className={styles.showLessText}>See less</span>
        </label>
      )}
    </div>
  );
} 
