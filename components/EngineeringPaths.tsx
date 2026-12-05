import Link from 'next/link';
import Card from '@/components/content/Card';
import Container from '@/components/layout/Container';
import styles from './EngineeringPaths.module.scss';

const paths = [
  {
    title: 'Speaking',
    description: 'Explore conference talks, recordings and slides about the engineering decisions behind real production systems.',
    label: 'Explore my talks',
    href: '/speaker',
  },
  {
    title: 'Technical writing',
    description: 'Read practical articles on frontend architecture, payment engineering, testing, web performance, API design and infrastructure.',
    label: 'Read my articles',
    href: '/blog',
  },
  {
    title: 'Mentoring',
    description: 'Develop your technical judgement, communicate more clearly in interviews and navigate your next career decision.',
    label: 'Explore engineering mentoring',
    href: '/mentoring',
  },
];

export default function EngineeringPaths() {
  return (
    <Container as="section" padding="medium" className={styles.section} aria-labelledby="engineering-paths-title">
      <h2 id="engineering-paths-title">Learn from real engineering experience</h2>
      <p>I build software, share what I learn through talks and technical writing, and help other engineers grow.</p>
      <ul className={styles.paths}>
        {paths.map(({ title, description, label, href }) => (
          <li key={href}>
            <Card className={styles.card}>
              <h3>{title}</h3>
              <p>{description}</p>
              <Link className="snap-link" href={href} prefetch={false}>{label}</Link>
            </Card>
          </li>
        ))}
      </ul>
    </Container>
  );
}
