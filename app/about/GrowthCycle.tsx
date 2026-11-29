import styles from './About.module.scss';

export function GrowthCycle() {
  return (
    <figure className={styles.growthFigure}>
      <div className={styles.growthArtwork} data-growth-diagram aria-hidden="true" />
      <figcaption className={styles.growthCaption}>
        <p>Learning, making and reflecting help me grow. Rest and recovery are part of that journey too.</p>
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
      </figcaption>
    </figure>
  );
}
