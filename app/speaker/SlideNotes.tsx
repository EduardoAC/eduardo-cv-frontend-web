import type { Slide } from '@/lib/speaker/model';
import styles from './Speaker.module.scss';

export function SlideNotes({ slides }: { slides: Slide[] }) {
  return (
    <details className={styles.notes} id="slide-notes">
      <summary>Read the slide deck as text</summary>
      <ol>
        {slides.map((slide) => {
          const description = slide.notes ?? slide.preview.alt;
          return (
            <li id={`slide-${slide.id}`} key={slide.id} tabIndex={-1}>
              <h3>{slide.title}</h3>
              <p>{slide.caption}</p>
              {description !== slide.caption && <p>{description}</p>}
              <a href={slide.preview.src}>Open slide {slide.number} image</a>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
