import Link from 'next/link';
import Image from '@/components/SiteImage';
import { AUTHOR_NAME, AUTHOR_POSITIONING } from '@/lib/identity';
import { appearanceFormat, appearances, familyLabels, formatLabel, getAppearanceById, talkPath } from '@/lib/speaker/appearances';
import type { Appearance } from '@/lib/speaker/model';
import editorial from '@/content/speaker/editorial.json';
import { BLOG_AUTHOR_PERSON_PATH } from '@/lib/blog/author';
import { getLatestRecordedTalks, getResourceAvailability, getTalkCover } from '@/lib/speaker/resources';
import { SpeakerArchive } from './SpeakerArchive';
import {
  absoluteSpeakerUrl, EventLine, ResourceAvailability, SpeakerInvitation, speakerAuthorTitle, speakerDescription,
  SpeakerJsonLd, speakerMetadata, TalkActions, TalkImage,
} from './SpeakerContent';
import styles from './Speaker.module.scss';
import { getSiteImageDimensions } from '@/lib/images/siteImageData';

const archiveYear = ({ date }: Appearance) => date?.slice(0, 4) ?? 'undated';
const featuredTalk = getAppearanceById(editorial.featured);
const speakingAppearances = appearances.filter(({ format }) => format !== 'demonstration');
const repeatedTitles = new Set(speakingAppearances
  .map(({ title }) => title)
  .filter((title, index, titles) => titles.indexOf(title) !== index));
const years = Array.from(new Set(speakingAppearances.map(archiveYear)));
const formatKey = (appearance: Appearance) => appearance.format ?? appearance.status;
const topics = Array.from(new Set(speakingAppearances.map(({ familyKey }) => familyKey)))
  .map((key) => ({ key, label: familyLabels[key] ?? key.replace(/-/g, ' ') }))
  .sort((a, b) => a.label.localeCompare(b.label, 'en-GB'));
const formats = Array.from(new Map(speakingAppearances.map((appearance) => [
  formatKey(appearance), { key: formatKey(appearance), label: formatLabel(appearance) },
])).values());

export const metadata = speakerMetadata('/speaker', speakerAuthorTitle('Technical Conference Talks, Recordings and Slides'), speakerDescription,
  featuredTalk && getTalkCover(featuredTalk));

const introSpeakerImage = '/images/speaker/eduardo-aparicio-cardenes-react-alicante-2026.webp'

function TalkPreview({ appearance, featured = false }: { appearance: Appearance; featured?: boolean }) {
  const path = talkPath(appearance.slug);
  const { video, slides } = getResourceAvailability(appearance);
  const cover = getTalkCover(appearance);
  const href = video ? `${path}#recording` : slides ? `${path}#slides` : path;
  const recordingLabel = featured ? undefined : appearance.format === 'podcast' ? 'Watch episode' : 'Watch recording';
  const label = video ? recordingLabel ?? 'View recording' : slides ? 'View slides' : 'View talk details';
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
        <div className={`${styles.actions} ${styles.previewActions}`}><TalkActions appearance={appearance} recordingLabel={recordingLabel} /></div>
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
        {repeatedTitles.has(appearance.title) && appearance.seo?.subject && <p>{appearance.seo.subject}</p>}
        <div className={styles.archiveResources}><TalkActions appearance={appearance} compact /></div>
      </div>
    </article>
  );
}

export default function SpeakerPage() {
  const latestRecordings = getLatestRecordedTalks(appearances, featuredTalk?.id);
  const groups = years.map((year) => ({
    year,
    rows: speakingAppearances.filter((item) => archiveYear(item) === year).map((appearance) => ({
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
          <div className={styles.introContent}>
            <div className={styles.introIdentity}>
              <h1 id="speaker-title">Speaking</h1>

              <div className={styles.introByline}>
                <p>{AUTHOR_NAME}</p>
                <p>{AUTHOR_POSITIONING}</p>
              </div>
            </div>

            <div className={styles.introCopy}>
              <p className={styles.introLead}>
                Sharing real-world engineering stories to help us build
                better software, deliver value faster and move forward
                with confidence.
              </p>

              <p>
                Through my conference talks and meetups, I explore frontend
                architecture, web performance, outside-in testing, API design
                and continuous delivery. I go beyond the technical
                implementation to share the decisions, trade-offs, experiments
                and measurable outcomes behind building and scaling
                software products.
              </p>

              <p>
                Explore conference recordings, presentation slides and lessons
                from React Alicante, HalfStack, CityJS, AWS User Group and
                JS Monthly London. I hope you discover new perspectives,
                challenge existing assumptions and find ideas worth bringing
                back to your team.
              </p>

              <div className={styles.actions}>
                <a className={`${styles.textLink} ${styles.secondaryAction}`} href="#archive">
                  Browse talks
                </a>

                <a className={`${styles.textLink} ${styles.secondaryAction}`} href="#speaker-invitation">
                  For organisers
                </a>
              </div>
            </div>
          </div>

          <figure className={styles.introPhoto}>
            <Image
              src={introSpeakerImage}
              preload
              {...getSiteImageDimensions(introSpeakerImage, {
                width: 720,
                height: 540,
              })}
              sizes="(min-width: 78.125rem) 400px, (min-width: 54rem) 32vw, (min-width: 29rem) 400px, 90vw"
              alt="Eduardo Aparicio Cardenes presenting payment platform performance at React Alicante 2026"
            />
            <figcaption>React Alicante · September 2026</figcaption>
          </figure>
        </header>

        {featuredTalk && (
          <section aria-labelledby="featured-talk">
            <TalkPreview appearance={featuredTalk} featured />
          </section>
        )}
        {latestRecordings.length > 0 && (
          <section className={styles.selectedTalks} id="selected-talks" aria-labelledby="latest-recorded-talks">
            <h2 id="latest-recorded-talks">Latest recorded talks</h2>
            <ul>{latestRecordings.map((talk) => <li key={talk.id}><TalkPreview appearance={talk} /></li>)}</ul>
          </section>
        )}

        <section className={styles.section} id="archive" aria-labelledby="appearance-archive">
          <h2 id="appearance-archive">Talk archive</h2>
          <SpeakerArchive groups={groups} topics={topics} formats={formats} />
        </section>
        <SpeakerInvitation />
      </div>
      <SpeakerJsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Speaking',
        url: absoluteSpeakerUrl('/speaker'),
        description: speakerDescription,
        about: { '@id': absoluteSpeakerUrl(BLOG_AUTHOR_PERSON_PATH) },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: speakingAppearances.map((appearance, index) => ({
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
