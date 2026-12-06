import Link from 'next/link';
import Card from '@/components/content/Card';
import Container from '../layout/Container';
import styles from './EngineeringImpact.module.scss';

const engineeringOutcomes = [
  {
    category: 'Business value',
    value: '€260k',
    title: 'Estimated monthly savings',
    description:
      'Reducing payment processing costs through provider integration.',
  },
  {
    category: 'Productivity',
    value: '146h → 21h',
    title: 'From six days to one',
    description:
      'Nearly 7× faster PR-to-production delivery through continuous deployment.',
  },
  {
    category: 'Confidence',
    value: '15.8% → 0%',
    title: 'First-week release fixes',
    description:
      'From 61 to 1,743 automated tests through outside-in testing.',
  },
  {
    category: 'Customer experience',
    value: '16.8s → <3s',
    title: 'P90 payment loading time',
    description:
      'Accelerating payments through frontend architecture and performance improvements.',
  },
] as const;

export default function EngineeringImpact() {
  return (
    <section
      className={styles.section}
      aria-labelledby="engineering-impact-title"
    >
      <Container variant="default" padding="medium">
        <div className={styles.layout}>
          <div className={styles.content}>
            <h2 id="engineering-impact-title">
              Making an impact.
            </h2>

            <p>
              What I enjoy most about engineering is turning complex
              challenges into meaningful outcomes for businesses,
              customers and the people I work with. I like to understand
              the problem beyond the immediate requirements, question
              assumptions and explore how we can achieve more with the
              resources we have.
            </p>

            <p>
              Throughout my career, from building frontend platforms
              to leading the evolution of payment experiences, I have
              learned that the value of engineering lies in the
              outcomes we create.
            </p>
          </div>

          <div className={styles.outcomes}>
            <h3
              id="engineering-outcomes-title"
              className={styles.outcomesCaption}
            >
              Selected outcomes from my work at Super
            </h3>

            <ul
              className={styles.metrics}
              aria-labelledby="engineering-outcomes-title"
            >
              {engineeringOutcomes.map(
                ({ category, value, title, description }) => (
                  <li key={category} className={styles.metric}>
                    <Card className={styles.card}>
                      <h4 className={styles.category}>
                        {category}
                      </h4>

                      <span className={styles.value}>
                        {value}
                      </span>

                      <p className={styles.metricTitle}>
                        {title}
                      </p>

                      <p className={styles.metricDescription}>
                        {description}
                      </p>
                    </Card>
                  </li>
                ),
              )}
            </ul>
          </div>

          <Link
            href="/my-experience"
            prefetch={false}
            className={styles.primaryAction}
          >
            Explore my professional experience
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </Container>
    </section>
  );
}