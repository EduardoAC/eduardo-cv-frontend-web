import type { Metadata } from 'next';
import Image from 'next/image';
import { BLOG_AUTHOR_PERSON_PATH } from '@/lib/blog/author';
import { getSiteImageDimensions, getSiteImageEntry } from '@/lib/images/siteImageData';
import {
  adplistCommunityStatistics, bookingEvidence, featuredMentoringStory, mentoringExcellenceLetter, mentoringRankings, mentoringSessionsTotal, topMentorRanking,
} from '@/lib/mentoring/evidence';
import {
  approvedMedia, approachSteps, helpTopics, mentoringArticles, mentoringRecording, platformNames, type MentorImage,
} from './data';
import styles from './MentorProfile.module.scss';
import { MentorIcon } from './MentorIcon';
import ReviewsGrid from './ReviewsGrid';
import { TrackedMentorLink } from './TrackedMentorLink';
import { legacyArchive } from './testimonials';

const path = '/mentoring';
const quotePreview = process.env.MENTOR_TESTIMONIAL_PREVIEW === '1';
const featuredQuotePreview = quotePreview || process.env.NODE_ENV === 'development';
const siteUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').replace(/\/$/, '');
const title = 'Software Engineering Mentor & Career Mentoring | Eduardo Aparicio Cardenes';
const platforms = (['adplist', 'mentoring-club'] as const).filter(id => bookingEvidence[id].status === 'active');
const description = 'Grow your software engineering career through one-to-one mentoring. Get guidance on frontend architecture, technical interviews, career progression and engineering leadership.';
const socialImage = {
  url: '/images/profiles/mentor-profile-490px.png',
  width: 490,
  height: 490,
  alt: 'Illustration for Eduardo Aparicio Cardenes’s mentoring profile',
};

export const metadata: Metadata = {
  title,
  description,
  ...(featuredQuotePreview && { robots: { index: false, follow: false } }),
  alternates: { canonical: path },
  openGraph: { type: 'website', url: path, title, description, images: [socialImage] },
  twitter: { card: 'summary', title, description, images: [socialImage] },
};

const pageSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': siteUrl + path + '#webpage',
  url: siteUrl + path,
  name: title,
  description,
  mainEntity: { '@id': siteUrl + BLOG_AUTHOR_PERSON_PATH },
};

// The highest tiers lead the achievements, each badge linking to the credential that proves it;
// every ranking stays one click away in the credential list.
type Achievement = {
  title: string;
  badge: { src: string; shape: 'medal' | 'tile'; stacked?: boolean };
  proof: { label: string; href: string; description: string }[];
};

const badgeArt = '/assets/mentoring-credentials/badges/';
const headlineTiers = [10, 50] as const;
const timesHeld = (count: number) => count === 1 ? '' : count === 2 ? ', twice' : `, ${count} times`;
const shortMonth = (yearMonth: string) => new Date(yearMonth + '-01T00:00:00Z')
  .toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
const shortPeriod = ({ start, end }: { start: string; end: string }) => `${shortMonth(start)} to ${shortMonth(end)} ${end.slice(0, 4)}`;
const letterBadgeArt: Record<string, string> = {
  'Outstanding Mentor': 'mentoring-club-outstanding-mentor.webp',
  'Certified Mentor': 'mentoring-club-certified-mentor.webp',
};

const achievements: Achievement[] = [
  ...headlineTiers.flatMap(tier => {
    const held = mentoringRankings.filter(entry => entry.tier === tier);
    if (!held.length) return [];
    const title = `Top ${tier} ${held[0].area} mentor${timesHeld(held.length)}`;
    return [{
      title,
      badge: { src: `${badgeArt}adplist-top-${tier}.svg`, shape: 'medal' as const, stacked: held.length > 1 },
      // Accessible names start with the visible text, so voice control users can say what they see (WCAG 2.5.3).
      proof: held.map(({ period, copy, area }) => ({
        label: shortPeriod(period),
        href: copy,
        description: `${shortPeriod(period)}, Top ${tier} ${area} mentor credential`,
      })),
    }];
  }),
  ...[...mentoringExcellenceLetter.badges].reverse().map(title => ({
    title,
    badge: { src: badgeArt + letterBadgeArt[title], shape: 'tile' as const },
    proof: [{
      label: 'Excellence letter (PDF)',
      href: mentoringExcellenceLetter.file,
      description: `Excellence letter (PDF) confirming the ${title} badge`,
    }],
  })),
];

// Keep words such as "Front-end" whole when a badge title wraps.
const keepHyphenatedWords = (title: string) => title.split(/(\S+-\S+)/).map((part, index) =>
  index % 2 ? <span className={styles.nowrap} key={part}>{part}</span> : part);

const bookingImage = approvedMedia.booking;
const bookingSrcSet = getSiteImageEntry(bookingImage.src)?.variants
  .map(({ src, width }) => `${src} ${width / bookingImage.width}x`).join(', ');

function MentorMedia({ image, sizes, preload }: { image: MentorImage; sizes: string; preload?: boolean }) {
  const { width, height } = getSiteImageDimensions(image.src, image);
  return <Image src={image.src} width={width} height={height} alt={image.alt} sizes={sizes} preload={preload} />;
}

export default function MentorProfilePage() {
  const story = featuredMentoringStory;
  const letter = mentoringExcellenceLetter;
  const storyAction = { name: 'mentor_recording_click', value: 'unfiltered_engineer' } as const;
  const recordingAction = { name: 'mentor_recording_click', value: 'mentorship_at_scale' } as const;
  const { href: adplistProfile, profileConfirmed, sessionMinutes } = bookingEvidence.adplist;

  return (
    <main className={styles.profile} aria-labelledby="mentor-title">
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(pageSchema).replace(/</g, '\\u003c'),
      }} />
      <header id="top" tabIndex={-1} className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>Software engineering mentorship</p>
          <h1 id="mentor-title">Become the engineer you want to be.</h1>
          <p>Growing as an engineer is about more than mastering technologies. It&apos;s about developing the confidence to make decisions, communicate your ideas and take ownership of your career.</p>
          <p>My goal isn&apos;t to give you all the answers. It&apos;s to help you develop the tools, perspective and confidence to find them yourself.</p>
          <div className={styles.actions}>
            <TrackedMentorLink className={styles.primaryAction} href="#booking" action={{ name: 'mentor_booking_section_click' }}>Explore mentoring options</TrackedMentorLink>
            <TrackedMentorLink className={styles.action} href="#testimonials" action={{ name: 'mentor_testimonials_click' }}>Read mentee feedback</TrackedMentorLink>
          </div>
          <p className={styles.supporting}>I’m Eduardo, a product engineer offering one-to-one mentorship. My background includes <a href="/resume">Staff and Principal experience</a> in frontend platforms.</p>
        </div>
        {approvedMedia.hero && (
          <figure className={styles.heroMedia}>
            <MentorMedia image={approvedMedia.hero} sizes="(min-width: 78rem) 390px, (min-width: 54rem) 35vw, 90vw" preload />
          </figure>
        )}
      </header>

      <section id="mentoring-impact" className={styles.impact} aria-labelledby="impact-title">
        <div>
          <h2 id="impact-title">Mentoring impact</h2>
        </div>
        <dl className={styles.metrics}>
          <div><dt><MentorIcon name="sessions" />Sessions conducted</dt><dd>{mentoringSessionsTotal}<span className={styles.footnoteMark} aria-hidden="true">*</span></dd></div>
          <div><dt><MentorIcon name="star" />Average feedback</dt><dd>{letter.averageFeedback.value.toFixed(1)} / {letter.averageFeedback.scale.toFixed(1)}</dd></div>
          <div><dt><MentorIcon name="calendar" />Mentor since</dt><dd><time dateTime={letter.mentorSince}>Oct 2023</time></dd></div>
          <div>
            <dt><MentorIcon name="trophy" />{topMentorRanking.area} mentors</dt>
            <dd>Top {topMentorRanking.tier}</dd>
            <dd className={styles.metricSource}>
              <a href={topMentorRanking.copy} aria-label={`View credential: Top ${topMentorRanking.tier} ${topMentorRanking.area} mentor`}>View credential</a>
            </dd>
          </div>
        </dl>
        <p className={styles.supporting}>
          <span aria-hidden="true">* </span>Last updated on <time dateTime={adplistCommunityStatistics.checkedOn}>28 December 2026</time>. I update this number as new mentoring cycles complete.
        </p>
      </section>

      <section id="featured-story" className={styles.section} aria-labelledby="story-title">
        <div className={styles.storyCard}>
          <figure className={styles.storyMedia}>
            <TrackedMentorLink className={styles.preview} href={story.recording} aria-label={`Open recording from ${story.programme}`} action={storyAction}>
              <MentorMedia image={approvedMedia.story} sizes="(min-width: 54rem) 44vw, 90vw" />
              <span className={styles.play} aria-hidden="true" />
            </TrackedMentorLink>
            <figcaption>{story.programme} · <time dateTime={story.publishedOn}>August 2026</time></figcaption>
          </figure>
          <div className={styles.storyCopy}>
            <p className={styles.eyebrow}>Featured mentoring story</p>
            <h2 id="story-title">Seeing potential. Building confidence.</h2>
            {featuredQuotePreview && (
              <figure className={styles.storyQuote} data-testimonial-preview>
                <blockquote cite={story.testimonial.source}>
                  <p>“{story.testimonial.quote}”</p>
                </blockquote>
                <figcaption>
                  <p><strong>{story.guestOf}</strong></p>
                  <p className={styles.supporting}>Software Engineer · Host of {story.programme}</p>
                </figcaption>
              </figure>
            )}
            <p>What started as a mentoring relationship led to an invitation to become the first guest on <em>{story.programme}</em>. For me, it captures what mentoring is all about: helping people recognise their potential, build confidence and find their own direction.</p>
            <div className={styles.actions}>
              <TrackedMentorLink className={styles.action} href={story.recording} action={storyAction}>Watch our conversation</TrackedMentorLink>
              <a className={styles.sourceLink} href={story.testimonial.source}>Read Vishakha&apos;s original story</a>
            </div>
          </div>
        </div>
      </section>

      <section id="how-i-can-help" className={styles.section} aria-labelledby="help-title">
        <h2 id="help-title">How can I help you grow?</h2>
        <ul className={styles.helpGrid} role="list">
          {helpTopics.map(([icon, title, copy]) => (
            <li key={title}>
              <MentorIcon name={icon} />
              <h3>{title}</h3>
              <p>{copy}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="approach" className={styles.section} aria-labelledby="approach-title">
        <h2 id="approach-title">My approach to mentorship</h2>
        <p>Everyone&apos;s journey is different. I adapt each session to where you are, what you need and where you want to go.</p>
        <ol className={styles.approachGrid} role="list">
          {approachSteps.map(([title, caption, copy], index) => (
            <li key={title}>
              <span className={styles.stepNumber} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <h3>{title}</h3>
              <p className={styles.stepCaption}>{caption}</p>
              <p>{copy}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="mentoring-resources" className={styles.section} aria-labelledby="resources-title">
        <h2 id="resources-title">Mentoring beyond the session</h2>
        <article className={styles.recording} aria-labelledby="mentorship-recording-title">
          <figure className={styles.recordingMedia}>
            <TrackedMentorLink className={styles.preview} href={mentoringRecording.href}
              aria-label={`Open recording: ${mentoringRecording.title}`} action={recordingAction}>
              <MentorMedia image={approvedMedia.recording} sizes="(min-width: 54rem) 33vw, 90vw" />
              <span className={styles.play} aria-hidden="true" />
            </TrackedMentorLink>
            <figcaption className={styles.recordingCredit}>Original artwork from <a href="https://neciudan.dev/takeaways/mentorship-at-scale-with-eduardo-aparicio-cardenes">Señors @ Scale</a></figcaption>
          </figure>
          <div className={styles.recordingCopy}>
            <p className={styles.eyebrow}>Recording · {mentoringRecording.durationMinutes} min</p>
            <h3 id="mentorship-recording-title">{mentoringRecording.title}</h3>
            <p>{mentoringRecording.description}</p>
            <p>For interview practice, try swapping roles in a mock interview to see what a strong answer sounds like from the interviewer’s side.</p>
            <ul className={styles.topics} aria-label="Conversation topics">
              {mentoringRecording.topics.map(topic => <li key={topic}>{topic}</li>)}
            </ul>
            <TrackedMentorLink className={styles.action} href={mentoringRecording.href} action={recordingAction}>Watch the conversation</TrackedMentorLink>
          </div>
        </article>
        <div className={styles.articleGrid}>
          {mentoringArticles.map(({ title, href, id, description }) => (
            <article className={styles.article} key={href}>
              <MentorMedia image={approvedMedia[id]} sizes="(min-width: 75rem) 560px, (min-width: 37rem) 46vw, 90vw" />
              <div className={styles.articleCopy}>
                <p className={styles.eyebrow}>Article</p>
                <h3>{title}</h3>
                <p>{description}</p>
                <TrackedMentorLink className={styles.action} href={href} aria-label={'Read article: ' + title} action={{ name: 'mentor_article_click', value: id }}>Read article</TrackedMentorLink>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="testimonials" tabIndex={-1} className={styles.section} aria-labelledby="testimonials-title">
        <h2 id="testimonials-title">What mentees say</h2>
        <p>
          {legacyArchive.length} reviews from engineers I’ve mentored on {platformNames.adplist} and {platformNames['mentoring-club']}, in their own words. Newer reviews appear on my <a href={adplistProfile}>{platformNames.adplist} profile</a>.
        </p>
        <ReviewsGrid reviews={legacyArchive} />
        <p className={`${styles.supporting} ${styles.reviewSource}`}>
          Reviews and photos were first published on <a href="https://adplist.org">ADPList.org</a> and The Mentoring Club, and remain their authors’ own. To have one removed, <a href="/contact">get in touch</a>.
        </p>
      </section>

      <aside className={styles.recognition} aria-labelledby="recognition-title">
        <h2 id="recognition-title">Mentoring achievements</h2>
        <ul className={styles.achievements} role="list">
          {achievements.map(({ title, badge, proof }) => (
            <li key={title}>
              <span className={`${styles.badge} ${badge.shape === 'tile' ? styles.badgeTile : styles.badgeMedal}`} data-stacked={badge.stacked || undefined}>
                {badge.stacked && (
                  // eslint-disable-next-line @next/next/no-img-element -- Static badge art at a fixed size.
                  <img className={styles.badgeEcho} src={badge.src} alt="" width={160} height={161} loading="lazy" decoding="async" />
                )}
                {/* eslint-disable-next-line @next/next/no-img-element -- Static badge art at a fixed size. */}
                <img src={badge.src} alt="" width={badge.shape === 'tile' ? 264 : 160} height={badge.shape === 'tile' ? 264 : 161} loading="lazy" decoding="async" />
              </span>
              <p className={styles.achievementTitle}>{keepHyphenatedWords(title)}</p>
              <p className={styles.achievementProof}>
                {proof.map(({ label, href, description }) => <a key={href} href={href} aria-label={description}>{label}</a>)}
              </p>
            </li>
          ))}
        </ul>
        <details className={styles.credentials}>
          <summary>See every credential</summary>
          <ul role="list">
            {mentoringRankings.map(({ tier, area, period, copy }) => (
              <li key={copy}><a href={copy}>Top {tier} {area} mentor, {period.label}</a></li>
            ))}
            <li><a href={letter.file}>{letter.badges.join(' and ')}, {letter.description} (PDF)</a></li>
          </ul>
        </details>
      </aside>

      <section id="booking" tabIndex={-1} className={styles.booking} aria-labelledby="booking-title">
        <div className={styles.bookingCopy}>
          <h2 id="booking-title">Let&apos;s work on your next challenge.</h2>
          <div className={styles.bookingDetails}>
            <p>Whether you&apos;re navigating a career decision, preparing for an interview or tackling a technical challenge, I&apos;d love to help you find your next step.</p>
            {profileConfirmed && !platforms.length && <p>Explore my {sessionMinutes}-minute mentoring session on ADPList and check availability there. If you have a question before booking, get in touch.</p>}
            <div className={styles.actions}>
              {platforms.map((id, index) => (
                <TrackedMentorLink className={index === 0 ? styles.primaryAction : styles.action} href={bookingEvidence[id].href} key={id}
                  action={{ name: 'mentor_booking_platform_click', value: id === 'adplist' ? 'adplist' : 'mentoring_club' }}>
                  Book a session on {platformNames[id]}
                </TrackedMentorLink>
              ))}
              {profileConfirmed && !platforms.includes('adplist') && (
                <TrackedMentorLink className={platforms.length ? styles.action : styles.primaryAction} href={adplistProfile}
                  action={{ name: 'mentor_booking_platform_click', value: 'adplist' }}>Check availability on ADPList</TrackedMentorLink>
              )}
              <TrackedMentorLink className={platforms.length || profileConfirmed ? styles.bookingTextAction : styles.primaryAction}
                href="/contact" action={{ name: 'mentor_contact_click' }}>Contact me</TrackedMentorLink>
              <a className={styles.bookingTextAction} href="#top">Back to top <span aria-hidden="true">↑</span></a>
            </div>
          </div>
        </div>
        <figure className={styles.bookingMedia}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Use the approved WebPs at their exact pixel densities. */}
          <img src={bookingImage.src} srcSet={bookingSrcSet} width={bookingImage.width} height={bookingImage.height}
            alt={bookingImage.alt} loading="lazy" decoding="async" />
        </figure>
      </section>
    </main>
  );
}
