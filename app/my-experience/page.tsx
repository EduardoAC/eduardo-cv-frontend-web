import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { AUTHOR_NAME, AUTHOR_POSITIONING } from '@/lib/identity';
import { EXPERIENCE_LOGO_IMAGE_SIZES } from '@/lib/images/siteSizes';
import ExperienceBlock, { announceNewTabLinks, roleId } from './ExperienceBlock';
import JumpToRole from './JumpToRole';
import ViewSwitch from './ViewSwitch';
import { experienceList } from './data';
import styles from './MyExperience.module.scss';

export const metadata: Metadata = {
  title: `My Work Experience | ${AUTHOR_NAME}`,
  alternates: { canonical: '/my-experience' },
  description: 'My engineering work across payments, frontend platforms and software architecture, including Staff and Principal roles.',
};

const year = (date: string) => (date === 'Present' ? 'now' : date.match(/\d{4}/)?.[0] ?? date);
const work = experienceList.filter((entry) => !entry.education);
const studies = experienceList.filter((entry) => entry.education);

export default function MyExperiencePage() {
  return (
    <main className={styles.my_experience} data-view="full" aria-labelledby="experience-title">
      <div className={styles.frame}>
        <div className={styles.layout}>
          <header className={styles.intro}>
            <h1 id="experience-title">My Work Experience</h1>
            <div className={styles.byline}>
              <p>{AUTHOR_NAME}</p>
              <p>{AUTHOR_POSITIONING}</p>
            </div>
            <ViewSwitch />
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
          </header>

          <JumpToRole
            roles={work.map((entry) => ({
              id: roleId(entry),
              years: `${year(entry.startDate)}–${year(entry.endDate)}`,
              name: entry.company || entry.position,
            }))}
          />

          <section className={styles.experience} aria-labelledby="experience-heading">
            <h2 id="experience-heading">Experience</h2>
            <div className={styles.timeline}>
              {work.map((entry) => (
                <ExperienceBlock key={roleId(entry)} {...entry} />
              ))}
            </div>
          </section>

          <section className={styles.education} id="education" aria-labelledby="education-heading">
            <h2 id="education-heading">Education</h2>
            <ul className={styles.studies}>
              {studies.map((entry) => (
                <li key={`${entry.company}-${entry.startDate}`} className={styles.study}>
                  {entry.logo && (
                    <div className={styles.logo_container}>
                      <Image src={entry.logo} alt="" width={52} height={52} sizes={EXPERIENCE_LOGO_IMAGE_SIZES} />
                    </div>
                  )}
                  <div>
                    <p className={styles.study_years}>{year(entry.startDate)}–{year(entry.endDate)}</p>
                    <h3 dangerouslySetInnerHTML={{ __html: announceNewTabLinks(entry.position) }}></h3>
                    <p className={styles.study_place}>{entry.company}</p>
                    <div className={styles.study_description} dangerouslySetInnerHTML={{ __html: announceNewTabLinks(entry.description) }}></div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className={styles.invitation} aria-labelledby="experience-invitation">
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
        </section>
      </div>
    </main>
  );
}
