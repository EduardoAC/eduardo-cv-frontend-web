'use client';

import { useEffect, useRef } from 'react';
import styles from './MyExperience.module.scss';

const DURATION_MS = 1200;

// Counts up from zero to the real total the first time the number scrolls into view. The
// exported page already holds the final number, so readers without script or with reduced
// motion see it straight away, and screen readers get the total from the hidden copy.
export default function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frame = 0;
    const run = () => {
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min((now - start) / DURATION_MS, 1);
        const eased = 1 - (1 - progress) ** 3;
        node.textContent = String(Math.round(value * eased));
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      run();
    }, { threshold: 0.6 });

    node.textContent = '0';
    observer.observe(node);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      node.textContent = String(value);
    };
  }, [value]);

  return (
    <>
      <span ref={ref} className={styles.complementary_count} aria-hidden="true">{value}</span>
      <span className={styles.visually_hidden}>{value}</span>
    </>
  );
}
