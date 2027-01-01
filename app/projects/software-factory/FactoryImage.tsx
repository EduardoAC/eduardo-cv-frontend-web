'use client';

/* eslint-disable @next/next/no-img-element */
import { useCallback, useState } from 'react';
import type { BlogResponsiveImageContext } from '@/lib/blog/markdown';
import styles from './FactoryEditorial.module.scss';

// Only the attributes the <img> uses: each image here is hydration data.
export type FactoryImageSource = Pick<BlogResponsiveImageContext, 'src' | 'srcSet' | 'sizes' | 'width' | 'height'>;

export default function FactoryImage({ image, fallbackSrc, alt, className }: {
  image?: FactoryImageSource; fallbackSrc?: string; alt: string; className: string;
}) {
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const responsiveKey = image ? image.src + '|' + (image.srcSet ?? '') : undefined;
  const useResponsive = !!responsiveKey && !failed.has(responsiveKey);
  const originalKey = fallbackSrc ? 'original|' + fallbackSrc : undefined;
  const source = useResponsive ? image?.src : originalKey && !failed.has(originalKey) ? fallbackSrc : undefined;
  const activeKey = useResponsive ? responsiveKey : originalKey;
  const markFailed = useCallback(() => {
    if (!activeKey) return;
    setFailed((previous) => {
      if (previous.has(activeKey)) return previous;
      const next = new Set(Array.from(previous));
      next.add(activeKey);
      return next;
    });
  }, [activeKey]);
  const checkImage = useCallback((element: HTMLImageElement | null) => {
    if (element?.complete && element.naturalWidth === 0) markFailed();
  }, [markFailed]);

  if (!source) return alt ? <span className={styles.imageFallback}>{alt}</span> : null;

  return <img key={activeKey} ref={checkImage} className={className} src={source}
    srcSet={useResponsive ? image?.srcSet : undefined} sizes={useResponsive ? image?.sizes : undefined}
    width={image?.width} height={image?.height} alt={alt} loading="lazy" decoding="async"
    onError={markFailed} />;
}
