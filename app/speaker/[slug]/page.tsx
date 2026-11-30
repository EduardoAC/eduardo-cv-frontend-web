import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAllPosts } from '@/lib/blog/markdown';
import Breadcrumbs from '@/components/blog/Breadcrumbs';
import { appearances, getAppearanceDetail, talkPath } from '@/lib/speaker/appearances';
import { getResourceAvailability, getTalkCover, isIndexableTalk } from '@/lib/speaker/resources';
import { RecordingPanel } from '../RecordingPanel';
import { ShareActions } from '../ShareActions';
import { SlideViewer } from '../SlideViewer';
import {
  absoluteSpeakerUrl, EventLine, OrganiserInvite, ResourceAvailability, speakerAuthorTitle, SpeakerJsonLd, speakerMetadata, TalkActions,
} from '../SpeakerContent';
import styles from '../Speaker.module.scss';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const viewport = { maximumScale: undefined, userScalable: true };

export function generateStaticParams() {
  return appearances.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const talk = getAppearanceDetail((await params).slug);
  if (!talk) notFound();
  const metadata = speakerMetadata(talkPath(talk.slug), speakerAuthorTitle(talk.title),
    talk.premise ?? `${talk.title}, a talk by Eduardo Aparicio Cárdenes.`, getTalkCover(talk));
  return isIndexableTalk(talk) ? metadata : { ...metadata, robots: { index: false, follow: true } };
}

export default async function TalkPage({ params }: Props) {
  const talk = getAppearanceDetail((await params).slug);
  if (!talk) notFound();

  const url = absoluteSpeakerUrl(talkPath(talk.slug));
  const { video, slides } = getResourceAvailability(talk);
  const scope = { talk_id: talk.familyKey, appearance_id: talk.id, surface: 'talk_detail' } as const;
  const articleSlugs = talk.detail?.relatedArticles ?? [];
  const posts = articleSlugs.length ? getAllPosts() : [];
  const related = articleSlugs.flatMap((slug) => {
    const post = posts.find((candidate) => candidate.slug === slug);
    return post ? [post] : [];
  });
  const siblings = appearances.filter(({ id, familyKey }) => id !== talk.id && familyKey === talk.familyKey);
  const breadcrumbs = [
    { label: 'Home', href: '/' },
    { label: 'Speaking', href: '/speaker' },
    { label: talk.title },
  ];

  return (
    <main className={styles.speaker} aria-labelledby="talk-title">
      <div className={`${styles.frame} ${styles.detailFrame}`}>
        <header className={styles.talkHeader}>
          <Breadcrumbs items={breadcrumbs} className={styles.breadcrumbs} />
          <EventLine appearance={talk} />
          <h1 id="talk-title">{talk.title}</h1>
          {talk.premise && <p className={styles.talkPremise}>{talk.premise}</p>}
          <ResourceAvailability appearance={talk} />
          <div className={styles.actions}>
            <TalkActions appearance={talk} local />
            <ShareActions title={talk.title} url={url} scope={scope} subject="talk" />
          </div>
        </header>

        {video && <RecordingPanel recording={video} cover={getTalkCover(talk)} title={talk.title} scope={scope} />}
        {slides && <SlideViewer
          deck={{ id: slides.id, revision: slides.revision, slides: slides.slides, pdf: slides.pdf, credit: slides.credit }}
          title={talk.title} url={url} scope={scope} prioritiseOpening={!video}
        />}

        {talk.detail && <div className={styles.context}>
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
        </div>}

        {related.length > 0 && (
          <section className={styles.resources} aria-labelledby="talk-reading">
            <h2 id="talk-reading">Related reading</h2>
            <ul>{related.map((post) => <li key={post.slug}><Link href={`/blog/${post.slug}`} prefetch={false}>{post.title}</Link></li>)}</ul>
          </section>
        )}

        {(talk.sourceUrl || siblings.length > 0) && <section className={styles.resources} aria-labelledby="talk-event">
          <h2 id="talk-event">{talk.sourceUrl && siblings.length === 0 ? 'The event' : 'Related appearances'}</h2>
          <ul>
            {talk.sourceUrl && <li><a href={talk.sourceUrl}>{talk.event ?? 'Event listing'} <span aria-hidden="true">↗</span></a></li>}
            {siblings.map((appearance) => (
              <li key={appearance.id}><Link href={talkPath(appearance.slug)} prefetch={false}>{appearance.event ?? appearance.title}</Link></li>
            ))}
          </ul>
        </section>}
        <OrganiserInvite />
      </div>
      <SpeakerJsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map(({ label, href }, index) => ({
          '@type': 'ListItem', position: index + 1, name: label, item: href ? absoluteSpeakerUrl(href) : url,
        })),
      }} />
    </main>
  );
}
