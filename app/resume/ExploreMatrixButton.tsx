'use client';

import { type ComponentType, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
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

// Both chunks are requested only here, after the visitor asks for the mode. Nothing in this file
// imports them statically or preloads them, so the Resume page ships without them.
const loadSandfall = () => import(/* webpackChunkName: "resume-sandfall" */ './sandfall/sandfall');
const loadMatrix = () => import(/* webpackChunkName: "resume-matrix" */ './matrix/MatrixExperience');

export default function ExploreMatrixButton() {
  const mode = useSyncExternalStore(subscribe, currentMode, exportedMode);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // Whether this page added the history entry, so leaving can go Back instead of leaving a stale entry.
  const pushedRef = useRef(false);
  const restoreRef = useRef<(() => void) | null>(null);
  const [Experience, setExperience] = useState<ComponentType<MatrixExperienceProps> | null>(null);
  // The sandfall owns the screen until it has drained; only then does the waiting screen show.
  const [drained, setDrained] = useState(false);
  const [failed, setFailed] = useState(false);

  const open = () => {
    // A second press before the page has fallen away must not add another history entry.
    if (currentMode() === 'open') return;
    const url = new URL(window.location.href);
    url.searchParams.set(PARAM, VALUE);
    window.history.pushState(window.history.state, '', url);
    pushedRef.current = true;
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
    const transition = loadSandfall()
      .then(({ default: sandfall }) => {
        if (cancelled) return;
        const run = sandfall(main);
        restoreRef.current = run.restore;
        return run.done;
      })
      // Without the transition, the visitor still reaches the city.
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setDrained(true);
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
      // Reset here, not in open(): Forward can reopen the mode without a click.
      setDrained(false);
      setFailed(false);
      button?.focus({ preventScroll: true });
    };
  }, [mode]);

  // Until the city takes over the keyboard, Escape still leaves.
  const waiting = mode === 'open' && !Experience;
  useEffect(() => {
    if (!waiting) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [waiting, close]);

  if (mode === 'unmounted') return null;

  return (
    <>
      <button ref={buttonRef} type="button" className={styles.matrix_button} aria-expanded={mode === 'open'} onClick={open}>
        Enter the matrix
      </button>
      {/* Rendered into <body>: the sandfall hides <main>, which would hide anything inside it. */}
      {mode === 'open' &&
        createPortal(
          Experience ? (
            <Experience onExit={close} />
          ) : drained || failed ? (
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
          ) : (
            <p className={styles.visually_hidden} role="status">
              Entering the matrix…
            </p>
          ),
          document.body,
        )}
    </>
  );
}
