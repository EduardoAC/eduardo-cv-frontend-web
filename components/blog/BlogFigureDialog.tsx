'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import styles from './BlogFigureDialog.module.scss';

interface BlogFigureDialogProps {
  rootId: string;
}

interface ExpandedFigure {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
}

const FIGURE_CAPTION = /^Figure\b/;

// A figure's caption is an italic "Figure N: ..." line, after the image or in the next paragraph.
const findCaption = (figure: Element): string => {
  const block = figure.closest('p');
  const inline = [...(block?.querySelectorAll('em') ?? [])].find((em) => FIGURE_CAPTION.test(em.textContent?.trim() ?? ''));
  const next = block?.nextElementSibling?.textContent?.trim() ?? '';

  return (inline?.textContent ?? (FIGURE_CAPTION.test(next) ? next : '')).trim();
};

const describe = (button: HTMLButtonElement): ExpandedFigure | null => {
  const figure = button.closest('.snap-blog-narrow-image');
  const { expandSrc, expandWidth, expandHeight } = button.dataset;

  if (!figure || !expandSrc) {
    return null;
  }

  return {
    src: expandSrc,
    width: Number(expandWidth),
    height: Number(expandHeight),
    alt: figure.querySelector('.snap-blog-image-layout-wide')?.getAttribute('alt') ?? '',
    caption: findCaption(figure),
  };
};

export default function BlogFigureDialog({ rootId }: Readonly<BlogFigureDialogProps>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [figure, setFigure] = useState<ExpandedFigure | null>(null);
  const [actualSize, setActualSize] = useState(false);

  useEffect(() => {
    const root = document.getElementById(rootId);
    const buttons = [...(root?.querySelectorAll<HTMLButtonElement>('.snap-blog-image-expand') ?? [])];

    if (!root || buttons.length === 0) {
      return undefined;
    }

    buttons.forEach((button) => {
      const label = findCaption(button).match(/^Figure \d+/)?.[0];
      if (label) button.setAttribute('aria-label', `Expand ${label}`);
    });

    const open = (button: HTMLButtonElement) => {
      const expanded = describe(button);

      if (!expanded || !dialog.current?.showModal) {
        return;
      }

      // The dialog returns focus to this button when it closes.
      button.focus({ preventScroll: true });
      setFigure(expanded);
      dialog.current.showModal();
      close.current?.focus();
    };

    // Only the icon opens the dialog: a tap on the figure itself must stay free for scrolling.
    const onClick = (event: MouseEvent) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.snap-blog-image-expand') : null;

      if (button && root.contains(button)) {
        event.preventDefault();
        open(button);
      }
    };

    root.addEventListener('click', onClick);
    root.dataset.figureExpand = '';

    return () => {
      root.removeEventListener('click', onClick);
      delete root.dataset.figureExpand;
    };
  }, [rootId]);

  const heading = figure?.caption || 'Expanded figure';

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="expanded-figure-title"
      onClick={(event) => {
        // A click on the backdrop lands on the dialog itself, outside its box.
        const box = event.currentTarget.getBoundingClientRect();
        const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
        if (event.target === event.currentTarget && outside) event.currentTarget.close();
      }}
      onClose={() => {
        setFigure(null);
        setActualSize(false);
      }}
    >
      <div className={styles.header}>
        <h2 id="expanded-figure-title">{heading}</h2>
        <div className={styles.actions}>
          <button type="button" className={styles.control} aria-pressed={actualSize} onClick={() => setActualSize(!actualSize)}>Actual size</button>
          <button ref={close} type="button" className={styles.control} onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </div>
      {figure && (
        <div className={styles.zoomArea} data-actual-size={actualSize} tabIndex={0} role="region" aria-label="Figure image">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={figure.src}
            alt={figure.alt}
            width={figure.width}
            height={figure.height}
            sizes={actualSize ? `${figure.width}px` : `(max-width: 639px) ${Math.round(figure.width / 2)}px, min(96vw, 120rem)`}
            decoding="async"
            // Phones show the wide figure at half its source width, a readable size to pan.
            style={{ '--figure-readable-size': `${Math.round(figure.width / 2)}px`, ...(actualSize ? { inlineSize: figure.width } : {}) } as CSSProperties}
          />
        </div>
      )}
    </dialog>
  );
}
