'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { useBrowserControls } from './useBrowserControls';
import styles from './Speaker.module.scss';

type Option = { key: string; label: string };
type Group = { year: string; rows: { id: string; topic: string; format: string; content: ReactNode }[] };
type Props = { groups: Group[]; topics: Option[]; formats: Option[] };

const filterChange = 'speaker-filter-change';
const getSearch = () => window.location.search;
const getServerSearch = () => '';
function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(filterChange, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(filterChange, onChange);
  };
}

function selectedOption(search: URLSearchParams, name: string, options: Option[]) {
  const value = search.get(name);
  return options.some(({ key }) => key === value) ? value! : '';
}

function changeFilter(name?: string, value?: string) {
  const url = new URL(window.location.href);
  if (name && value) url.searchParams.set(name, value);
  else if (name) url.searchParams.delete(name);
  else {
    url.searchParams.delete('topic');
    url.searchParams.delete('format');
  }
  window.history.pushState(null, '', url);
  window.dispatchEvent(new Event(filterChange));
}

export function SpeakerArchive({ groups, topics, formats }: Props) {
  const { ready } = useBrowserControls();
  const search = new URLSearchParams(useSyncExternalStore(subscribe, getSearch, getServerSearch));
  const topic = selectedOption(search, 'topic', topics);
  const format = selectedOption(search, 'format', formats);
  const visible = groups.map(({ year, rows }) => ({
    year,
    rows: rows.filter((row) => (!topic || row.topic === topic) && (!format || row.format === format)),
  })).filter(({ rows }) => rows.length > 0);
  const count = visible.reduce((total, { rows }) => total + rows.length, 0);

  return (
    <>
      <div className={styles.filters}>
        <div className={styles.filterField}>
          <label htmlFor="speaker-topic">Topic</label>
          <select id="speaker-topic" value={topic} disabled={!ready} onChange={(event) => changeFilter('topic', event.target.value)}>
            <option value="">All topics</option>
            {topics.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        <div className={styles.filterField}>
          <label htmlFor="speaker-format">Format</label>
          <select id="speaker-format" value={format} disabled={!ready} onChange={(event) => changeFilter('format', event.target.value)}>
            <option value="">All formats</option>
            {formats.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        <button type="button" className={styles.resetFilter} disabled={!topic && !format} onClick={() => changeFilter()}>
          Clear filters
        </button>
      </div>
      <p className={styles.filterStatus} role="status">{count ? `${count} ${count === 1 ? 'appearance' : 'appearances'}` : 'No appearances match both filters.'}</p>
      {visible.map(({ year, rows }) => (
        <section key={year} className={styles.year} aria-labelledby={`speaker-${year}`}>
          <h3 id={`speaker-${year}`}>{year === 'undated' ? 'Undated' : year}</h3>
          <ul>{rows.map(({ id, content }) => <li key={id}>{content}</li>)}</ul>
        </section>
      ))}
    </>
  );
}
