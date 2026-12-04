import type { Metadata } from 'next';
import Image from 'next/image';
import { BLOG_AUTHOR_PERSON_PATH } from '@/lib/blog/author';
import { AUTHOR_NAME } from '@/lib/identity';
import { getSiteImageDimensions, getSiteImageEntry } from '@/lib/images/siteImageData';
import { bookingEvidence, earlierMentoringClubLetter, featuredMentoringStory, mentoringExcellenceLetter } from '@/lib/mentoring/evidence';
import {
  approvedMedia, approachSteps, helpTopics, mentoringArticles, mentoringRecording, platformNames, type MentorImage,
} from './data';
import styles from './MentorProfile.module.scss';
import { MentorIcon } from './MentorIcon';
import ReviewsGrid from './ReviewsGrid';
import { TrackedMentorLink } from './TrackedMentorLink';
import { legacyArchive } from './testimonials';

const path = '/mentor-profile';
const siteUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').replace(/\/$/, '');
const title = `Software Engineering Mentorship | ${AUTHOR_NAME}`;
const platforms = (['adplist', 'mentoring-club'] as const).filter(id => bookingEvidence[id].status === 'active');
const description = 'One-to-one software engineering mentorship for technical growth, career progression, interview preparation and engineering leadership. ' +
  (platforms.length ? 'Explore testimonials and find a session.' : 'Explore testimonials and mentoring resources.');
const socialImage = {
  url: '/images/profiles/mentor-profile-490px.png',
  width: 490,
  height: 490,
  alt: 'Illustration for Eduardo Aparicio Cárdenes’s mentoring profile',
};

export const metadata: Metadata = {
  title,
  description,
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
  const { href: adplistProfile, profileConfirmed } = bookingEvidence.adplist;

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
            <TrackedMentorLink className={styles.primaryAction} href="#booking" action={{ name: 'mentor_booking_section_click' }}>Book a mentoring session</TrackedMentorLink>
            <TrackedMentorLink className={styles.action} href="#testimonials" action={{ name: 'mentor_testimonials_click' }}>Explore testimonials</TrackedMentorLink>
          </div>
          <p className={styles.supporting}>One-to-one mentorship</p>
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
          <p className={styles.supporting}>The Mentoring Club · <time dateTime={letter.issuedOn}>20 July 2025</time></p>
        </div>
        <dl className={styles.metrics}>
          <div><dt><MentorIcon name="sessions" />Sessions conducted</dt><dd>{letter.sessionsConducted}</dd></div>
          <div><dt><MentorIcon name="star" />Average feedback</dt><dd>{letter.averageFeedback.value.toFixed(1)} / {letter.averageFeedback.scale.toFixed(1)}</dd></div>
          <div><dt><MentorIcon name="calendar" />Mentor since</dt><dd><time dateTime={letter.mentorSince}>Oct 2023</time></dd></div>
        </dl>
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
            <p>I first got to know {story.guestOf} through mentoring. When she invited me to be the first guest on <em>{story.programme}</em>, I was excited to support her new adventure and see her bring the questions engineers ask each other to the wider community.</p>
            <p>For me, moments like these are a reminder that mentoring is about more than sharing technical knowledge. It&apos;s about helping people recognise their potential and encouraging them to find their own direction.</p>
            <p className={styles.sourceLink}>Read <a href="https://www.linkedin.com/posts/eacardenes_ep-1-can-ai-take-this-feat-eduardo-aparicio-activity-7493718985906057217-VBbU">Vishakha&apos;s original post</a></p>
            <TrackedMentorLink className={styles.action} href={story.recording} action={storyAction}>Watch our conversation</TrackedMentorLink>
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
        <p>Different journeys. Different challenges. Real experiences.</p>
        <ReviewsGrid reviews={legacyArchive} />
      </section>

      <aside className={styles.recognition} aria-labelledby="recognition-title">
        <MentorIcon name="award" />
        <div className={styles.recognitionCopy}>
          <h2 id="recognition-title">Mentoring recognition</h2>
          <p className={styles.recognitionBadges}>{letter.badges.join(' · ')}</p>
          <p>Recognised for mentoring by The Mentoring Club. Mentor since <time dateTime={letter.mentorSince}>4 October 2023</time>, as documented in the confirmation letter dated <time dateTime={earlierMentoringClubLetter.issuedOn}>20 April 2025</time>.</p>
        </div>
        <div className={styles.recognitionEvidence}>
          <a className={styles.action} href={letter.file}>View {letter.description}</a>
          <p className={styles.supporting}>PDF · <time dateTime={letter.issuedOn}>20 July 2025</time></p>
        </div>
      </aside>

      <section id="booking" tabIndex={-1} className={styles.booking} aria-labelledby="booking-title">
        <div className={styles.bookingCopy}>
          <h2 id="booking-title">Let&apos;s work on your next challenge.</h2>
          <div className={styles.bookingDetails}>
            <p>Whether you&apos;re navigating a career decision, preparing for an interview or tackling a technical challenge, I&apos;d love to help you find your next step.</p>
            {profileConfirmed && !platforms.length && <p>Find a time that works for you on ADPList.</p>}
            <div className={styles.actions}>
              {platforms.map((id, index) => (
                <TrackedMentorLink className={index === 0 ? styles.primaryAction : styles.action} href={bookingEvidence[id].href} key={id}
                  action={{ name: 'mentor_booking_platform_click', value: id === 'adplist' ? 'adplist' : 'mentoring_club' }}>
                  Book a session on {platformNames[id]}
                </TrackedMentorLink>
              ))}
              {profileConfirmed && !platforms.includes('adplist') && (
                <TrackedMentorLink className={platforms.length ? styles.action : styles.primaryAction} href={adplistProfile}
                  action={{ name: 'mentor_booking_platform_click', value: 'adplist' }}>Book a mentoring session</TrackedMentorLink>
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
