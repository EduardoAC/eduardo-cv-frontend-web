import type { Metadata } from 'next';
import Link from 'next/link';
import { AUTHOR_NAME } from '@/lib/identity';
import Container from '@/components/layout/Container';
import { getAppearanceById, talkPath } from '@/lib/speaker/appearances';
import ExperienceBlock from './ExperienceBlock';
import { experienceList } from './data';
import styles from './MyExperience.module.scss';

export const metadata: Metadata = {
  title: `My Work Experience | ${AUTHOR_NAME}`,
  alternates: { canonical: '/my-experience' },
  description: 'My engineering work across payments, frontend platforms and software architecture, including Staff and Principal roles.',
};

export default function MyExperiencePage() {
  const awsTalk = getAppearanceById('aws-ug-uk-2026');
  return (
    <main className={styles.my_experience} aria-labelledby="experience-title">
      <Container variant="default" padding="large" className="introduction">
        <h1 className='heading1' id="experience-title">My Work Experience</h1>
        <p>
          I’ve worked in software engineering since 2008. At Super I led frontend delivery
          for payments across web and native apps. My earlier Staff and Principal roles covered
          design systems, browser extensions and technical direction across teams.
        </p>
        <p>
          Here you can find a timeline of my work experience, including the
          companies I have worked for, the positions I have held, and the
          projects I have been involved in.
        </p>
        {awsTalk && <p>I also shared <Link href={talkPath(awsTalk.slug)} prefetch={false}>how we moved the payment frontend to dedicated AWS infrastructure</Link> at AWS User Group UK.</p>}
      </Container>
      <section className={styles.experience_timeline}>
        <Container variant="default" padding="medium">
          <div className={styles.timeline}>
            {experienceList.map((experience, index) => (
              <ExperienceBlock key={index} {...experience} />
            ))}
          </div>
        </Container>
      </section>
      <Container variant="default" padding="large">
        <section className={styles.closing} aria-labelledby="experience-next">
          <h2 id="experience-next">What&apos;s Next?</h2>
          <p>
            I&apos;m always looking for new challenges and opportunities to grow. If you
            think I could be a good fit for your team or project, please{' '}
            <Link href="/contact">get in touch</Link>.
          </p>
        </section>
      </Container>
    </main>
  );
}
