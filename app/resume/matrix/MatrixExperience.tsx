'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { experienceList } from '../data';
import { buildCity } from './cityModel';
import type { CommandResult } from './commands';
import { type CityScene, createCityScene } from './scene';
import Terminal, { type TerminalHandle } from './Terminal';
import type { MatrixExperienceProps } from './types';
import styles from './Matrix.module.scss';

// The Resume city: a full-screen dialog with the three.js city behind a terminal. Loaded as its
// own chunk only after the visitor presses "Enter the matrix".

const INTRO = [
  'RESUME CITY v1.0',
  'Connection established. You are logged in as guest.',
  'Every building is a company or a school; taller ones were home for longer.',
  'Type a name or a year, such as zalando or 2016, or type help.',
];

const TEXT_MODE = ['No WebGL here, so the city stays dark. The terminal still works.'];

const reducedMotionQuery = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function MatrixExperience({ onExit }: MatrixExperienceProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CityScene | null>(null);
  const city = useMemo(() => buildCity(experienceList), []);
  const [reducedMotion] = useState(reducedMotionQuery);
  // Whether the browser could draw the city; checked before the terminal prints its greeting.
  const [webgl] = useState(() => {
    const probe = document.createElement('canvas');
    const context = probe.getContext('webgl2') ?? probe.getContext('webgl');
    // Release the probe at once: browsers cap live WebGL contexts.
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(context);
  });
  const terminalRef = useRef<TerminalHandle>(null);

  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !webgl) return;
    // A new canvas for every run: dispose() ends its WebGL context for good, and development
    // mounts effects twice.
    const canvas = document.createElement('canvas');
    Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });
    stage.append(canvas);
    const scene = createCityScene(canvas, city, {
      reducedMotion,
      inset: dialogRef.current?.querySelector<HTMLElement>('[data-terminal]'),
      onPick: (id) => {
        const handle = city.find((building) => building.id === id)?.handle;
        // A click on a tower runs its name, as if typed.
        if (handle) terminalRef.current?.run(handle);
      },
    });
    sceneRef.current = scene;
    return () => {
      scene?.dispose();
      sceneRef.current = null;
      canvas.remove();
    };
  }, [city, reducedMotion, webgl]);

  const onResult = useCallback((result: CommandResult) => {
    if (result.kind === 'show' || result.kind === 'year' || result.kind === 'list') sceneRef.current?.focus(result.kind === 'list' ? [] : result.focus);
  }, []);

  // Escape leaves and Tab stays inside the dialog, wherever focus is: on the document, because a
  // replaced chip or a click on the canvas can drop focus to <body>.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onExit();
        return;
      }
      if (event.key !== 'Tab' || event.defaultPrevented) return;
      const dialog = dialogRef.current;
      const focusable = [...(dialog?.querySelectorAll<HTMLElement>('button, input, [tabindex="0"]') ?? [])];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!dialog?.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onExit]);

  return (
    <div ref={dialogRef} className={styles.overlay} role="dialog" aria-modal="true" aria-label="Resume city">
      {/* Pressing on the city keeps focus in the terminal rather than dropping it to <body>. */}
      <div ref={stageRef} className={styles.canvas} aria-hidden="true" onMouseDown={(event) => event.preventDefault()} />
      <header className={styles.bar}>
        <p className={styles.title}>Resume city</p>
        <button type="button" className={styles.exit} onClick={onExit}>
          Exit
        </button>
      </header>
      <Terminal
        ref={terminalRef}
        city={city}
        reducedMotion={reducedMotion}
        onResult={onResult}
        onExit={onExit}
        intro={webgl ? INTRO : [...INTRO, ...TEXT_MODE]}
      />
    </div>
  );
}
