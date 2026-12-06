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
              The challenges I face as an engineer become
              opportunities to learn. Writing and speaking allow
              me to bring those experiences to the community,
              sharing not only the outcomes but also the
              decisions and lessons behind them.
            </p>

            <div className={styles.destinations}>
              <div className={styles.destination}>
                <h3>Engineering Blog</h3>

                <p>
                  Practical lessons in architecture, testing,
                  performance and software delivery.
                </p>

                <Link
                  href="/blog"
                  prefetch={false}
                  className={styles.primaryAction}
                >
                  Explore my articles
                  <span aria-hidden="true">→</span>
                </Link>
              </div>

              <div className={styles.destination}>
                <h3>Speaking</h3>

                <p>
                  Real engineering stories, conference recordings
                  and presentation slides.
                </p>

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
          </div>

          <figure className={styles.media}>
            <Image
              src={imageSrc}
              alt="Notebook and workspace representing technical writing and engineering ideas"
              width={imageDimensions.width}
              height={imageDimensions.height}
              sizes="(min-width: 1200px) 540px, (min-width: 992px) 440px, (min-width: 768px) 340px, calc(100vw - 30px)"
              className="snap-img-fluid"
              loading="lazy"
            />

            <figcaption>
              From engineering experiences to shared knowledge
            </figcaption>
          </figure>
        </div>
      </Container>
    </section>
  );
}