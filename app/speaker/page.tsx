import Link from 'next/link';
import { appearances, details, familyLabels, talkPath } from '@/lib/speaker/appearances';
import type { Appearance } from '@/lib/speaker/model';
import {
  absoluteSpeakerUrl, EventLine, OrganiserInvite, speakerAuthorTitle, speakerDescription,
  SpeakerJsonLd, speakerMetadata, TalkImage,
} from './SpeakerContent';
import styles from './Speaker.module.scss';

const featured = details.find(({ slug }) => slug === 'aws-ug-uk-2026');
const selected = details.filter(({ slug, recording, deck }) => slug !== featured?.slug && (recording || deck));
const years = Array.from(new Set(appearances.map(({ date }) => date.slice(0, 4))));

export const metadata = speakerMetadata('/speaker', speakerAuthorTitle('Speaking'), speakerDescription, featured?.recording?.thumbnail);

export const viewport = { maximumScale: undefined, userScalable: true };

function Artwork({ appearance, featured = false }: { appearance: Appearance; featured?: boolean }) {
  const thumbnail = appearance.recording?.thumbnail;
  const preview = thumbnail ?? appearance.deck?.slides[0]?.preview;
  if (!preview) return null;

  return (
    <figure className={styles.artwork}>
      <Link href={talkPath(appearance.slug)} aria-label={`Open talk: ${appearance.title}`} prefetch={false}>
        <TalkImage image={preview} sizes={featured ? '(min-width: 1200px) 620px, (min-width: 780px) 52vw, 92vw' : '(min-width: 1200px) 380px, (min-width: 1024px) 32vw, (min-width: 688px) 47vw, 92vw'} preload={featured} />
        {appearance.recording && <span className={styles.playMark} aria-hidden="true">▶</span>}
      </Link>
      <figcaption>{thumbnail?.credit ?? appearance.deck?.credit}</figcaption>
    </figure>
  );
}

function CollectionCard({ appearance }: { appearance: Appearance }) {
  return (
    <article className={styles.collectionCard}>
      <Artwork appearance={appearance} />
      <EventLine appearance={appearance} />
      <h3><Link href={talkPath(appearance.slug)} prefetch={false}>{appearance.title}</Link></h3>
      <p>{appearance.premise}</p>
      <p className={styles.formats}>{[appearance.recording && 'Recording', appearance.deck && 'Slides'].filter(Boolean).join(' · ')}</p>
    </article>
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
              <Link className={styles.primary} href={talkPath(featured.slug)} prefetch={false}>
                Explore the talk <span aria-hidden="true">↗</span>
              </Link>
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
          {years.map((year) => (
            <section key={year} className={styles.year} aria-labelledby={`speaker-${year}`}>
              <h3 id={`speaker-${year}`}>{year}</h3>
              <ul>
                {appearances.filter(({ date }) => date.startsWith(year)).map((appearance) => {
                  const related = details.includes(appearance);
                  const family = familyLabels[appearance.familyKey];
                  return (
                    <li key={appearance.id} className={styles.archiveRow}>
                      <EventLine appearance={appearance} />
                      <div>
                        <h4>{related
                          ? <Link href={talkPath(appearance.slug)} prefetch={false}>{appearance.title}</Link>
                          : <a href={appearance.sourceUrl}>{appearance.title} <span aria-hidden="true">↗</span></a>}</h4>
                        <p>{appearance.premise}</p>
                        {family && <p className={styles.family}>{family}</p>}
                      </div>
                      {(appearance.recording || appearance.deck) && (
                        <span className={styles.formats}>{[appearance.recording && 'Recording', appearance.deck && 'Slides'].filter(Boolean).join(' · ')}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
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
            url: details.includes(appearance) ? absoluteSpeakerUrl(talkPath(appearance.slug)) : appearance.sourceUrl,
          })),
        },
      }} />
    </main>
  );
}
