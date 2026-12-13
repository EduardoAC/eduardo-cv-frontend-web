'use client';

import Link from 'next/link';
import { useEffect, useRef, type ReactNode } from 'react';

export default function ActiveFactoryTab({ active, href, children }: {
  active: boolean; href: string; children: ReactNode;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (!active || !ref.current) return;
    const link = ref.current;
    const list = link.closest('ul');
    if (!list) return;
    const bounds = list.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    // Only scroll the tab strip, never the page or the user's vertical position.
    if (item.left < bounds.left) list.scrollLeft += item.left - bounds.left;
    else if (item.right > bounds.right) list.scrollLeft += item.right - bounds.right;
  }, [active]);
  return <Link ref={ref} href={href} aria-current={active ? 'location' : undefined}>{children}</Link>;
}
