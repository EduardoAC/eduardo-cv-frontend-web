import Image from '@/components/SiteImage'
import { AUTHOR_NAME, AUTHOR_POSITIONING } from '@/lib/identity'
import { getSiteImageDimensions } from '@/lib/images/siteImageData'
import { HOME_HERO_IMAGE_SIZES } from '@/lib/images/siteSizes'
import styles from './Introduction.module.scss'

const heroImageSrc = '/images/introduction-image-1280-optimized-1280.webp'
const heroImageDimensions = getSiteImageDimensions(heroImageSrc, {
  width: 1280,
  height: 853,
})

export default function Introduction() {
  return (
    <section className={styles.introduction}>
      <Image
        src={heroImageSrc}
        alt=""
        width={heroImageDimensions.width}
        height={heroImageDimensions.height}
        sizes={HOME_HERO_IMAGE_SIZES}
        priority
        className="snap-img-fluid"
      />

      <div className={styles['title-block']}>
        <h1>{AUTHOR_NAME}</h1>

        <p className={styles.subtitle}>
          {AUTHOR_POSITIONING}
        </p>

        <p className={styles.description}>
          Building scalable software, solving complex engineering
          challenges and sharing what I learn along the way.
        </p>
      </div>
    </section>
  )
}