import Link from 'next/link';
import Card from '@/components/content/Card';
import Container from '@/components/layout/Container';
import styles from './EngineeringPaths.module.scss';

const engineeringPaths = [
  {
    title: 'About me',
    description:
      'My journey through software engineering, entrepreneurship and the experiences that shaped how I think and build.',
    href: '/about',
    linkLabel: 'Discover my story',
  },
  {
    title: 'Engineering Blog',
    description:
      'Practical engineering lessons on software architecture, web performance, testing strategies and developer experience.',
    href: '/blog',
    linkLabel: 'Read my articles',
  },
  {
    title: 'Speaking',
    description:
      'Conference talks, recordings and slides exploring the engineering decisions behind real production systems.',
    href: '/speaker',
    linkLabel: 'Explore my talks',
  },
  {
    title: 'Projects',
    description:
      'Open-source projects, developer tooling, hackathons and experiments that turn ideas into working software.',
    href: '/projects',
    linkLabel: 'Explore my projects',
  },
  {
    title: 'Mentoring',
    description:
      'Helping software engineers develop technical judgement, improve interview communication and navigate their careers.',
    href: '/mentoring',
    linkLabel: 'Explore engineering mentoring',
  },
  {
    title: 'Software Factory',
    description:
      'Exploring how AI agents, reusable skills and automated quality gates make software delivery measurable and repeatable.',
    href: '/projects/software-factory',
    linkLabel: 'Explore the Software Factory',
  },
] as const;

export default function EngineeringBackground() {
  return (
    <Container as="section" padding="medium" className={styles.section} aria-labelledby="engineering-paths-title">
      <h2 id="engineering-paths-title">Learn from real engineering experience</h2>
      <p>I build software, share what I learn through talks and technical writing, and help other engineers grow.</p>
      <ul className={styles.paths}>
        {engineeringPaths.map(({ title, description, linkLabel, href }) => (
          <li key={href}>
            <Card className={styles.card}>
              <h3>{title}</h3>
              <p>{description}</p>
              <Link className="snap-link" href={href} prefetch={false}>{linkLabel}</Link>
            </Card>
          </li>
        ))}
      </ul>
    </Container>
  );
}
