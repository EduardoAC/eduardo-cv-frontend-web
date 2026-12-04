'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { PublicTestimonial } from '@/lib/mentoring/testimonials';
import styles from './ReviewsGrid.module.scss';

export default function ReviewerAvatar({ name, portrait, legacyAvatar }: PublicTestimonial['author']) {
  const [status, setStatus] = useState<'pending' | 'loaded' | 'failed'>('pending');
  const src = portrait?.src ?? legacyAvatar;
  const parts = name.trim().split(/\s+/);
  const initials = [parts[0], parts.length > 1 ? parts[parts.length - 1] : undefined]
    .map(part => Array.from(part ?? '')[0] ?? '').join('').toUpperCase();

  return (
    <span aria-hidden="true" className={styles.avatar}>
      {status !== 'loaded' && <span className={styles.avatarFallback}>{initials}</span>}
      {src && status !== 'failed' && (
        <Image src={src} width={portrait?.width ?? 56} height={portrait?.height ?? 56} alt=""
          sizes="52px" loading="lazy" unoptimized={!portrait} referrerPolicy={portrait ? undefined : 'no-referrer'}
          className={styles.avatarPhoto} onLoad={event => setStatus(event.currentTarget.naturalWidth ? 'loaded' : 'failed')}
          onError={() => setStatus('failed')} />
      )}
    </span>
  );
}
