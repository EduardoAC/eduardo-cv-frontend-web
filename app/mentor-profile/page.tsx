import type { Metadata } from 'next';
import Image from 'next/image';
import { BLOG_AUTHOR_PERSON_PATH } from '@/lib/blog/author';
import { AUTHOR_NAME } from '@/lib/identity';
import { getSiteImageDimensions } from '@/lib/images/siteImageData';
import { bookingEvidence, featuredMentoringStory, mentoringExcellenceLetter } from '@/lib/mentoring/evidence';
import {
  approvedMedia, approachSteps, helpTopics, mentoringArticles, mentoringRecording, platformNames, type MentorImage,
} from './data';
import styles from './MentorProfile.module.scss';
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

function MentorMedia({ image, sizes, preload }: { image: MentorImage; sizes: string; preload?: boolean }) {
  const { width, height } = getSiteImageDimensions(image.src, image);
  return <Image src={image.src} width={width} height={height} alt={image.alt} sizes={sizes} preload={preload} />;
}

export default function MentorProfilePage() {
  const story = featuredMentoringStory;
  const letter = mentoringExcellenceLetter;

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
          <figure className={styles.portrait}>
            <MentorMedia image={approvedMedia.hero} sizes="(min-width: 78rem) 390px, (min-width: 54rem) 35vw, 90vw" preload />
          </figure>
        )}
      </header>

      <section id="mentoring-impact" className={styles.impact} aria-labelledby="impact-title">
        <div>
          <h2 id="impact-title">Mentoring impact</h2>
          <p><strong className={styles.impactNumber}>{letter.sessionsConducted}</strong> documented mentoring sessions</p>
        </div>
        <div className={styles.impactEvidence}>
          <p>The Mentoring Club · <time dateTime={letter.issuedOn}>20 July 2025</time></p>
          <a href={letter.file}>{letter.description}</a>
        </div>
      </section>

      <section id="featured-story" className={styles.section} aria-labelledby="story-title">
        <div className={styles.storyCard}>
          {approvedMedia.story && (
            <figure className={styles.storyMedia}>
              <MentorMedia image={approvedMedia.story} sizes="(min-width: 54rem) 44vw, 90vw" />
              <figcaption>{story.programme} · August 2026</figcaption>
            </figure>
          )}
          <div className={styles.storyCopy}>
            <p className={styles.eyebrow}>Featured mentoring story</p>
            <h2 id="story-title">Seeing potential. Building confidence.</h2>
            <p>When {story.guestOf} invited me to be the first guest on her podcast, <em>{story.programme}</em>, I was excited to see her turn her curiosity about engineering into conversations for the wider community. Having known her through mentoring, it was a particularly special invitation.</p>
            <TrackedMentorLink href={story.recording} action={{ name: 'mentor_recording_click', value: 'unfiltered_engineer' }}>Watch our conversation</TrackedMentorLink>
          </div>
        </div>
      </section>

      <section id="how-i-can-help" className={styles.section} aria-labelledby="help-title">
        <h2 id="help-title">How can I help you grow?</h2>
        <ul className={styles.helpGrid}>
          {helpTopics.map(([title, copy]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{copy}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="approach" className={styles.section} aria-labelledby="approach-title">
        <h2 id="approach-title">My approach to mentorship</h2>
        <p>Everyone&apos;s journey is different. I adapt each session to where you are, what you need and where you want to go.</p>
        <ol className={styles.approachGrid}>
          {approachSteps.map(([title, copy]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{copy}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="mentoring-resources" className={styles.section} aria-labelledby="resources-title">
        <h2 id="resources-title">Mentoring beyond the session</h2>
        <article className={styles.recording} aria-labelledby="mentorship-recording-title">
          {approvedMedia.recording && (
            <div className={styles.recordingMedia}>
              <MentorMedia image={approvedMedia.recording} sizes="(min-width: 54rem) 33vw, 90vw" />
            </div>
          )}
          <div className={styles.recordingCopy}>
            <h3 id="mentorship-recording-title">{mentoringRecording.title}</h3>
            <p>{mentoringRecording.description}</p>
            <TrackedMentorLink href={mentoringRecording.href} action={{ name: 'mentor_recording_click', value: 'mentorship_at_scale' }}>Watch the conversation</TrackedMentorLink>
          </div>
        </article>
        <div className={styles.articleGrid}>
          {mentoringArticles.map(({ title, href, id }) => (
            <article className={styles.article} key={href}>
              <p className={styles.eyebrow}>Article</p>
              <h3>{title}</h3>
              <TrackedMentorLink href={href} aria-label={'Read article: ' + title} action={{ name: 'mentor_article_click', value: id }}>Read article</TrackedMentorLink>
            </article>
          ))}
        </div>
      </section>

      <section id="testimonials" tabIndex={-1} className={styles.section} aria-labelledby="testimonials-title">
        <h2 id="testimonials-title">What mentees say</h2>
        <p>Different journeys. Different challenges. Real experiences.</p>
        <ReviewsGrid reviews={legacyArchive} />
      </section>

      <section id="booking" tabIndex={-1} className={styles.booking} aria-labelledby="booking-title">
        <h2 id="booking-title">Let&apos;s work on your next challenge.</h2>
        <p>Whether you&apos;re navigating a career decision, preparing for an interview or tackling a technical challenge, I&apos;d love to hear from you.</p>
        {platforms.length > 0 && <p>{platforms.length > 1 ? 'Choose your preferred mentoring platform.' : 'Find a time that works for you.'}</p>}
        <div className={styles.actions}>
          {platforms.length > 0 ? platforms.map((id, index) => (
            <TrackedMentorLink className={index === 0 ? styles.primaryAction : styles.action} href={bookingEvidence[id].href} key={id}
              action={{ name: 'mentor_booking_platform_click', value: id === 'adplist' ? 'adplist' : 'mentoring_club' }}>
              Book a session on {platformNames[id]}
            </TrackedMentorLink>
          )) : <TrackedMentorLink className={styles.primaryAction} href="/contact" action={{ name: 'mentor_contact_click' }}>Get in touch</TrackedMentorLink>}
        </div>
        <a href="#top">Back to top <span aria-hidden="true">↑</span></a>
      </section>
    </main>
  );
}
