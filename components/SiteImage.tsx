import { statSync } from 'node:fs';
import { join } from 'node:path';
import type { ImageProps } from 'next/image';
// The same function next/image exports, imported from its own module. The
// next/image entry also re-exports the 'use client' image component, and Next
// adds every client module that a server module imports to the page's chunks,
// whether or not it renders. That would ship the loader and manifest again.
import { getImageProps } from 'next/dist/shared/lib/image-external-get-image-props';
import { preload as preloadResource } from 'react-dom';
import { getSiteImageEntry } from '@/lib/images/siteImageData';
import siteLoader from '@/lib/images/siteLoader';

type ResponsiveAttributes = { srcSet?: string; sizes?: string };

const PUBLIC_DIRECTORY = join(process.cwd(), 'public');
const UNSIZED_LIMIT_BYTES = 20 * 1024;

// Fails the build when a large local image has no manifest entry, since phones
// would download the original. node:fs also stops a client import of this file.
const assertSmallEnoughUnsized = (file: string) => {
  if (!file.startsWith('/')) return;
  const size = statSync(join(PUBLIC_DIRECTORY, decodeURI(file)), { throwIfNoEntry: false })?.size ?? 0;
  if (size > UNSIZED_LIMIT_BYTES) {
    throw new Error(`${file} is ${Math.round(size / 1024)} KB and has no size variants. Add it to scripts/lib/site-image-config.js.`);
  }
};

// next/image lists every configured width (18 of them) in srcset, and the
// loader maps them onto the few files the manifest holds, so most entries
// repeat a file under a width it does not have. List each generated file once,
// at its real width: the browser chooses from accurate widths, and the HTML
// and RSC payload stay smaller. An image outside the manifest resolves to one
// file at every width, so it keeps only src.
const listVariants = <T extends ResponsiveAttributes>(image: T, src: ImageProps['src']): T => {
  if (!image.srcSet || !image.sizes || typeof src !== 'string') return image;
  const entry = getSiteImageEntry(src.split('?')[0]);
  if (entry) return { ...image, srcSet: entry.variants.map((variant) => `${variant.src} ${variant.width}w`).join(', ') };
  const files = new Set(image.srcSet.split(',').map((candidate) => candidate.trim().split(/\s+/)[0]));
  if (files.size > 1) return image;
  assertSmallEnoughUnsized([...files][0]);
  const single = { ...image };
  delete single.srcSet;
  delete single.sizes;
  return single;
};

// The <img> attributes next/image would render, resolved at build time. The
// server build loads that module without Next's loaderFile alias, so the site
// loader is passed explicitly; otherwise src would point at /_next/image.
export const getSiteImageProps = (props: ImageProps) =>
  listVariants(getImageProps({ loader: siteLoader, ...props }).props, props.src);
export type SiteImageAttributes = ReturnType<typeof getSiteImageProps>;

// A server-rendered next/image. The page ships no client image component and
// no copy of the site image manifest. Use it in server components only: in a
// client component the loader and manifest would be bundled again. A client
// component that needs an image takes it as a slot, or takes attributes from
// getSiteImageProps.
export default function SiteImage(props: ImageProps) {
  const image = getSiteImageProps(props);

  if (props.preload || props.priority) {
    // The same hint next/image adds to <head> for a preloaded image.
    preloadResource(image.src, {
      as: 'image',
      imageSrcSet: image.srcSet,
      imageSizes: image.sizes,
      crossOrigin: image.crossOrigin,
      referrerPolicy: image.referrerPolicy,
      fetchPriority: image.fetchPriority,
    });
  }

  // eslint-disable-next-line @next/next/no-img-element -- next/image attributes, resolved at build time.
  return <img {...image} alt={image.alt} />;
}
