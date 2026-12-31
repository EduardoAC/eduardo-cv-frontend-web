import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BLOG_AUTHOR_PERSON_PATH } from '@/lib/blog/author';
import { getPostMetaBySlug } from '@/lib/blog/markdown';
import { buildTopicPath, getBlogTopicBySlug } from '@/lib/blog/topics';
import Breadcrumbs from '@/components/content/Breadcrumbs';
import { appearanceFormat, appearances, familyBlogTopics, familyLabels, getAppearanceById, getAppearanceDetail, talkPath } from '@/lib/speaker/appearances';
import type { SpeakerResource } from '@/lib/speaker/model';
import { getResourceAvailability, getTalkCover, isIndexableTalk } from '@/lib/speaker/resources';
import Image from '@/components/SiteImage';
import { RecordingPanel } from '../RecordingPanel';
import { ShareActions } from '../ShareActions';
import { SlideViewer } from '../SlideViewer';
import { SlideNotes } from '../SlideNotes';
import { TrackedSpeakerLink } from '../TrackedSpeakerLink';
import {
  absoluteSpeakerUrl, EventLine, ResourceAvailability, SpeakerInvitation, speakerAuthorTitle, SpeakerJsonLd, speakerMetadata, TalkActions, TalkImage,
} from '../SpeakerContent';
import styles from '../Speaker.module.scss';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

const standaloneMetadataTitleIds = new Set(['halfstack-vienna-2026', 'react-alicante-2026', 'cityjs-london-2026']);

export function generateStaticParams() {
  return appearances.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const talk = getAppearanceDetail((await params).slug);
  if (!talk) notFound();
  const editorialTitle = talk.seo?.title ?? talk.shortTitle ?? talk.title;
  const metadataTitle = standaloneMetadataTitleIds.has(talk.id) ? editorialTitle : speakerAuthorTitle(editorialTitle);
  const metadata = speakerMetadata(talkPath(talk.slug), metadataTitle,
    talk.seo?.description ?? talk.premise ?? `${talk.title}, with Eduardo Aparicio Cardenes.`, getTalkCover(talk));
  return isIndexableTalk(talk) ? metadata : { ...metadata, robots: { index: false, follow: true } };
}

function ResourceLinks({ resources }: { resources: SpeakerResource[] }) {
  return <ul>{resources.map((resource) => {
    if ('href' in resource) {
      return <li key={resource.href}><a href={resource.href}>{resource.title}</a></li>;
    }
    const target = getAppearanceById(resource.appearanceId);
    return target && <li key={resource.appearanceId}>
      <Link href={talkPath(target.slug)} prefetch={false}>{resource.title}</Link>
    </li>;
  })}</ul>;
}

export default async function TalkPage({ params }: Props) {
  const talk = getAppearanceDetail((await params).slug);
  if (!talk) notFound();

  const url = absoluteSpeakerUrl(talkPath(talk.slug));
  const { video, slides, pending } = getResourceAvailability(talk);
  const cover = getTalkCover(talk);
  const source = talk.sourceUrl !== video?.watchUrl ? talk.sourceUrl : undefined;
  const scope = { talk_id: talk.familyKey, appearance_id: talk.id, work_id: talk.workKey, surface: 'talk_detail' } as const;
  const related = (talk.detail?.relatedArticles ?? []).flatMap((article) => {
    const post = getPostMetaBySlug(typeof article === 'string' ? article : article.slug);
    return post ? [{ slug: post.slug, title: typeof article === 'string' ? post.title : article.title }] : [];
  });
  const topicSlug = familyBlogTopics[talk.familyKey];
  const blogTopic = topicSlug && getBlogTopicBySlug(topicSlug);
  const resources = talk.detail?.resources ?? [];
  const introduction = [talk.detail?.introduction ?? talk.premise ?? []].flat();
  const sectionGroup = talk.detail?.sectionGroup;
  const sections = sectionGroup?.sections.map(({ title, body, resources }) => (
    <div key={title} className={styles.resources}>
      <h3>{title}</h3>
      {[body].flat().map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      {!!resources?.length && <ResourceLinks resources={resources} />}
    </div>
  ));
  const versions = talk.workKey ? appearances.filter(({ id, workKey }) => id !== talk.id && workKey === talk.workKey) : [];
  const breadcrumbs = [
    { label: 'Home', href: '/' },
    { label: 'Speaking', href: '/speaker' },
    { label: talk.shortTitle ?? talk.title },
  ];

  return (
    <main className={styles.speaker} aria-labelledby="talk-title">
      <div className={`${styles.frame} ${styles.detailFrame}`}>
        <header className={styles.talkHeader}>
          <Breadcrumbs items={breadcrumbs} />
          <div className={styles.talkByline}>
            <EventLine appearance={talk} />
            <p>{appearanceFormat(talk)}</p>
          </div>
          <h1 id="talk-title">{talk.title}</h1>
          {introduction.map((paragraph) => <p key={paragraph} className={styles.talkPremise}>{paragraph}</p>)}
          {pending && <ResourceAvailability appearance={talk} />}
          <div className={styles.actions}>
            <TalkActions appearance={talk} local />
            <ShareActions title={talk.title} url={url} scope={scope} subject="talk" />
          </div>
        </header>
        {talk.format === 'demonstration' && talk.cover && <figure className={styles.introPhoto}>
          <TalkImage image={talk.cover} sizes="(min-width: 1160px) 680px, 90vw" preload />
          <figcaption>{talk.cover.credit}</figcaption>
        </figure>}
        {/* The recording cover opens the page unless a demonstration photo comes first. */}
        {video && <RecordingPanel recording={video} coverCredit={slides ? undefined : cover?.credit}
          coverImage={cover && <Image src={cover.src} alt={cover.alt} width={cover.width} height={cover.height}
            sizes="(min-width: 1160px) 1060px, 92vw" preload={!(talk.format === 'demonstration' && talk.cover)} />}
          title={talk.title} scope={scope} podcast={talk.format === 'podcast'} />}
        {slides && (
          <SlideViewer
            deck={{ id: slides.id, revision: slides.revision, slides: slides.slides, pdf: slides.pdf, credit: slides.credit }}
            title={talk.title} url={url} scope={scope} prioritiseOpening={!video}
          >
            <SlideNotes slides={slides.slides} />
          </SlideViewer>
        )}

        {talk.detail && <div className={styles.context}>
          <section aria-labelledby="talk-background" className={sectionGroup && !sectionGroup.title ? styles.background : undefined}>
            <h2 id="talk-background">{talk.format === 'podcast' ? 'About the conversation' : talk.format === 'demonstration' ? 'Behind the demonstration' : 'Behind the talk'}</h2>
            {talk.detail.background.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {!sectionGroup?.title && sections}
          </section>
          {sectionGroup?.title && <section aria-labelledby="talk-sections">
            <h2 id="talk-sections">{sectionGroup.title}</h2>
            {sections}
          </section>}
          {talk.detail.playbook && (
            <section className={styles.playbook} aria-labelledby="talk-playbook">
              <h2 id="talk-playbook">{talk.detail.playbook.title}</h2>
              <ol>{talk.detail.playbook.steps.map((step) => <li key={step}>{step}</li>)}</ol>
            </section>
          )}
          {!!talk.detail.takeaways?.length && (
            <section className={styles.takeaways} aria-labelledby="talk-takeaways">
              <h2 id="talk-takeaways">{talk.detail.takeawaysTitle ?? 'Key takeaways'}</h2>
              <ul>{talk.detail.takeaways.map((takeaway) => <li key={takeaway}>{takeaway}</li>)}</ul>
            </section>
          )}
          {talk.detail.conclusion && <section className={styles.conclusion} aria-labelledby="talk-conclusion">
            <h2 id="talk-conclusion">Conclusion</h2>
            <p>{talk.detail.conclusion}</p>
          </section>}
        </div>}

        <div className={styles.followUp}>
          {versions.length > 0 && <section className={styles.resources} aria-labelledby="talk-versions">
            <h2 id="talk-versions">Other versions of this talk</h2>
            <ul>{versions.map((appearance) => (
              <li key={appearance.id}><Link href={talkPath(appearance.slug)} prefetch={false}>{appearance.event ?? appearance.title}</Link></li>
            ))}</ul>
          </section>}
          <nav className={styles.topicBack} aria-label="Talk sources and archive">
            {source && <a href={source}>{talk.format === 'podcast' ? 'Episode source' : talk.format === 'demonstration' ? 'Original project submission' : 'Event source'}</a>}
            {talk.format !== 'demonstration' && (
              <Link href={`/speaker?topic=${talk.familyKey}#archive`} prefetch={false}>More on {familyLabels[talk.familyKey]?.toLowerCase() ?? talk.familyKey.replace(/-/g, ' ')}</Link>
            )}
            {blogTopic && <Link href={buildTopicPath(blogTopic.slug)} prefetch={false}>
              Articles on {blogTopic.name.toLowerCase()}
            </Link>}
            <Link href="/speaker#archive" prefetch={false}>Talk archive</Link>
          </nav>
          {resources.length > 0 && (
            <section className={styles.resources} aria-labelledby="talk-resources">
              <h2 id="talk-resources">Resources</h2>
              <ResourceLinks resources={resources} />
            </section>
          )}
          {talk.id === 'mentorship-at-scale' && (
            <section className={styles.resources} aria-labelledby="mentor-next-step">
              <h2 id="mentor-next-step">Explore one-to-one mentoring</h2>
              <p>If you&apos;re working through similar challenges in your own engineering career, explore how I approach one-to-one mentorship.</p>
              <Link href="/mentoring" prefetch={false}>Explore mentoring</Link>
            </section>
          )}
          {talk.id === 'can-ai-take-this' && (
            <p>I first got to know Vishakha through mentoring. <Link href="/mentoring#approach" prefetch={false}>See how I work with engineers</Link>.</p>
          )}
          {related.length > 0 && (
            <section className={styles.resources} aria-labelledby="talk-reading">
              <h2 id="talk-reading">Related reading</h2>
              <ul>{related.map((post) => <li key={post.slug}><TrackedSpeakerLink
                action="talk_related_article_click" scope={{ ...scope, article_id: post.slug }} href={`/blog/${post.slug}`}
              >{post.title}</TrackedSpeakerLink></li>)}</ul>
            </section>
          )}
        </div>
        <SpeakerInvitation scope={scope} />
      </div>
      <SpeakerJsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map(({ label, href }, index) => ({
          '@type': 'ListItem', position: index + 1, name: label, item: href ? absoluteSpeakerUrl(href) : url,
        })),
      }} />
      {isIndexableTalk(talk) && <SpeakerJsonLd data={{
        '@context': 'https://schema.org',
        '@type': talk.format === 'podcast' ? 'PodcastEpisode' : 'CreativeWork',
        '@id': `${url}#work`,
        name: talk.title,
        ...(introduction.length && { description: introduction.join(' ') }),
        ...(talk.seo && { about: { '@type': 'Thing', name: talk.seo.subject } }),
        url,
        ...(talk.format === 'podcast' ? { contributor: { '@id': absoluteSpeakerUrl(BLOG_AUTHOR_PERSON_PATH) } } :
          talk.format === 'demonstration' ? {} : { creator: { '@id': absoluteSpeakerUrl(BLOG_AUTHOR_PERSON_PATH) } }),
        citation: Array.from(new Set([
          talk.sourceUrl, video?.watchUrl, ...related.map(({ slug }) => absoluteSpeakerUrl(`/blog/${slug}`)),
        ].filter(Boolean))),
      }} />}
    </main>
  );
}
