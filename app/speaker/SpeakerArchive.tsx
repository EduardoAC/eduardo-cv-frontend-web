'use client';

import { Fragment, useState, type ReactNode } from 'react';
import { useBrowserControls } from './useBrowserControls';
import styles from './Speaker.module.scss';

type ArchiveGroup = {
  year: string;
  rows: { id: string; topic: string; content: ReactNode }[];
};

export function SpeakerArchive({ groups, topics }: {
  groups: ArchiveGroup[];
  topics: { key: string; label: string }[];
}) {
  const { ready } = useBrowserControls();
  const [selected, setSelected] = useState<string | null>(null);
  const visibleGroups = selected === null ? groups : groups
    .map(({ year, rows }) => ({ year, rows: rows.filter(({ topic }) => topic === selected) }))
    .filter(({ rows }) => rows.length > 0);
  const count = visibleGroups.reduce((total, { rows }) => total + rows.length, 0);
  const overflow = topics.slice(3);
  const all = { key: null, label: 'All talks' };
  const renderTag = ({ key, label }: { key: string | null; label: string }) => (
    <button key={key ?? ''} type="button" className="snap-tag" aria-pressed={selected === key} onClick={() => setSelected(key)}>
      {label}
    </button>
  );

  return (
    <>
      {ready && topics.length > 1 && (
        <section className={styles.filterPanel} aria-labelledby="speaker-topic-filter">
          <h3 id="speaker-topic-filter">Filter by topic</h3>
          <div role="group" aria-labelledby="speaker-topic-filter">
            <div className={`${styles.filterTags} ${styles.desktopFilters}`}>{[all, ...topics].map(renderTag)}</div>
            <div className={styles.mobileFilters}>
              <div className={styles.filterTags}>{[all, ...topics.slice(0, 3)].map(renderTag)}</div>
              {overflow.length > 0 && (
                <details className={styles.filterDisclosure}>
                  <summary className={styles.filterSummary}>
                    Show {overflow.length} more {overflow.length === 1 ? 'topic' : 'topics'}
                  </summary>
                  <div className={styles.filterTags}>{overflow.map(renderTag)}</div>
                </details>
              )}
            </div>
          </div>
          <p className={styles.filterStatus} role="status">{count} {count === 1 ? 'talk' : 'talks'}</p>
        </section>
      )}
      {visibleGroups.map(({ year, rows }) => (
        <section key={year} className={styles.year} aria-labelledby={`speaker-${year}`}>
          <h3 id={`speaker-${year}`}>{year === 'undated' ? 'Other talks' : year}</h3>
          <ul>{rows.map(({ id, content }) => <Fragment key={id}>{content}</Fragment>)}</ul>
        </section>
      ))}
    </>
  );
}
