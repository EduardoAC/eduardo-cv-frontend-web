'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import styles from './MyExperience.module.scss';

type View = 'full' | 'short';

const VIEWS: { view: View; label: string }[] = [
  { view: 'full', label: 'Full' },
  { view: 'short', label: 'Short' },
];

// The view lives in the address (`?view=short`), so it survives reloads and can be shared.
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

const currentView = (): View => (new URLSearchParams(window.location.search).get('view') === 'short' ? 'short' : 'full');

// The exported HTML is always the full view.
const exportedView = (): View => 'full';

function chooseView(next: View) {
  const url = new URL(window.location.href);
  if (next === 'short') url.searchParams.set('view', 'short');
  else url.searchParams.delete('view');
  window.history.replaceState(window.history.state, '', url);
  listeners.forEach((listener) => listener());
}

// One choice for the whole page.
export default function ViewSwitch() {
  const groupRef = useRef<HTMLDivElement>(null);
  const view = useSyncExternalStore(subscribe, currentView, exportedView);

  useEffect(() => {
    const main = groupRef.current?.closest('main');
    if (main) main.dataset.view = view;
  }, [view]);

  return (
    <div ref={groupRef} className={styles.view_switch} role="group" aria-labelledby="view-switch-label">
      <span id="view-switch-label" className={styles.view_switch_label}>
        Detail
      </span>
      {VIEWS.map(({ view: option, label }) => (
        <button key={option} type="button" aria-pressed={view === option} onClick={() => chooseView(option)}>
          {label}
        </button>
      ))}
    </div>
  );
}
