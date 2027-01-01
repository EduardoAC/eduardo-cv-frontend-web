'use client';

import { useEffect, useRef } from 'react';
import { GridHelper, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { MatrixExperienceProps } from './types';
import styles from './Matrix.module.scss';

// Phase 1 stub: proves three.js arrives in its own chunk after the click.
// The city, the terminal and the camera flights replace this in Phase 4.
export default function MatrixExperience({ onExit }: MatrixExperienceProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const exitRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    exitRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas, antialias: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    const scene = new Scene();
    const grid = new GridHelper(40, 40, 0x00ff9c, 0x0a4d34);
    scene.add(grid);
    const camera = new PerspectiveCamera(60, canvas.clientWidth / Math.max(canvas.clientHeight, 1), 0.1, 200);
    camera.position.set(0, 8, 18);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    return () => {
      grid.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Resume city">
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <button ref={exitRef} type="button" className={styles.exit} onClick={onExit}>
        Exit
      </button>
    </div>
  );
}
