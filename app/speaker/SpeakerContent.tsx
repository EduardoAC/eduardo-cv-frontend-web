import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { formatAppearanceDate } from '@/lib/speaker/appearances';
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
  return (
    <p className={styles.eventLine}>
      <span>{appearance.event}</span>
      <time dateTime={appearance.date}>{formatAppearanceDate(appearance)}</time>
    </p>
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
        <Link className={styles.primary} href="/contact">Get in touch</Link>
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
