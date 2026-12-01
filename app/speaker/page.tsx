import Image from 'next/image';
import Link from 'next/link';
import { appearanceFormat, appearances, familyLabels, featuredTalk, getAppearanceDetail, talkPath } from '@/lib/speaker/appearances';
import type { Appearance, SpeakerImage } from '@/lib/speaker/model';
import editorial from '@/content/speaker/editorial.json';
import { BLOG_AUTHOR_PATH } from '@/lib/blog/author';
import { getResourceAvailability } from '@/lib/speaker/resources';
import { SpeakerArchive } from './SpeakerArchive';
import {
  absoluteSpeakerUrl, EventLine, OrganiserInvite, speakerAuthorTitle, speakerDescription,
  SpeakerJsonLd, speakerMetadata, TalkActions, TalkImage,
} from './SpeakerContent';
import styles from './Speaker.module.scss';

const archiveYear = ({ date }: Appearance) => date?.slice(0, 4) ?? 'undated';
const years = Array.from(new Set(appearances.map(archiveYear)));
const formatKey = (appearance: Appearance) => appearance.format ?? appearance.status;
const topics = Array.from(new Set(appearances.map(({ familyKey }) => familyKey)))
  .map((key) => ({ key, label: familyLabels[key] ?? key.replace(/-/g, ' ') }))
  .sort((a, b) => a.label.localeCompare(b.label, 'en-GB'));
const formats = Array.from(new Map(appearances.map((appearance) => [
  formatKey(appearance), { key: formatKey(appearance), label: appearanceFormat(appearance) },
])).values());

const stagePhoto = {
  src: '/images/about-eduardo-hacktheviual-1280-optimized-1280.webp',
  width: 1280,
  height: 853,
  alt: 'Two members of the Sharon team holding devices up to the audience as they demonstrate their project',
};

export const metadata = speakerMetadata('/speaker', speakerAuthorTitle('Speaking'), speakerDescription, stagePhoto);

function PreviewArtwork({ image, href, label, action, sizes, priority = false, play = false }: {
  image: SpeakerImage;
  href: string;
  label: string;
  action?: string;
  sizes?: string;
  priority?: boolean;
  play?: boolean;
}) {
  return (
    <Link className={styles.previewArtwork} href={href} aria-label={label} prefetch={false}>
      <div className={styles.previewImage}>
        <Image
          src={image.src} width={image.width} height={image.height} alt={image.alt}
          sizes={sizes} preload={priority} unoptimized={!sizes} fetchPriority={priority ? undefined : 'low'}
        />
        {play && <span className={styles.previewPlay} aria-hidden="true">▶</span>}
      </div>
      {action && <span className={styles.previewAction}>{action} <span aria-hidden="true">→</span></span>}
    </Link>
  );
}

function SelectedTalks() {
  return (
    <section className={styles.selectedTalks} aria-labelledby="selected-talks">
      <h3 id="selected-talks">Selected talks</h3>
      <ul>
        {editorial.selected.map(({ slug, headline, slideId, thumbnail }) => {
          const talk = getAppearanceDetail(slug);
          if (!talk) return null;
          const slide = talk.deck?.slides.find(({ id }) => id === slideId);
          const recording = getResourceAvailability(talk).video;
          const image = slide?.preview ?? recording?.thumbnail;
          if (!image) return null;

          const path = talkPath(slug);
          const href = slide ? `${path}#slide-${slide.id}` : `${path}#recording`;
          const label = slide ? `See slide ${slide.number}` : 'View recording';

          return (
            <li key={slug}>
              <article className={styles.selectedTalk}>
                <div>
                  <p className={styles.previewEvent}>{talk.event}</p>
                  <h4><Link href={path} prefetch={false}>{headline}</Link></h4>
                </div>
                <PreviewArtwork
                  image={thumbnail ? { ...thumbnail, alt: image.alt } : image}
                  href={href}
                  label={`${label}: ${slide?.title ?? talk.title}`}
                  action={label}
                  sizes={thumbnail ? undefined : '(min-width: 76rem) 350px, (min-width: 48rem) 29vw, 108px'}
                  play={!slide}
                />
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ArchiveRow({ appearance }: { appearance: Appearance }) {
  return (
    <article data-appearance-id={appearance.id} className={styles.archiveRow}>
      <div className={styles.archiveDate}>
        <EventLine appearance={appearance} />
        <p>{appearanceFormat(appearance)}</p>
      </div>
      <div className={styles.archiveEntry}>
        <h4><Link href={talkPath(appearance.slug)} prefetch={false}>{appearance.title}</Link></h4>
        <div className={styles.archiveResources}><TalkActions appearance={appearance} compact /></div>
      </div>
    </article>
  );
}

export default function SpeakerPage() {
  const featuredSlide = featuredTalk?.deck?.slides.find(({ id }) => id === editorial.featuredSlideId);
  const groups = years.map((year) => ({
    year,
    rows: appearances.filter((item) => archiveYear(item) === year).map((appearance) => ({
      id: appearance.id,
      topic: appearance.familyKey,
      format: formatKey(appearance),
      content: <ArchiveRow appearance={appearance} />,
    })),
  }));

  return (
    <main className={styles.speaker} aria-labelledby="speaker-title">
      <div className={styles.frame}>
        <header className={styles.intro}>
          <div className={styles.introIdentity}>
            <h1 id="speaker-title">Speaking</h1>
            <p>Eduardo Aparicio Cárdenes</p>
            <p>Senior frontend engineer at Super</p>
          </div>
          <figure className={styles.introPhoto}>
            <TalkImage image={stagePhoto} sizes="(min-width: 48rem) 250px, 108px" />
            <figcaption><Link href="/speaker/sharon-hack-the-visual-2015" prefetch={false}>Hack The Visual</Link><span>London, 2015</span></figcaption>
          </figure>
          <div className={styles.introCopy}>
            <p>I talk about how we design, test and speed up frontends. I’ve shared this work at React Alicante, HalfStack Vienna and JS Monthly London.</p>
            <div className={styles.actions}>
              <a className={styles.textLink} href="#archive">Browse talks <span aria-hidden="true">↓</span></a>
              <a className={styles.textLink} href="#organisers">For organisers <span aria-hidden="true">↓</span></a>
            </div>
          </div>
        </header>

        {featuredTalk && (
          <section className={styles.feature} aria-labelledby="featured-talk">
            <div className={styles.featureLead}>
              <div className={styles.featureCopy}>
                <EventLine appearance={featuredTalk} />
                <h2 id="featured-talk">{editorial.featuredHook}</h2>
                <p className={styles.featureOfficial}>
                  <Link href={talkPath(featuredTalk.slug)} aria-label={featuredTalk.title} prefetch={false}>
                    {featuredTalk.shortTitle ?? featuredTalk.title}
                  </Link>
                </p>
                <p>{editorial.featuredSummary}</p>
              </div>
              {featuredSlide && (
                <figure className={styles.featureArt}>
                  <PreviewArtwork
                    image={featuredSlide.preview}
                    href={`${talkPath(featuredTalk.slug)}#slide-${featuredSlide.id}`}
                    label={`See slide ${featuredSlide.number}: ${featuredSlide.title}`}
                    priority
                  />
                  <figcaption>Slide {featuredSlide.number} · {featuredSlide.title}</figcaption>
                </figure>
              )}
              <div className={styles.featureFooter}>
                <div className={styles.actions}><TalkActions appearance={featuredTalk} /></div>
                <p>{editorial.featuredContext}</p>
              </div>
            </div>
            <SelectedTalks />
          </section>
        )}

        <section className={styles.section} id="archive" aria-labelledby="appearance-archive">
          <h2 id="appearance-archive">Talk archive</h2>
          <SpeakerArchive groups={groups} topics={topics} formats={formats} />
        </section>
        <OrganiserInvite />
      </div>
      <SpeakerJsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Speaking',
        url: absoluteSpeakerUrl('/speaker'),
        description: speakerDescription,
        about: { '@id': absoluteSpeakerUrl(`${BLOG_AUTHOR_PATH}#person`) },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: appearances.map((appearance, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: appearance.title,
            url: absoluteSpeakerUrl(talkPath(appearance.slug)),
          })),
        },
      }} />
    </main>
  );
}
