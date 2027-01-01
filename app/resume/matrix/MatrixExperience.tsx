'use client';

import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<CityScene | null>(null);
  const city = useMemo(() => buildCity(experienceList), []);
  const [reducedMotion] = useState(reducedMotionQuery);
  // Whether the browser could draw the city; checked before the terminal prints its greeting.
  const [webgl] = useState(() => {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2') ?? probe.getContext('webgl'));
  });
  const terminalRef = useRef<TerminalHandle>(null);

  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !webgl) return;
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
    };
  }, [city, reducedMotion, webgl]);

  const onResult = useCallback((result: CommandResult) => {
    if (result.kind === 'show' || result.kind === 'year' || result.kind === 'list') sceneRef.current?.focus(result.kind === 'list' ? [] : result.focus);
  }, []);

  // Escape leaves; Tab stays inside the dialog.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onExit();
      return;
    }
    if (event.key !== 'Tab' || event.defaultPrevented) return;
    const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>('button, input, [tabindex="0"]') ?? [])];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  return (
    <div ref={dialogRef} className={styles.overlay} role="dialog" aria-modal="true" aria-label="Resume city" onKeyDown={onKeyDown}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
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
