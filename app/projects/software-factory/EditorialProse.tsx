import type { ReactNode } from 'react';
import styles from './FactoryEditorial.module.scss';

// Kept apart from FactoryEditorial, which reads the factory inventory and
// evolution data: the client dataset views import these, and anything they
// import ships to the browser.
export function EditorialProse({ children, variant = 'full' }: {
  children: ReactNode; variant?: 'full' | 'reading';
}) {
  return <div className={`${styles.prose} ${variant === 'reading' ? styles.reading : ''}`}>{children}</div>;
}

export function EvidenceSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className={styles.evidence} aria-labelledby={id}>
    <EditorialProse><h2 id={id}>{title}</h2></EditorialProse>
    {children}
  </section>;
}
