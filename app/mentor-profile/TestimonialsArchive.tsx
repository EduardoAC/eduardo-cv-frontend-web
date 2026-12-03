'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { PublicTestimonial } from '@/lib/mentoring/testimonials';
import { trackMentor } from '@/lib/mentoring/analytics';
import styles from './ReviewsGrid.module.scss';

type Category = PublicTestimonial['categories'][number];
type Filter = Category | 'all';
type Item = { anchor: string; categories: readonly Category[]; content: ReactNode };
const batchSize = 6;
const labels: Record<Filter, string> = {
  all: 'All testimonials',
  'career-growth': 'Career growth',
  'technical-skills': 'Technical skills',
  interviews: 'Interviews',
  'engineering-leadership': 'Engineering leadership',
  'personal-growth': 'Personal growth',
};

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}
const browserHash = () => window.location.hash.slice(1);
const serverHash = () => null;

function focusCard(anchor: string) {
  const card = document.getElementById(anchor);
  card?.focus({ preventScroll: true });
  card?.scrollIntoView({ block: 'start' });
}

export default function TestimonialsArchive({ items }: { items: readonly Item[] }) {
  const hash = useSyncExternalStore(subscribe, browserHash, serverHash);
  const [selection, setSelection] = useState<{ hash: string | null; filter: Filter; limit: number }>({
    hash: null, filter: 'all', limit: batchSize,
  });
  const targetIndex = items.findIndex(item => item.anchor === hash);
  const targetLimit = Math.max(batchSize, Math.ceil((targetIndex + 1) / batchSize) * batchSize);
  const nextSelection = selection.hash === hash ? selection : { hash, filter: 'all' as const, limit: targetLimit };
  if (nextSelection !== selection) setSelection(nextSelection);
  const { filter, limit } = nextSelection;
  const enhanced = hash !== null;
  const matching = items.filter(item => filter === 'all' || item.categories.includes(filter));
  const visible = new Set((enhanced ? matching.slice(0, limit) : matching).map(item => item.anchor));
  const filters = (Object.keys(labels) as Filter[]).filter(key =>
    key === 'all' || items.some(item => item.categories.includes(key)));

  useEffect(() => {
    if (!hash || targetIndex < 0) return;
    focusCard(hash);
  }, [hash, targetIndex]);

  function show(limitTo: number) {
    const firstNew = matching[limit];
    setSelection({ hash, filter, limit: limitTo });
    if (firstNew) requestAnimationFrame(() => focusCard(firstNew.anchor));
  }

  function selectFilter(key: Filter) {
    if (key === filter) return;
    trackMentor({ name: 'mentor_testimonial_filter', value: key });
    setSelection({ hash, filter: key, limit: batchSize });
  }

  return (
    <>
      {enhanced && (
        <div className={styles.filters} role="group" aria-label="Filter testimonials">
          {filters.map(key => (
            <button type="button" aria-pressed={filter === key} key={key}
              onClick={() => selectFilter(key)}>
              {labels[key]}
            </button>
          ))}
        </div>
      )}
      {enhanced && (
        <p className={styles.count} role="status">
          {matching.length ? `Showing ${visible.size} of ${matching.length} testimonials` : 'No testimonials in this category.'}
        </p>
      )}
      <ul className={styles.archive} role="list">
        {items.map(({ anchor, content }) => (
          <li key={anchor} id={anchor} hidden={!visible.has(anchor)} tabIndex={-1}>{content}</li>
        ))}
      </ul>
      {enhanced && matching.length > limit && (
        <div className={styles.reveal}>
          <button type="button" onClick={() => {
            trackMentor({ name: 'mentor_testimonial_reveal', value: 'more' });
            show(limit + batchSize);
          }}>Show more testimonials</button>
          {matching.length > 2 * batchSize &&
            <button type="button" onClick={() => {
              trackMentor({ name: 'mentor_testimonial_reveal', value: 'all' });
              show(matching.length);
            }}>Show all testimonials</button>}
        </div>
      )}
    </>
  );
}
