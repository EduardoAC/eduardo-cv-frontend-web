import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getPostsByPrimaryBlogAuthor } from '@/lib/blog/author';
import { AUTHOR_NAME, AUTHOR_POSITIONING, AUTHOR_ROLE } from '@/lib/identity';
import { mentoringSessionsTotal } from '@/lib/mentoring/evidence';
import { appearances } from '@/lib/speaker/appearances';
import { EXPERIENCE_LOGO_IMAGE_SIZES } from '@/lib/images/siteSizes';
import CountUp from './CountUp';
import ExperienceBlock, { announceNewTabLinks, roleId } from './ExperienceBlock';
import ViewSwitch from './ViewSwitch';
import { experienceList } from './data';
import { EXPERIENCE_PATH, experienceStructuredData } from './structuredData';
import styles from './MyExperience.module.scss';

// The title, H1, URL and nav label all say "Resume", the word people search for alongside the name.
const title = `Resume | ${AUTHOR_NAME}, ${AUTHOR_ROLE}`;
const description =
  `Resume of ${AUTHOR_NAME}: roles since 2008, Staff and Principal work, payments at Super ` +
  'and design systems, plus talks, articles and mentoring.';
const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;

export const metadata: Metadata = {
  title,
  alternates: { canonical: EXPERIENCE_PATH },
  description,
  openGraph: {
    type: 'profile',
    url: EXPERIENCE_PATH,
    title,
    description,
    images: [{
      url: '/images/eduardo-aparicio-cardenes-software-engineer.jpg',
      width: 1200,
      height: 630,
      alt: `${AUTHOR_NAME} smiling in a green polo, beside his name and the line "Software engineer, speaker and mentor."`,
    }],
  },
};

// The closing card's illustration, in the style of the Speaking and Mentoring ones: a 432px square,
// transparent WebP. The card shows it once the owner-supplied file is in public/, and lays out
// without it until then.
const INVITATION_ILLUSTRATION = '/images/resume/eduardo-resume-welcome.webp';
const invitationIllustration = existsSync(join(process.cwd(), 'public', INVITATION_ILLUSTRATION))
  ? { width: 432, height: 432 }
  : null;

// Employers with their roles and dates, and schools, for search engines and link previews.
const structuredData = experienceStructuredData(experienceList, { name: title, description }, baseUrl);

const work = experienceList.filter((entry) => !entry.education);
const studies = experienceList.filter((entry) => entry.education);

// Work beside the roles, counted from the same records as Speaking, the blog and Mentoring.
const complementaryWork = [
  { page: 'Speaking', count: appearances.filter(({ format }) => format !== 'demonstration').length, label: 'talks, meetups and podcasts', href: '/speaker' },
  { page: 'Blog', count: getPostsByPrimaryBlogAuthor().length, label: 'articles published', href: '/blog' },
  { page: 'Mentoring', count: mentoringSessionsTotal, label: 'mentoring sessions', href: '/mentoring' },
];

export default function MyExperiencePage() {
  return (
    <main className={styles.my_experience} data-view="full" aria-labelledby="experience-title">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
      />
      <div className={styles.frame}>
        <div className={styles.layout}>
          <header className={styles.intro}>
            <h1 id="experience-title">Resume</h1>
            <div className={styles.byline}>
              <p>{AUTHOR_NAME}</p>
              <p>{AUTHOR_POSITIONING}</p>
            </div>
            <div className={styles.intro_copy}>
              <p className={styles.lead}>
                Building scalable software, solving complex engineering challenges and sharing what I learn along the way.
              </p>
              <p>
                I’ve worked in software engineering since 2008. My Staff and Principal roles covered
                design systems, browser extensions and technical direction across teams.
              </p>
              <p>
                Here you can find a timeline of my work experience, including the
                companies I have worked for, the positions I have held, and the
                projects I have been involved in.
              </p>
            </div>
            <section className={styles.complementary} aria-labelledby="complementary-heading">
              <h2 id="complementary-heading">Complementary work</h2>
              <ul>
                {complementaryWork.map(({ page, count, label, href }) => (
                  <li key={href}>
                    <Link href={href} className={styles.complementary_box}>
                      <span className={styles.complementary_page}>{page}</span>
                      <CountUp value={count} />
                      <span className={styles.complementary_label}>{label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </header>

          <section className={styles.experience} aria-labelledby="experience-heading">
            {/* The switch opens the section on the left, where phones and wide screens both find it
                before the roles and Education it changes. */}
            <ViewSwitch />
            <h2 id="experience-heading">Experience</h2>
            <div className={styles.timeline}>
              {work.map((entry) => (
                <ExperienceBlock key={roleId(entry)} {...entry} />
              ))}
            </div>
          </section>

          {/* Education uses the same rows as the roles, without the rail, so the two read as separate records. */}
          <section className={styles.education} id="education" aria-labelledby="education-heading">
            <h2 id="education-heading">Education</h2>
            <ol className={styles.studies}>
              {studies.map((entry) => (
                <li key={`${entry.company}-${entry.startDate}`} className={styles.study}>
                  <p className={styles.date_range}>
                    <span>{entry.endDate}</span>
                    <span className={styles.visually_hidden}> from </span>
                    <span>{entry.startDate}</span>
                  </p>
                  <div className={styles.details}>
                    <div className={styles.role_head}>
                      {entry.logo ? (
                        <div className={styles.logo_container}>
                          <Image src={entry.logo} alt="" width={52} height={52} sizes={EXPERIENCE_LOGO_IMAGE_SIZES} />
                        </div>
                      ) : (
                        <div className={`${styles.logo_container} ${styles.logo_empty}`} aria-hidden="true"></div>
                      )}
                      <div>
                        <h3 className={styles.role_title} dangerouslySetInnerHTML={{ __html: announceNewTabLinks(entry.position) }}></h3>
                        <p className={styles.position}>{entry.company}</p>
                      </div>
                    </div>
                    <div className={`${styles.description} ${styles.study_description}`} dangerouslySetInnerHTML={{ __html: announceNewTabLinks(entry.description) }}></div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section
          className={`${styles.invitation} ${invitationIllustration ? styles.invitation_illustrated : ''}`}
          aria-labelledby="experience-invitation"
        >
          <h2 id="experience-invitation">Tell me about your company or project</h2>
          <div className={styles.invitation_copy}>
            <p>
              I&apos;m always looking for new challenges and opportunities to grow. If you
              think I could be a good fit for your team or project, please get in touch.
            </p>
          </div>
          <div className={styles.actions}>
            <Link className={styles.primary_action} href="/contact#contact-form">
              Let&apos;s talk about your team <span aria-hidden="true">→</span>
            </Link>
            <Link className={styles.text_action} href="/speaker#speaker-invitation">Invite me to speak</Link>
            <Link className={styles.text_action} href="/mentoring">Mentoring</Link>
          </div>
          {invitationIllustration && (
            <div className={styles.invitation_portrait}>
              <Image
                src={INVITATION_ILLUSTRATION}
                width={invitationIllustration.width}
                height={invitationIllustration.height}
                alt=""
                sizes="(min-width: 43rem) 216px, 68px"
              />
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
