import Image from 'next/image';
import Link from 'next/link';
import { getSiteImageDimensions } from '@/lib/images/siteImageData';
import Container from '../layout/Container';
import styles from './EngineeringMentoring.module.scss';

const imageSrc =
  '/generated/site-images/mentoring/eduardo-mentoring-hero-image-site-960.webp';

const imageDimensions = getSiteImageDimensions(imageSrc, {
  width: 960,
  height: 1200,
});

const imageSizes =
  '(min-width: 1200px) 540px, (min-width: 992px) 440px, (min-width: 768px) 340px, calc(100vw - 30px)';

const imageSrcSet = [320, 490, 640, 800, 960]
  .map(
    (width) =>
      `/generated/site-images/mentoring/eduardo-mentoring-hero-image-site-${width}.webp ${width}w`,
  )
  .join(', ');

export default function EngineeringMentoring() {
  return (
    <section
      className={styles.section}
      aria-labelledby="engineering-mentoring-title"
    >
      <Container variant="default" padding="medium">
        <div className={styles.layout}>
          <div className={styles.content}>
            <h2 id="engineering-mentoring-title">
              The guidance I wish I had.
            </h2>

            <p>
              Throughout my career, I have experienced how much
              difference the right guidance and encouragement can
              make, especially when we are trying to find our
              own path.
            </p>

            <p>
              That is what inspired me to become a mentor:
              helping others discover their own potential through
              the lessons and experiences I have gathered along
              the way.
            </p>

            <p>
              Seeing someone grow in confidence, overcome their
              challenges and achieve something they once thought
              was beyond their reach is one of the most rewarding
              experiences for me.
            </p>

            <Link
              href="/mentoring"
              prefetch={false}
              className={styles.primaryAction}
              data-seo-cta="true"
            >
              Discover my approach to mentoring
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <figure className={styles.media}>
            <picture>
              <source
                type="image/webp"
                srcSet={imageSrcSet}
                sizes={imageSizes}
              />

              <Image
                src={imageSrc}
                alt="Eduardo Aparicio Cardenes, software engineering mentor"
                width={imageDimensions.width}
                height={imageDimensions.height}
                sizes={imageSizes}
                className="snap-img-fluid"
                loading="lazy"
                unoptimized
              />
            </picture>
          </figure>
        </div>
      </Container>
    </section>
  );
}