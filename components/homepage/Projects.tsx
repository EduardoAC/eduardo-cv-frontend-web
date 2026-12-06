import Container from '../layout/Container';
import Image from 'next/image';
import Link from 'next/link';
import { getSiteImageDimensions } from '@/lib/images/siteImageData';
import styles from './Projects.module.scss';

const imageSrc =
  '/images/projects/eduardo-aparicio-cardenes-projects-hero-image.webp';

const imageDimensions = getSiteImageDimensions(imageSrc, {
  width: 1280,
  height: 720,
});

export default function Projects() {
  return (
    <section
      className={styles.projects}
      aria-labelledby="engineering-projects-title"
    >
      <Container variant="default" padding="medium">
        <div className={styles.layout}>
          <div className={styles.content}>
            <h2 id="engineering-projects-title">
              Turning curiosity into something real.
            </h2>

            <p>
              Some of my most rewarding ideas begin with a simple
              question: what if we could do this differently?
            </p>

            <p>
              From hackathons and entrepreneurial ventures to
              open-source software and developer tooling, I enjoy
              turning ideas into practical solutions.
            </p>

            <p>
              Projects such as GenX API and the Software Factory
              reflect my desire to experiment, challenge assumptions
              and discover more effective ways of building software.
            </p>

            <Link
              href="/projects"
              prefetch={false}
              className={styles.primaryAction}
            >
              Explore my projects
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <figure className={styles.media}>
            <Image
              src={imageSrc}
              alt="Eduardo Aparicio Cardenes exploring GenX API and Software Factory through holographic interfaces"
              width={imageDimensions.width}
              height={imageDimensions.height}
              sizes="(min-width: 1200px) 500px, (min-width: 992px) 420px, (min-width: 768px) 320px, calc(100vw - 30px)"
              className="snap-img-fluid"
              loading="lazy"
            />
          </figure>
        </div>
      </Container>
    </section>
  );
}