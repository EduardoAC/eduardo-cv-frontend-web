'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { TestimonialPlatform } from '@/lib/mentoring/testimonials';
import { trackMentor, type MentorAction } from '@/lib/mentoring/analytics';
import { platformNames } from './data';
import styles from './ReviewsGrid.module.scss';

type Item = { anchor: string; platform: TestimonialPlatform; year: string | null; content: ReactNode };
type Selection = { hash: string | null; platform: TestimonialPlatform | null; year: string | null; limit: number };
const batchSize = 6;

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

// The analytics contract rejects any value outside its bounded list, so a cast cannot leak free text.
function track(name: MentorAction['name'], value: string) {
  trackMentor({ name, value } as MentorAction);
}

export default function TestimonialsArchive({ items }: { items: readonly Item[] }) {
  const hash = useSyncExternalStore(subscribe, browserHash, serverHash);
  const [selection, setSelection] = useState<Selection>({ hash: null, platform: null, year: null, limit: batchSize });
  const targetIndex = items.findIndex(item => item.anchor === hash);
  const targetLimit = Math.max(batchSize, Math.ceil((targetIndex + 1) / batchSize) * batchSize);
  // A permalink always opens on the full archive, revealed far enough to include its card.
  const current = selection.hash === hash ? selection : { hash, platform: null, year: null, limit: targetLimit };
  if (current !== selection) setSelection(current);
  const { platform, year, limit } = current;
  const enhanced = hash !== null;

  const matches = (item: Item, by: { platform: Selection['platform']; year: Selection['year'] }) =>
    (!by.platform || item.platform === by.platform) && (!by.year || item.year === by.year);
  const matching = items.filter(item => matches(item, { platform, year }));
  const visible = new Set((enhanced ? matching.slice(0, limit) : matching).map(item => item.anchor));
  const platforms = [...new Set(items.map(item => item.platform))];
  const years = [...new Set(items.flatMap(item => item.year ?? []))].sort().reverse();
  // Each option counts what it would show alongside the other filter.
  const platformCount = (key: Selection['platform']) => items.filter(item => matches(item, { platform: key, year })).length;
  const yearCount = (key: Selection['year']) => items.filter(item => matches(item, { platform, year: key })).length;

  useEffect(() => {
    if (!hash || targetIndex < 0) return;
    focusCard(hash);
  }, [hash, targetIndex]);

  function update(next: Partial<Selection>) {
    setSelection({ hash, platform, year, limit: batchSize, ...next });
  }

  function selectPlatform(key: Selection['platform']) {
    if (key === platform) return;
    track('mentor_testimonial_platform_filter', key === 'mentoring-club' ? 'mentoring_club' : key ?? 'all');
    update({ platform: key });
  }

  function selectYear(key: Selection['year']) {
    if (key === year) return;
    track('mentor_testimonial_year_filter', key ?? 'all');
    update({ year: key });
  }

  function reveal(method: 'more' | 'all') {
    const firstNew = matching[limit];
    trackMentor({ name: 'mentor_testimonial_reveal', value: method });
    update({ limit: method === 'all' ? matching.length : limit + batchSize });
    if (firstNew) requestAnimationFrame(() => focusCard(firstNew.anchor));
  }

  const status = matching.length
    ? `Showing ${visible.size} of ${matching.length} ${matching.length === 1 ? 'testimonial' : 'testimonials'}`
    : `No testimonials from ${platform ? platformNames[platform] : 'any platform'} in ${year}.`;

  return (
    <>
      {enhanced && (
        <div className={styles.controls}>
          <div className={styles.filterGroup} role="group" aria-labelledby="testimonial-platform-label">
            <span id="testimonial-platform-label" className={styles.filterLabel}>Platform</span>
            <div className={styles.filters}>
              {[null, ...platforms].map(key => (
                <button type="button" aria-pressed={platform === key} key={key ?? 'all'} onClick={() => selectPlatform(key)}
                  data-empty={platformCount(key) === 0 || undefined}>
                  {key ? platformNames[key] : 'All'} <span className={styles.optionCount}>{platformCount(key)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className={styles.filterGroup} role="group" aria-labelledby="testimonial-year-label">
            <span id="testimonial-year-label" className={styles.filterLabel}>Year</span>
            <div className={styles.filters}>
              {[null, ...years].map(key => (
                <button type="button" aria-pressed={year === key} key={key ?? 'all'} onClick={() => selectYear(key)}
                  data-empty={yearCount(key) === 0 || undefined}>
                  {key ?? 'All'} <span className={styles.optionCount}>{yearCount(key)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className={styles.summary}>
            <p className={styles.count} role="status">{status}</p>
            {(platform || year) && (
              <button type="button" className={styles.clear} onClick={() => update({ platform: null, year: null })}>
                Clear filters
              </button>
            )}
          </div>
        </div>
      )}
      <ul className={styles.archive} role="list">
        {items.map(({ anchor, content }) => (
          <li key={anchor} id={anchor} hidden={!visible.has(anchor)} tabIndex={-1}>{content}</li>
        ))}
      </ul>
      {enhanced && matching.length > limit && (
        <div className={styles.reveal}>
          <button type="button" onClick={() => reveal('more')}>Show more testimonials</button>
          {matching.length > limit + batchSize &&
            <button type="button" onClick={() => reveal('all')}>Show all testimonials</button>}
        </div>
      )}
    </>
  );
}
