import Link from 'next/link';
import { appearances, details, familyLabels, talkPath } from '@/lib/speaker/appearances';
import type { Appearance } from '@/lib/speaker/model';
import { getResourceAvailability, getTalkCover } from '@/lib/speaker/resources';
import {
  absoluteSpeakerUrl, EventLine, OrganiserInvite, speakerAuthorTitle, speakerDescription,
  SpeakerJsonLd, speakerMetadata, ResourceTags, TalkActions, TalkImage,
} from './SpeakerContent';
import styles from './Speaker.module.scss';
import { SpeakerArchive } from './SpeakerArchive';

const featured = details.find(({ slug }) => slug === 'aws-ug-uk-2026');
const selected = details.filter((talk) => talk.slug !== featured?.slug && getTalkCover(talk));
const archiveYear = ({ date }: Appearance) => date?.slice(0, 4) ?? 'undated';
const years = Array.from(new Set(appearances.map(archiveYear)));
const topicCounts = new Map<string, number>();
for (const { familyKey } of appearances) topicCounts.set(familyKey, (topicCounts.get(familyKey) ?? 0) + 1);
const topics = Array.from(topicCounts, ([key, count]) => ({
  key,
  count,
  label: familyLabels[key] ?? key[0].toUpperCase() + key.slice(1).replace(/-/g, ' '),
})).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'en-GB'))
  .map(({ key, label }) => ({ key, label }));

export const metadata = speakerMetadata('/speaker', speakerAuthorTitle('Speaking'), speakerDescription, featured && getTalkCover(featured));

export const viewport = { maximumScale: undefined, userScalable: true };

function Artwork({ appearance, featured = false }: { appearance: Appearance; featured?: boolean }) {
  const preview = getTalkCover(appearance);
  const { video } = getResourceAvailability(appearance);
  if (!preview) return null;

  return (
    <figure className={styles.artwork}>
      <Link href={talkPath(appearance.slug)} aria-label={`Open talk: ${appearance.title}`} prefetch={false}>
        <TalkImage image={preview} sizes={featured ? '(min-width: 1200px) 620px, (min-width: 780px) 52vw, 92vw' : '(min-width: 1200px) 380px, (min-width: 1024px) 32vw, (min-width: 688px) 47vw, 92vw'} preload={featured} />
        {video && <span className={styles.playMark} aria-hidden="true">▶</span>}
      </Link>
      {preview.credit && <figcaption>{preview.credit}</figcaption>}
    </figure>
  );
}

function CollectionCard({ appearance }: { appearance: Appearance }) {
  return (
    <article className={styles.collectionCard}>
      <Artwork appearance={appearance} />
      <EventLine appearance={appearance} />
      <h3><Link href={talkPath(appearance.slug)} prefetch={false}>{appearance.title}</Link></h3>
      {appearance.premise && <p>{appearance.premise}</p>}
      <ResourceTags appearance={appearance} />
      <div className={styles.actions}><TalkActions appearance={appearance} /></div>
    </article>
  );
}

function ArchiveRow({ appearance }: { appearance: Appearance }) {
  const family = familyLabels[appearance.familyKey];
  return (
    <li data-appearance-id={appearance.id} className={styles.archiveRow}>
      <EventLine appearance={appearance} />
      <div>
        <h4><Link href={talkPath(appearance.slug)} prefetch={false}>{appearance.title}</Link></h4>
        {appearance.premise && <p>{appearance.premise}</p>}
        {family && <p className={styles.family}>{family}</p>}
      </div>
      <div className={styles.archiveResources}>
        <ResourceTags appearance={appearance} />
        <div className={styles.actions}><TalkActions appearance={appearance} /></div>
      </div>
    </li>
  );
}

export default function SpeakerPage() {
  return (
    <main className={styles.speaker} aria-labelledby="speaker-title">
      <div className={styles.frame}>
        <header className={styles.intro}>
          <p className={styles.kicker}>Speaking</p>
          <h1 id="speaker-title">Ideas from building, breaking and making things better.</h1>
          <div className={styles.introAside}>
            <p>I share stories from real engineering work. What got in our way, how we decided what to change, and what I’d take into the next challenge.</p>
            <div className={styles.actions}>
              <a className={styles.textLink} href="#archive">Browse the archive <span aria-hidden="true">↓</span></a>
              <Link className={styles.textLink} href="/contact">Invite me to speak <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
        </header>

        {featured && (
          <section className={styles.feature} aria-labelledby="featured-talk">
            <Artwork appearance={featured} featured />
            <div className={styles.featureCopy}>
              <p className={styles.kicker}>Featured talk</p>
              <EventLine appearance={featured} />
              <h2 id="featured-talk">{featured.title}</h2>
              <p>{featured.premise}</p>
              <ResourceTags appearance={featured} />
              <div className={styles.actions}><TalkActions appearance={featured} /></div>
            </div>
          </section>
        )}

        {selected.length > 0 && (
          <section className={styles.section} aria-labelledby="selected-talks">
            <h2 id="selected-talks">Selected talks</h2>
            <div className={styles.collection}>
              {selected.map((appearance) => <CollectionCard key={appearance.id} appearance={appearance} />)}
            </div>
          </section>
        )}

        <section className={styles.section} id="archive" aria-labelledby="appearance-archive">
          <h2 id="appearance-archive">Talk archive</h2>
          <SpeakerArchive topics={topics} groups={years.map((year) => ({
            year,
            rows: appearances.filter((appearance) => archiveYear(appearance) === year).map((appearance) => ({
              id: appearance.id, topic: appearance.familyKey, content: <ArchiveRow appearance={appearance} />,
            })),
          }))} />
        </section>
        <OrganiserInvite />
      </div>
      <SpeakerJsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Speaking',
        url: absoluteSpeakerUrl('/speaker'),
        description: speakerDescription,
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
