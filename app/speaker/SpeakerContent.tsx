import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { AUTHOR_NAME } from '@/lib/identity';
import { formatAppearanceDate, talkPath } from '@/lib/speaker/appearances';
import { getResourceAvailability } from '@/lib/speaker/resources';
import type { Appearance, SpeakerImage } from '@/lib/speaker/model';
import type { TalkScope } from '@/lib/speaker/analytics';
import { TrackedSpeakerLink } from './TrackedSpeakerLink';
import styles from './Speaker.module.scss';

const invitationIllustration = {
  src: '/images/speaker/eduardo-speaking-welcome.webp',
  width: 432,
  height: 432,
  alt: '',
};
export const speakerDescription =
  `Explore ${AUTHOR_NAME}’ technical conference talks, ` +
  'recordings and slides on frontend architecture, web performance, ' +
  'software testing and continuous delivery.';

export function speakerMetadata(path: string, title: string, description: string, image?: SpeakerImage): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      locale: 'en_GB',
      url: path,
      title,
      description,
      images: image && [{ url: image.src, width: image.width, height: image.height, alt: image.alt }],
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, images: image ? [image.src] : undefined },
  };
}

export function EventLine({ appearance }: { appearance: Appearance }) {
  if (!appearance.event && !appearance.location && !appearance.date) return null;
  return (
    <p className={styles.eventLine}>
      {(appearance.event || appearance.location) && <span>{[appearance.event, appearance.location].filter(Boolean).join(', ')}</span>}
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

export function TalkActions({ appearance, local = false, compact = false, recordingLabel }: {
  appearance: Appearance; local?: boolean; compact?: boolean; recordingLabel?: string;
}) {
  const { video, slides } = getResourceAvailability(appearance);
  const path = local ? '' : talkPath(appearance.slug);
  const action = (anchor: string, label: string, primary: boolean) => {
    const className = !compact
      ? `${styles.control} ${styles.cta}${primary ? ` ${styles.primary}` : ''}`
      : `${styles.textLink} ${styles.secondaryAction}`;
    return local ? <a className={className} href={anchor}>{label}</a> :
      <Link className={className} href={path + anchor} prefetch={false}>{label}</Link>;
  };
  return (
    <>
      {video && action('#recording', recordingLabel ?? (appearance.format === 'podcast' ? 'Find episode' : 'View recording'), true)}
      {slides && action('#slides', 'View slides', !video)}
      {!local && !compact && !video && !slides &&
        <Link className={`${styles.control} ${styles.cta}`} href={path} prefetch={false}>View talk details</Link>}
    </>
  );
}

export function TalkImage({ image, sizes, preload }: { image: SpeakerImage; sizes: string; preload?: boolean }) {
  return <Image src={image.src} alt={image.alt} width={image.width} height={image.height} sizes={sizes} preload={preload} />;
}

export function SpeakerInvitation({ scope = { surface: 'speaker_index' } }: {
  scope?: TalkScope | { surface: 'speaker_index' };
}) {
  return (
    <section className={styles.invitation} id="speaker-invitation" aria-labelledby="speaker-invitation-title">
      <span className={styles.invitationAnchor} id="organisers" aria-hidden="true" />
      <h2 id="speaker-invitation-title">Invite me to speak</h2>
      <div className={styles.invitationCopy}>
        <p>I&apos;m a conference and meetup geek at heart. Since moving to the UK in 2014, the engineering community has helped shape who I am today. In 2024, I decided it was my turn to give back, starting at JS Monthly London, a meetup close to my heart.</p>
        <p>Even when I&apos;m speaking, you&apos;ll find me attending every talk I can. I love learning just as much as sharing, and I&apos;d be honoured to bring that same enthusiasm to your event.</p>
        <p>I speak about frontend architecture, payment engineering, web performance, testing strategies and API design.</p>
      </div>
      <div className={styles.actions}>
        <TrackedSpeakerLink action="speaker_contact_click" scope={scope} className={`${styles.control} ${styles.cta} ${styles.primary}`} href="/contact?subject=speaking#contact-form">
          Let&apos;s talk about your event <span aria-hidden="true">→</span>
        </TrackedSpeakerLink>
        <Link className={`${styles.textLink} ${styles.secondaryAction}`} prefetch={false} href="/about">About me</Link>
      </div>
      <div className={styles.invitationPortrait}>
        <TalkImage image={invitationIllustration} sizes="(min-width: 43rem) 216px, 68px" />
      </div>
    </section>
  );
}

export function speakerAuthorTitle(label: string) {
  return `${label} | ${AUTHOR_NAME}`;
}

export const absoluteSpeakerUrl = (path: string) =>
  new URL(path, process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').href;

export function SpeakerJsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
