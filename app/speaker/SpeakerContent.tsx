import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { formatAppearanceDate, talkPath } from '@/lib/speaker/appearances';
import { getResourceAvailability } from '@/lib/speaker/resources';
import type { Appearance, SpeakerImage } from '@/lib/speaker/model';
import type { TalkScope } from '@/lib/speaker/analytics';
import { TrackedSpeakerLink } from './TrackedSpeakerLink';
import styles from './Speaker.module.scss';

const author = 'Eduardo Aparicio Cárdenes';
const invitationIllustration = {
  src: '/images/speaker/eduardo-speaking-welcome.webp',
  width: 432,
  height: 432,
  alt: '',
};
export const speakerDescription = 'Talks, slide decks and interviews with Eduardo Aparicio Cárdenes on frontend architecture, testing, performance and how teams ship software.';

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

export function TalkActions({ appearance, local = false, compact = false }: {
  appearance: Appearance; local?: boolean; compact?: boolean;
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
      {video && action('#recording', appearance.format === 'podcast' ? 'Find episode' : 'View recording', true)}
      {slides && action('#slides', 'View slides', !video)}
      {!local && !compact && !video && !slides &&
        <Link className={`${styles.control} ${styles.cta}`} href={path} prefetch={false}>View talk details</Link>}
    </>
  );
}

export function TalkImage({ image, sizes, preload }: { image: SpeakerImage; sizes: string; preload?: boolean }) {
  return <Image src={image.src} alt={image.alt} width={image.width} height={image.height} sizes={sizes} preload={preload} />;
}

export function OrganiserInvite({ scope = { surface: 'speaker_index' } }: {
  scope?: TalkScope | { surface: 'speaker_index' };
}) {
  return (
    <section className={styles.invitation} id="organisers" aria-labelledby="speaker-invitation">
      <h2 id="speaker-invitation">Invite me to speak</h2>
      <div className={styles.invitationCopy}>
        <p>I’ve been a conference and meetup geek since I moved to the UK in 2014. The conversations with speakers and attendees kept me coming back. Learning alongside them shaped who I am today.</p>
        <p>In 2024, after years of sharing what I’d learnt in brown-bag sessions and with stakeholders at work, I decided it was time to give back. I started at JS Monthly London, a meetup close to my heart, and I’ve been putting together and giving talks more often since.</p>
        <p>I’d be honoured to be part of your event. Please reach out and tell me what your audience is working on.</p>
      </div>
      <div className={styles.actions}>
        <TrackedSpeakerLink action="speaker_contact_click" scope={scope} className={`${styles.control} ${styles.cta} ${styles.primary}`} href="/contact?subject=speaking#contact-form">
          Share your event plans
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
  return `${label} | ${author}`;
}

export const absoluteSpeakerUrl = (path: string) =>
  new URL(path, process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').href;

export function SpeakerJsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
