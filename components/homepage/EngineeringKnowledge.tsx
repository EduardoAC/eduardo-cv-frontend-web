import Image from 'next/image';
import Link from 'next/link';
import Card from '@/components/content/Card';
import { getSiteImageDimensions } from '@/lib/images/siteImageData';
import Container from '../layout/Container';
import styles from './EngineeringKnowledge.module.scss';

const imageSrc =
  '/images/speaker/eduardo-aparicio-cardenes-react-alicante-2026.webp';

const imageDimensions = getSiteImageDimensions(imageSrc, {
  width: 720,
  height: 540,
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
              <Card className={styles.destination}>
                <h3>Engineering Blog</h3>

                <p>
                  Practical lessons in software architecture, testing and web performance.
                </p>

                <Link
                  href="/blog"
                  prefetch={false}
                  className={styles.primaryAction}
                  data-seo-cta="true"
                >
                  Explore my articles
                  <span aria-hidden="true">→</span>
                </Link>
              </Card>

              <Card className={styles.destination}>
                <h3>Speaking</h3>

                <p>
                  Real engineering stories, conference recordings
                  and presentation slides.
                </p>

                <Link
                  href="/speaker"
                  prefetch={false}
                  className={styles.primaryAction}
                  data-seo-cta="true"
                >
                  Explore my talks
                  <span aria-hidden="true">→</span>
                </Link>
              </Card>
            </div>
          </div>

          <figure className={styles.media}>
            <Image
              src={imageSrc}
              alt="Eduardo Aparicio Cardenes presenting payment platform performance at React Alicante 2026"
              width={imageDimensions.width}
              height={imageDimensions.height}
              sizes="(min-width: 1200px) 540px, (min-width: 992px) 440px, (min-width: 768px) 340px, calc(100vw - 30px)"
              className="snap-img-fluid"
              loading="lazy"
            />

            <figcaption>
              React Alicante · September 2026
            </figcaption>
          </figure>
        </div>
      </Container>
    </section>
  );
}