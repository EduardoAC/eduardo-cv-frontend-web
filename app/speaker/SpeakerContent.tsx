import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { formatAppearanceDate, talkPath } from '@/lib/speaker/appearances';
import { getResourceAvailability } from '@/lib/speaker/resources';
import type { Appearance, SpeakerImage } from '@/lib/speaker/model';
import styles from './Speaker.module.scss';

const author = 'Eduardo Aparicio Cárdenes';
export const speakerDescription = 'Conference and meetup talks by Eduardo Aparicio Cárdenes on frontend architecture, performance and how teams ship software.';

export function speakerMetadata(path: string, title: string, description: string, image?: SpeakerImage): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      url: path,
      title,
      description,
      images: image && [{ url: image.src, width: image.width, height: image.height, alt: image.alt }],
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description },
  };
}

export function EventLine({ appearance }: { appearance: Appearance }) {
  if (!appearance.event && !appearance.location && !appearance.date) return null;
  return (
    <p className={styles.eventLine}>
      {appearance.event && <span>{appearance.event}</span>}
      {appearance.location && <span>{appearance.location}</span>}
      {appearance.date && <time dateTime={appearance.date}>{formatAppearanceDate(appearance)}</time>}
    </p>
  );
}

export function ResourceAvailability({ appearance }: { appearance: Appearance }) {
  const { video, slides, pending } = getResourceAvailability(appearance);
  if (!video && !slides && !pending) return null;
  return (
    <ul className={styles.resourceAvailability} role="list" aria-label="Available resources">
      {video && <li>Video available</li>}
      {slides && <li>Slides available</li>}
      {pending && <li>Recording coming soon</li>}
    </ul>
  );
}

export function TalkActions({ appearance, local = false }: { appearance: Appearance; local?: boolean }) {
  const { video, slides } = getResourceAvailability(appearance);
  const path = local ? '' : talkPath(appearance.slug);
  const action = (anchor: string, label: string, primary: boolean) => {
    const className = primary
      ? `${styles.control} ${styles.cta} ${styles.primary}`
      : `${styles.textLink} ${styles.secondaryAction}`;
    const content = <>{label} <span aria-hidden="true">{local ? '↓' : '→'}</span></>;
    return local ? <a className={className} href={anchor}>{content}</a> :
      <Link className={className} href={path + anchor} prefetch={false}>{content}</Link>;
  };
  return (
    <>
      {video && action('#recording', 'Watch recording', true)}
      {slides && action('#slides', 'View slides', !video)}
      {!local && !video && !slides &&
        <Link className={styles.textLink} href={path} prefetch={false}>View talk details</Link>}
    </>
  );
}

export function TalkImage({ image, sizes, preload }: { image: SpeakerImage; sizes: string; preload?: boolean }) {
  return <Image src={image.src} alt={image.alt} width={image.width} height={image.height} sizes={sizes} preload={preload} />;
}

export function OrganiserInvite() {
  return (
    <section className={styles.invitation} aria-labelledby="speaker-invitation">
      <div>
        <h2 id="speaker-invitation">Planning a meetup or conference?</h2>
        <p>Tell me what your audience is working on. We can find a talk that fits.</p>
      </div>
      <div className={styles.actions}>
        <Link className={`${styles.control} ${styles.cta} ${styles.primary}`} href="/contact">
          Get in touch <span aria-hidden="true">→</span>
        </Link>
        <Link className={styles.textLink} href="/about">About me</Link>
      </div>
    </section>
  );
}

export function speakerAuthorTitle(label: string) {
  return `${label} | ${author}`;
}

export const absoluteSpeakerUrl = (path: string) =>
  new URL(path, process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').href;

export function SpeakerJsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
