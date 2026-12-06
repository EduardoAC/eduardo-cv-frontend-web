import Image from 'next/image';
import Link from 'next/link';
import Container from '@/components/layout/Container';
import { getSiteImageDimensions } from '@/lib/images/siteImageData';
import styles from './EngineeringBackground.module.scss';

const imageSrc =
  '/images/about-eduardo-hacktheviual-1280-optimized-1280.webp';

const imageDimensions = getSiteImageDimensions(imageSrc, {
  width: 1280,
  height: 853,
});

export default function EngineeringBackground() {
  return (
    <section
      className={styles.section}
      aria-labelledby="engineering-background-title"
    >
      <Container variant="default" padding="medium">
        <div className={styles.layout}>
          <div className={styles.content}>
            <h2 id="engineering-background-title">
              Curiosity is where it all begins.
            </h2>

            <p>
              I have always been curious about how things work, but what
              excites me most is discovering what they could become.
            </p>

            <p>
              From my early interest in artificial intelligence to building
              software products, exploring new technologies and experimenting
              at hackathons, curiosity has shaped the engineer I am today.
            </p>

            <p>
              I enjoy challenging assumptions, exploring possibilities and
              persevering when a solution seems out of reach. Along the way,
              I have discovered that learning becomes even more rewarding
              when we help others grow.
            </p>

            <Link
              href="/about"
              prefetch={false}
              className={styles.primaryAction}
            >
              Discover my story
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <figure className={styles.media}>
            <Image
              src={imageSrc}
              width={imageDimensions.width}
              height={imageDimensions.height}
              alt="Two people demonstrating a project on stage at Hack The Visual"
              sizes="(min-width: 1200px) 500px, (min-width: 992px) 420px, (min-width: 768px) 320px, calc(100vw - 30px)"
              className="snap-img-fluid"
              loading="lazy"
            />

            <figcaption>
              Hack The Visual · London, June 2015
            </figcaption>
          </figure>
        </div>
      </Container>
    </section>
  );
}