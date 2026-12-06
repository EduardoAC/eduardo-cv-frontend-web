import Image from 'next/image';
import Link from 'next/link';
import { getSiteImageDimensions } from '@/lib/images/siteImageData';
import Container from '../layout/Container';
import styles from './EngineeringKnowledge.module.scss';

const imageSrc = '/images/ideas-content-blog-optimized-1280.webp';

const imageDimensions = getSiteImageDimensions(imageSrc, {
  width: 1280,
  height: 960,
});

export default function EngineeringKnowledge() {
  return (
    <section
      className={styles.section}
      aria-labelledby="engineering-knowledge-title"
    >
      <Container variant="default" padding="medium">
        <div className={styles.layout}>
          <div className={styles.content}>
            <h2 id="engineering-knowledge-title">
              From experience to your screen.
            </h2>

            <p>
              I believe knowledge becomes more valuable when we share
              it, challenge it and learn from each other's experiences.
            </p>

            <p>
              Through technical articles, conference talks and
              engineering meetups, I share practical lessons from
              building software, exploring architecture, web
              performance, testing strategies and developer experience.
            </p>

            <p>
              What I enjoy most is not simply sharing what I have
              learned, but exchanging ideas with people who bring
              different experiences and perspectives.
            </p>

            <div className={styles.actions}>
              <Link
                href="/blog"
                prefetch={false}
                className={styles.primaryAction}
              >
                Read my engineering blog
                <span aria-hidden="true">→</span>
              </Link>

              <Link
                href="/speaker"
                prefetch={false}
                className={styles.primaryAction}
              >
                Explore my talks
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>

          <figure className={styles.media}>
            <Image
              src={imageSrc}
              alt="Notebook and workspace representing technical writing and the exchange of engineering ideas"
              width={imageDimensions.width}
              height={imageDimensions.height}
              sizes="(min-width: 1200px) 540px, (min-width: 992px) 440px, (min-width: 768px) 340px, calc(100vw - 30px)"
              className="snap-img-fluid"
              loading="lazy"
            />
          </figure>
        </div>
      </Container>
    </section>
  );
}