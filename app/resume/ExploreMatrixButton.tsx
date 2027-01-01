'use client';

import { type ComponentType, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { MatrixExperienceProps } from './matrix/types';
import styles from './MyExperience.module.scss';

// The experiment lives in the address (`?explore=thematrix`), so Back leaves it and a link can open it.
const PARAM = 'explore';
const VALUE = 'thematrix';

type Mode = 'unmounted' | 'closed' | 'open';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

const currentMode = (): Mode => (new URLSearchParams(window.location.search).get(PARAM) === VALUE ? 'open' : 'closed');

// The exported HTML has no button: without JavaScript it could do nothing.
const exportedMode = (): Mode => 'unmounted';

const notify = () => listeners.forEach((listener) => listener());

type Restore = () => void;

// Both chunks are requested only here, after the visitor asks for the mode. Nothing in this file
// imports them statically or preloads them, so the Resume page ships without them.
const loadSandfall = () => import(/* webpackChunkName: "resume-sandfall" */ './sandfall/sandfall');
const loadMatrix = () => import(/* webpackChunkName: "resume-matrix" */ './matrix/MatrixExperience');

export default function ExploreMatrixButton() {
  const mode = useSyncExternalStore(subscribe, currentMode, exportedMode);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // Whether this page added the history entry, so leaving can go Back instead of leaving a stale entry.
  const pushedRef = useRef(false);
  const restoreRef = useRef<Restore | null>(null);
  const [Experience, setExperience] = useState<ComponentType<MatrixExperienceProps> | null>(null);
  const [failed, setFailed] = useState(false);

  const open = () => {
    const url = new URL(window.location.href);
    url.searchParams.set(PARAM, VALUE);
    window.history.pushState(window.history.state, '', url);
    pushedRef.current = true;
    setFailed(false);
    notify();
  };

  const close = useCallback(() => {
    if (pushedRef.current) {
      pushedRef.current = false;
      window.history.back();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete(PARAM);
    window.history.replaceState(window.history.state, '', url);
    notify();
  }, []);

  useEffect(() => {
    if (mode !== 'open') return;
    let cancelled = false;
    const button = buttonRef.current;
    const main = button?.closest('main') ?? null;
    // The transition starts as soon as its small chunk arrives, while the city keeps downloading.
    const transition = loadSandfall().then(async ({ default: sandfall }) => {
      const restore = await sandfall(main);
      if (cancelled) restore();
      else restoreRef.current = restore;
    });
    Promise.all([transition, loadMatrix()])
      .then(([, matrix]) => {
        if (!cancelled) setExperience(() => matrix.default);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      restoreRef.current?.();
      restoreRef.current = null;
      setExperience(null);
      button?.focus({ preventScroll: true });
    };
  }, [mode]);

  if (mode === 'unmounted') return null;

  return (
    <>
      <button ref={buttonRef} type="button" className={styles.matrix_button} aria-expanded={mode === 'open'} onClick={open}>
        Enter the matrix
      </button>
      {mode === 'open' &&
        (Experience ? (
          <Experience onExit={close} />
        ) : (
          <div className={styles.matrix_loading} role="status">
            {failed ? (
              <>
                <p>Connection lost. The city could not load.</p>
                <button type="button" onClick={close}>
                  Back to the resume
                </button>
              </>
            ) : (
              <p>Entering the matrix…</p>
            )}
          </div>
        ))}
    </>
  );
}
