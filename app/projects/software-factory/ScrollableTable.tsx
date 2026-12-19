'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import styles from './ArchiveAnalytics.module.scss';

export default function ScrollableTable({ children, className, label }: {
  children: ReactNode; className?: string; label: string;
}) {
  const hint = useId();
  const region = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const element = region.current;
    if (!element) return;
    const measure = () => setOverflows(element.scrollWidth > element.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const table = element.querySelector('table');
    if (table) observer.observe(table);
    measure();
    return () => observer.disconnect();
  }, []);

  return <div>
    {overflows && <p id={hint} className={styles.tableScrollHint}>Scroll horizontally to see more columns.</p>}
    <div className={[styles.tableRegion, className].filter(Boolean).join(' ')} ref={region} tabIndex={0} role="region" aria-label={label}
      aria-describedby={overflows ? hint : undefined}>{children}</div>
  </div>;
}
