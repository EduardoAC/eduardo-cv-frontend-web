import type { Slide } from '@/lib/speaker/model';
import styles from './Speaker.module.scss';

export function SlideNotes({ slides }: { slides: Slide[] }) {
  return (
    <details className={styles.notes} id="slide-notes">
      <summary>Read the slides as text</summary>
      <ol>
        {slides.map((slide) => (
          <li id={`slide-${slide.id}`} key={slide.id} tabIndex={-1}>
            <h3>{slide.title}</h3>
            <p>{slide.caption}</p>
            <p>{slide.notes ?? slide.preview.alt}</p>
            <a href={slide.preview.src}>Open slide image</a>
          </li>
        ))}
      </ol>
    </details>
  );
}
