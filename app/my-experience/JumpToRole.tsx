'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './MyExperience.module.scss';

export interface RoleLink {
  id: string;
  years: string;
  name: string;
}

// Beside the timeline on wide screens the index stays open and marks the role in view; on narrower screens it folds away.
const WIDE = '(min-width: 70rem)';

export default function JumpToRole({ roles }: { roles: RoleLink[] }) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [current, setCurrent] = useState<string>();

  useEffect(() => {
    const wide = window.matchMedia(WIDE);
    const sync = () => {
      if (detailsRef.current) detailsRef.current.open = wide.matches;
    };
    sync();
    wide.addEventListener('change', sync);
    return () => wide.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setCurrent(entry.target.id)),
      { rootMargin: '-30% 0px -60% 0px' },
    );
    roles.forEach(({ id }) => {
      const role = document.getElementById(id);
      if (role) observer.observe(role);
    });
    return () => observer.disconnect();
  }, [roles]);

  return (
    <aside className={styles.jump} aria-labelledby="jump-to-role">
      <details ref={detailsRef}>
        <summary id="jump-to-role">Jump to a role</summary>
        <ol>
          {roles.map((role) => (
            <li key={role.id}>
              <a href={`#${role.id}`} aria-current={current === role.id ? 'location' : undefined}>
                <span className={styles.jump_years}>{role.years}</span>
                <span className={styles.jump_name}>{role.name}</span>
              </a>
            </li>
          ))}
        </ol>
        <a className={styles.jump_education} href="#education">Education</a>
      </details>
    </aside>
  );
}
