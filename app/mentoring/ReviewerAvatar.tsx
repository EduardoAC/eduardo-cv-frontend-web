'use client';

import { useState } from 'react';
import type { SiteImageAttributes } from '@/components/SiteImage';
import styles from './ReviewsGrid.module.scss';

// The grid resolves the portrait's <img> attributes on the server, so this
// client component ships no image loader or manifest. It only swaps the
// initials for the photo once the photo has loaded.
export default function ReviewerAvatar({ name, image }: { name: string; image?: SiteImageAttributes }) {
  const [status, setStatus] = useState<'pending' | 'loaded' | 'failed'>('pending');
  const parts = name.trim().split(/\s+/);
  const initials = [parts[0], parts.length > 1 ? parts[parts.length - 1] : undefined]
    .map(part => Array.from(part ?? '')[0] ?? '').join('').toUpperCase();

  return (
    <span aria-hidden="true" className={styles.avatar}>
      {status !== 'loaded' && <span className={styles.avatarFallback}>{initials}</span>}
      {image && status !== 'failed' && (
        // eslint-disable-next-line @next/next/no-img-element -- next/image attributes from the server.
        <img {...image} alt={image.alt} onLoad={event => setStatus(event.currentTarget.naturalWidth ? 'loaded' : 'failed')}
          onError={() => setStatus('failed')} />
      )}
    </span>
  );
}
