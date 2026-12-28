'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { TestimonialPlatform } from '@/lib/mentoring/testimonials';
import { trackMentor, type MentorAction } from '@/lib/mentoring/analytics';
import { platformNames } from './data';
import styles from './ReviewsGrid.module.scss';

type Item = { anchor: string; platform: TestimonialPlatform; year: string | null; content: ReactNode };
// `from` and `to` are inclusive years; null leaves that end of the range open.
type Range = { from: string | null; to: string | null };
type Selection = Range & { hash: string | null; platform: TestimonialPlatform | null; limit: number };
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
  const [selection, setSelection] = useState<Selection>({ hash: null, platform: null, from: null, to: null, limit: batchSize });
  const targetIndex = items.findIndex(item => item.anchor === hash);
  const targetLimit = Math.max(batchSize, Math.ceil((targetIndex + 1) / batchSize) * batchSize);
  // A permalink always opens on the full archive, revealed far enough to include its card.
  const current = selection.hash === hash ? selection : { hash, platform: null, from: null, to: null, limit: targetLimit };
  if (current !== selection) setSelection(current);
  const { platform, from, to, limit } = current;
  const enhanced = hash !== null;

  const years = [...new Set(items.flatMap(item => item.year ?? []))].sort();
  const [first, last] = [years[0], years[years.length - 1]];
  const inRange = (item: Item) => (!from && !to) || (item.year !== null
    && (!from || item.year >= from) && (!to || item.year <= to));
  const matches = (item: Item, by: Selection['platform']) => (!by || item.platform === by) && inRange(item);
  const matching = items.filter(item => matches(item, platform));
  const visible = new Set((enhanced ? matching.slice(0, limit) : matching).map(item => item.anchor));
  const platforms = [...new Set(items.map(item => item.platform))];
  // Each platform option counts what it would show within the chosen years.
  const platformCount = (key: Selection['platform']) => items.filter(item => matches(item, key)).length;
  const filtered = Boolean(platform || from || to);

  useEffect(() => {
    if (!hash || targetIndex < 0) return;
    focusCard(hash);
  }, [hash, targetIndex]);

  function update(next: Partial<Selection>) {
    setSelection({ hash, platform, from, to, limit: batchSize, ...next });
  }

  function selectPlatform(key: Selection['platform']) {
    if (key === platform) return;
    track('mentor_testimonial_platform_filter', key === 'mentoring-club' ? 'mentoring_club' : key ?? 'all');
    update({ platform: key });
  }

  // Picking the first or last year reopens that end. Moving one end past the other carries it along.
  function selectYears(end: keyof Range, value: string) {
    const next = { from, to, [end]: value === (end === 'from' ? first : last) ? null : value };
    if (end === 'from' && next.from && next.to && next.to < next.from) next.to = next.from;
    if (end === 'to' && next.from && next.to && next.from > next.to) next.from = next.to;
    if (next.from === from && next.to === to) return;
    track('mentor_testimonial_year_filter', next.from || next.to ? value : 'all');
    update(next);
  }

  function reveal(method: 'more' | 'all') {
    const firstNew = matching[limit];
    trackMentor({ name: 'mentor_testimonial_reveal', value: method });
    update({ limit: method === 'all' ? matching.length : limit + batchSize });
    if (firstNew) requestAnimationFrame(() => focusCard(firstNew.anchor));
  }

  const status = matching.length
    ? `Showing ${visible.size} of ${matching.length} ${matching.length === 1 ? 'testimonial' : 'testimonials'}`
    : `No testimonials from ${platform ? platformNames[platform] : 'any platform'} `
      + (from === to ? `in ${from ?? first}.` : `between ${from ?? first} and ${to ?? last}.`);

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
          <div className={styles.filterGroup} role="group" aria-labelledby="testimonial-years-label">
            <span id="testimonial-years-label" className={styles.filterLabel}>Years</span>
            <div className={styles.range}>
              <select aria-label="From year" value={from ?? first} onChange={event => selectYears('from', event.target.value)}>
                {years.map(key => <option key={key} value={key}>{key}</option>)}
              </select>
              <span aria-hidden="true">to</span>
              <select aria-label="To year" value={to ?? last} onChange={event => selectYears('to', event.target.value)}>
                {years.map(key => <option key={key} value={key}>{key}</option>)}
              </select>
            </div>
          </div>
          <div className={styles.summary}>
            <p className={styles.count} role="status">{status}</p>
            {filtered && (
              <button type="button" className={styles.clear} onClick={() => update({ platform: null, from: null, to: null })}>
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
