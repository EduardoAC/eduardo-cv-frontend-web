import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAllPosts } from '@/lib/blog/markdown';
import { appearances, details, getAppearanceDetail, talkPath } from '@/lib/speaker/appearances';
import { RecordingPanel } from '../RecordingPanel';
import { ShareActions } from '../ShareActions';
import { SlideViewer } from '../SlideViewer';
import {
  absoluteSpeakerUrl, EventLine, OrganiserInvite, speakerAuthorTitle, SpeakerJsonLd, speakerMetadata,
} from '../SpeakerContent';
import styles from '../Speaker.module.scss';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const viewport = { maximumScale: undefined, userScalable: true };

export function generateStaticParams() {
  return details.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const talk = getAppearanceDetail((await params).slug);
  if (!talk) notFound();
  return speakerMetadata(talkPath(talk.slug), speakerAuthorTitle(talk.title), talk.premise,
    talk.recording?.thumbnail ?? talk.deck?.slides[0]?.preview);
}

export default async function TalkPage({ params }: Props) {
  const talk = getAppearanceDetail((await params).slug);
  if (!talk?.detail) notFound();

  const url = absoluteSpeakerUrl(talkPath(talk.slug));
  const scope = { talk_id: talk.familyKey, appearance_id: talk.id, surface: 'talk_detail' } as const;
  const posts = getAllPosts();
  const related = talk.detail.relatedArticles?.map((slug) => posts.find((post) => post.slug === slug));
  const siblings = appearances.filter(({ id, familyKey }) => id !== talk.id && familyKey === talk.familyKey);

  return (
    <main className={styles.speaker} aria-labelledby="talk-title">
      <div className={`${styles.frame} ${styles.detailFrame}`}>
        <header className={styles.talkHeader}>
          <Link href="/speaker" className={styles.textLink}><span aria-hidden="true">←</span> All talks</Link>
          <EventLine appearance={talk} />
          <h1 id="talk-title">{talk.title}</h1>
          <p className={styles.talkPremise}>{talk.premise}</p>
          <div className={styles.actions}>
            {talk.recording && <a className={styles.primary} href="#recording">Recording <span aria-hidden="true">↓</span></a>}
            {talk.deck && <a className={styles.primary} href="#slides">Slides <span aria-hidden="true">↓</span></a>}
            <ShareActions title={talk.title} url={url} scope={scope} subject="talk" />
          </div>
        </header>

        {talk.recording && <RecordingPanel recording={talk.recording} title={talk.title} scope={scope} />}
        {talk.deck && <SlideViewer deck={talk.deck} title={talk.title} url={url} slug={talk.slug} scope={scope} />}

        <div className={styles.context}>
          <section aria-labelledby="talk-background">
            <h2 id="talk-background">Behind the talk</h2>
            {talk.detail.background.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
          {!!talk.detail.takeaways?.length && (
            <section className={styles.takeaways} aria-labelledby="talk-takeaways">
              <h2 id="talk-takeaways">Takeaways</h2>
              <ul>{talk.detail.takeaways.map((takeaway) => <li key={takeaway}>{takeaway}</li>)}</ul>
            </section>
          )}
        </div>

        {!!related?.length && (
          <section className={styles.resources} aria-labelledby="talk-reading">
            <h2 id="talk-reading">Related reading</h2>
            <ul>{related.map((post) => post && <li key={post.slug}><Link href={`/blog/${post.slug}`} prefetch={false}>{post.title}</Link></li>)}</ul>
          </section>
        )}

        <section className={styles.resources} aria-labelledby="talk-event">
          <h2 id="talk-event">The event</h2>
          <ul>
            <li><a href={talk.sourceUrl}>{talk.event} <span aria-hidden="true">↗</span></a></li>
            {siblings.map((appearance) => (
              <li key={appearance.id}>{details.includes(appearance)
                ? <Link href={talkPath(appearance.slug)} prefetch={false}>{appearance.event}</Link>
                : <a href={appearance.sourceUrl}>{appearance.event} <span aria-hidden="true">↗</span></a>}</li>
            ))}
          </ul>
        </section>
        <OrganiserInvite />
      </div>
      <SpeakerJsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Speaking', item: absoluteSpeakerUrl('/speaker') },
          { '@type': 'ListItem', position: 2, name: talk.title, item: url },
        ],
      }} />
    </main>
  );
}
