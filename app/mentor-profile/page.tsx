import Image from 'next/image';
import { getSiteImageDimensions } from '@/lib/images/siteImageData';
import { bookingEvidence, featuredMentoringStory, mentoringExcellenceLetter } from '@/lib/mentoring/evidence';
import {
  approvedMedia, approachSteps, helpTopics, mentoringArticles, mentoringRecording, platformNames, type MentorImage,
} from './data';
import styles from './MentorProfile.module.scss';
import ReviewsGrid from './ReviewsGrid';
import { legacyArchive } from './testimonials';

export const metadata = {
  title: 'Mentor Profile | Eduardo Aparicio Cárdenes',
  description: 'Mentoring experience, platforms, and testimonials for Eduardo Aparicio Cárdenes. See where I mentor, read reviews, and view my mentoring certificate.',
  openGraphImage: '/images/profiles/mentor-profile-490px.png',
  linkedInUrl: 'https://www.linkedin.com/in/eacardenes',
};

function MentorMedia({ image, sizes, preload }: { image: MentorImage; sizes: string; preload?: boolean }) {
  return <Image src={image.src} alt={image.alt} sizes={sizes} preload={preload}
    {...getSiteImageDimensions(image.src, image)} />;
}

export default function MentorProfilePage() {
  const story = featuredMentoringStory;
  const letter = mentoringExcellenceLetter;
  const platforms = (['adplist', 'mentoring-club'] as const).filter(id => bookingEvidence[id].status === 'active');

  return (
    <main className={styles.profile} aria-labelledby="mentor-title">
      <header id="top" tabIndex={-1} className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>Software engineering mentorship</p>
          <h1 id="mentor-title">Become the engineer you want to be.</h1>
          <p>Growing as an engineer is about more than mastering technologies. It&apos;s about developing the confidence to make decisions, communicate your ideas and take ownership of your career.</p>
          <p>My goal isn&apos;t to give you all the answers. It&apos;s to help you develop the tools, perspective and confidence to find them yourself.</p>
          <div className={styles.actions}>
            <a className={styles.primaryAction} href="#booking">Book a mentoring session</a>
            <a className={styles.action} href="#testimonials">Explore testimonials</a>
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
            <a href={story.recording}>Watch our conversation</a>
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
            <a href={mentoringRecording.href}>Watch the conversation</a>
          </div>
        </article>
        <div className={styles.articleGrid}>
          {mentoringArticles.map(({ title, href }) => (
            <article className={styles.article} key={href}>
              <p className={styles.eyebrow}>Article</p>
              <h3>{title}</h3>
              <a href={href} aria-label={'Read article: ' + title}>Read article</a>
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
            <a className={index === 0 ? styles.primaryAction : styles.action} href={bookingEvidence[id].href} key={id}>
              Book a session on {platformNames[id]}
            </a>
          )) : <a className={styles.primaryAction} href="/contact">Get in touch</a>}
        </div>
        <a href="#top">Back to top <span aria-hidden="true">↑</span></a>
      </section>
    </main>
  );
}
