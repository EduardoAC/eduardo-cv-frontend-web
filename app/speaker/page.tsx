import Link from 'next/link';
import { appearanceFormat, appearances, familyLabels, featuredTalk, talkPath } from '@/lib/speaker/appearances';
import type { Appearance } from '@/lib/speaker/model';
import editorial from '@/content/speaker/editorial.json';
import { BLOG_AUTHOR_PATH } from '@/lib/blog/author';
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
          <div className={styles.introCopy}>
            <h1 id="speaker-title">Speaking</h1>
            <p className={styles.lead}>What I’ve learnt while building software</p>
            <p>I started out showing what we’d built at hackathons. Today I share what my teams and I learn from releasing software, testing it and making it faster. I like leaving people with something they can try for themselves.</p>
            <div className={styles.actions}>
              <a className={styles.textLink} href="#archive">Browse the archive <span aria-hidden="true">↓</span></a>
              <a className={styles.textLink} href="#organisers">For organisers <span aria-hidden="true">↓</span></a>
            </div>
          </div>
          <figure className={styles.introPhoto}>
            <TalkImage image={stagePhoto} sizes="(min-width: 1000px) 430px, (min-width: 768px) 43vw, 88vw" preload />
            <figcaption><Link href="/speaker/sharon-hack-the-visual-2015" prefetch={false}>Showing Sharon at Hack The Visual</Link> · London, June 2015</figcaption>
          </figure>
        </header>

        {featuredTalk && (
          <section className={styles.feature} aria-labelledby="featured-talk">
            <div className={styles.featureCopy}>
              <EventLine appearance={featuredTalk} />
              <h2 id="featured-talk"><Link href={talkPath(featuredTalk.slug)} prefetch={false}>{featuredTalk.shortTitle ?? featuredTalk.title}</Link></h2>
              <p>{featuredTalk.premise}</p>
              <div className={styles.actions}><TalkActions appearance={featuredTalk} /></div>
            </div>
            <p className={styles.featureAside}>{editorial.featuredContext}</p>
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
