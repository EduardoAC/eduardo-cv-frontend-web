import Image from '@/components/SiteImage';
import styles from './About.module.scss';

const diagramSizes = '(min-width: 1200px) 677px, (min-width: 1024px) 58vw, (min-width: 784px) 720px, calc(100vw - 2rem)';

export function GrowthCycle() {
  return (
    <>
      <details className={styles.cycleText}>
        <summary>Read the growth cycle as text</summary>
        <p>
          To build a better future, I <strong>dream</strong> up possibilities, <strong>question</strong> assumptions,
          {' '}<strong>learn</strong> and persevere, <strong>make</strong> ideas real, <strong>accomplish</strong> something
          and recognise that progress, then <strong>reflect</strong> so I can recover and start again.
        </p>
        <p>
          Perseverance, or <i>nin</i> (<span lang="ja">忍</span>), is at the centre. “Keep going. Be strong.”
          For me, personal growth means greater freedom and independence. I want to empower others
          by helping them flourish on their own terms.
        </p>
      </details>
      <figure>
        <div className={styles.growthArtwork} data-growth-diagram aria-hidden="true">
          <Image
            className={styles.growthLight}
            src="/images/about/personal-growth-cycle-light.svg"
            width={1000}
            height={1186}
            sizes={diagramSizes}
            alt=""
            loading="lazy"
            unoptimized
          />
          <Image
            className={styles.growthDark}
            src="/images/about/personal-growth-cycle-dark.svg"
            width={1000}
            height={1186}
            sizes={diagramSizes}
            alt=""
            loading="lazy"
            unoptimized
          />
        </div>
        <figcaption className={styles.growthCaption}>
          <p>Learning, making and reflecting help me grow. Rest and recovery are part of that journey too.</p>
        </figcaption>
      </figure>
    </>
  );
}
