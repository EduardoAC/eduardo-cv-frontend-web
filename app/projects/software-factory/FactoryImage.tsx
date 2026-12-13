'use client';

/* eslint-disable @next/next/no-img-element */
import { useCallback, useState } from 'react';
import type { BlogResponsiveImageContext } from '@/lib/blog/markdown';
import styles from './FactoryEditorial.module.scss';

// Keep the card usable when a published image or responsive candidate is missing.
// The actual asset URLs still need to be verified in the exported website.
export default function FactoryImage({ image, alt, className }: {
  image: BlogResponsiveImageContext; alt: string; className: string;
}) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const source = image.src + '|' + (image.srcSet ?? '');
  const checkImage = useCallback((element: HTMLImageElement | null) => {
    if (element?.complete && element.naturalWidth === 0) setFailedSource(source);
  }, [source]);

  if (failedSource === source) {
    return alt ? <span className={styles.imageFallback}>{alt}</span> : null;
  }

  return <img ref={checkImage} className={className} src={image.src} srcSet={image.srcSet} sizes={image.sizes}
    width={image.width} height={image.height} alt={alt} loading="lazy" decoding="async"
    onError={() => setFailedSource(source)} />;
}
