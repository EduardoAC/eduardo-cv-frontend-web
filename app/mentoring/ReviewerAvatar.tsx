'use client';

import { useState } from 'react';
import styles from './ReviewsGrid.module.scss';

export type AvatarImage = { src: string; width: number; height: number; external: boolean };

// The grid resolves the portrait on the server and passes only what varies,
// which keeps each avatar's hydration data small. This client component only
// swaps the initials for the photo once the photo has loaded.
export default function ReviewerAvatar({ name, image }: { name: string; image?: AvatarImage }) {
  const [status, setStatus] = useState<'pending' | 'loaded' | 'failed'>('pending');
  const parts = name.trim().split(/\s+/);
  const initials = [parts[0], parts.length > 1 ? parts[parts.length - 1] : undefined]
    .map(part => Array.from(part ?? '')[0] ?? '').join('').toUpperCase();

  return (
    <span aria-hidden="true" className={styles.avatar}>
      {status !== 'loaded' && <span className={styles.avatarFallback}>{initials}</span>}
      {image && status !== 'failed' && (
        // eslint-disable-next-line @next/next/no-img-element -- A 52 px avatar; the server resolved its file.
        <img src={image.src} width={image.width} height={image.height} alt="" loading="lazy" decoding="async"
          referrerPolicy={image.external ? 'no-referrer' : undefined} className={styles.avatarPhoto} style={{ color: 'transparent' }}
          onLoad={event => setStatus(event.currentTarget.naturalWidth ? 'loaded' : 'failed')}
          onError={() => setStatus('failed')} />
      )}
    </span>
  );
}
