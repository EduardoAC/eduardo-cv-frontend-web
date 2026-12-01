import Link from 'next/link';
import { appearanceFormat, appearances, familyLabels, featuredTalk, getAppearanceDetail, talkPath } from '@/lib/speaker/appearances';
import type { Appearance } from '@/lib/speaker/model';
import editorial from '@/content/speaker/editorial.json';
import { BLOG_AUTHOR_PATH } from '@/lib/blog/author';
import { getResourceAvailability, getTalkCover } from '@/lib/speaker/resources';
import { SpeakerArchive } from './SpeakerArchive';
import {
  absoluteSpeakerUrl, EventLine, OrganiserInvite, ResourceAvailability, speakerAuthorTitle, speakerDescription,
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

function TalkPreview({ appearance, featured = false }: { appearance: Appearance; featured?: boolean }) {
  const path = talkPath(appearance.slug);
  const { video, slides } = getResourceAvailability(appearance);
  const cover = getTalkCover(appearance);
  const href = video ? `${path}#recording` : slides ? `${path}#slides` : path;
  const label = video ? 'View recording' : slides ? 'View slides' : 'View talk details';
  const sizes = featured ? '(min-width: 80rem) 610px, (min-width: 48rem) 50vw, 90vw'
    : '(min-width: 80rem) 354px, (min-width: 64rem) 29vw, (min-width: 48rem) 43vw, 90vw';
  const Heading = featured ? 'h2' : 'h3';
  return (
    <article className={featured ? styles.featureLead : styles.selectedTalk}>
      {cover && <figure className={styles.featureArt}>
        <Link className={styles.previewArtwork} href={href} aria-label={`${label}: ${appearance.title}`} prefetch={false}>
          <TalkImage image={cover} sizes={sizes} preload={featured} />
          {video && <span className={styles.previewPlay} aria-hidden="true">▶</span>}
        </Link>
        {featured && (slides || cover.credit) && (
          <figcaption>{[slides && 'Opening slide', cover.credit].filter(Boolean).join(' · ')}</figcaption>
        )}
      </figure>}
      <div className={styles.previewCopy}>
        {featured && <p className={styles.kicker}>Featured talk</p>}
        <EventLine appearance={appearance} />
        <Heading id={featured ? 'featured-talk' : undefined}>
          <Link href={path} prefetch={false}>{appearance.title}</Link>
        </Heading>
        {appearance.premise && <p>{appearance.premise}</p>}
        <ResourceAvailability appearance={appearance} />
        <div className={`${styles.actions} ${styles.previewActions}`}><TalkActions appearance={appearance} paired /></div>
      </div>
    </article>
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
  const selected = editorial.selected.map(getAppearanceDetail)
    .filter((talk) => talk !== undefined)
    .filter(({ id }) => id !== featuredTalk?.id);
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
          <section aria-labelledby="featured-talk">
            <TalkPreview appearance={featuredTalk} featured />
          </section>
        )}
        {selected.length > 0 && (
          <section className={styles.selectedTalks} aria-labelledby="selected-talks">
            <h2 id="selected-talks">Selected talks</h2>
            <ul>{selected.map((talk) => <li key={talk.id}><TalkPreview appearance={talk} /></li>)}</ul>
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
