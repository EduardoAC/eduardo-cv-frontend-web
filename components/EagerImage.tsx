'use client';

import type { ImgHTMLAttributes } from 'react';

// An eager image rendered from a server component. React's RSC renderer adds
// a preload hint for every eager <img> to the route's payload, and a <Link>
// prefetching that route would then fetch the image on the current page. As a
// client element it is preloaded by the HTML renderer only, in this page's head.
export default function EagerImage({ alt, ...attributes }: ImgHTMLAttributes<HTMLImageElement> & { alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- next/image attributes, resolved at build time.
  return <img {...attributes} alt={alt} />;
}
