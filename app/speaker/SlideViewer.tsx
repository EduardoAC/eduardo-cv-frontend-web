'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { trackSpeaker, type TalkScope } from '@/lib/speaker/analytics';
import type { Deck, Slide, SpeakerAsset } from '@/lib/speaker/model';
import { ShareActions } from './ShareActions';
import { useBrowserControls } from './useBrowserControls';
import styles from './Speaker.module.scss';

type DeckScope = TalkScope & { deck_id: string; deck_revision: string };
type Props = {
  deck: Pick<Deck, 'id' | 'revision' | 'slides' | 'pdf' | 'credit'>;
  title: string; url: string; scope: TalkScope; prioritiseOpening?: boolean;
};

function subscribeToFragment(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

const browserFragment = () => window.location.hash;
const serverFragment = () => '';
const slideFragment = (id: string) => `#slide-${id}`;

function useExposure(
  target: RefObject<HTMLElement | null>,
  scope: DeckScope,
  slideId?: string,
) {
  const seen = useRef(new Set<string>());
  useEffect(() => {
    const element = target.current;
    const key = slideId ?? scope.deck_revision;
    if (!element || seen.current.has(key) || !window.IntersectionObserver) return;

    let intersecting = false;
    let timer: number | undefined;
    const syncTimer = () => {
      window.clearTimeout(timer);
      if (!intersecting || document.visibilityState !== 'visible' || seen.current.has(key)) return;
      timer = window.setTimeout(() => {
        if (document.visibilityState !== 'visible') return;
        seen.current.add(key);
        if (slideId) trackSpeaker('slide_view', { ...scope, slide_id: slideId });
        else trackSpeaker('deck_open', scope);
      }, 1000);
    };

    const observer = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      intersecting = last.isIntersecting && last.intersectionRatio >= 0.5;
      syncTimer();
    }, { threshold: 0.5 });
    observer.observe(element);
    document.addEventListener('visibilitychange', syncTimer);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncTimer);
    };
  }, [scope, target, slideId]);
}

function SlideImage({ slide, priority = false }: { slide: Slide; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  const { preview } = slide;
  if (failed) return (
    <div className={styles.missingPreview} role="status">
      <p>Slide preview unavailable.</p>
      <p>{preview.alt}</p>
    </div>
  );

  return (
    // The static export builds both WebP sizes from the same slide master.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={preview.src}
      srcSet={preview.width > 768 ? `${preview.src.replace(/\.webp$/, '-768w.webp')} 768w, ${preview.src} ${preview.width}w` : undefined}
      alt={preview.alt}
      width={preview.width}
      height={preview.height}
      sizes="(min-width: 1160px) 1060px, 92vw"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

function Download({ asset, scope, slide }: {
  asset: SpeakerAsset;
  scope: DeckScope;
  slide?: Slide;
}) {
  const kind = slide ? 'slide' : 'deck';
  const filename = asset.src.slice(asset.src.lastIndexOf('/') + 1);
  const size = asset.bytes >= 1_000_000 ? `${(asset.bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.ceil(asset.bytes / 1000))} KB`;
  return (
    <a className={styles.control} href={asset.src} download={filename} onClick={() => trackSpeaker('asset_download_click', {
      ...scope,
      ...(slide && { slide_id: slide.id }),
      asset_id: asset.id,
      asset_kind: kind,
      file_format: asset.format,
    })}>
      Download {kind} <span className={styles.fileLabel}>({asset.format.toUpperCase()}, {size})</span>
    </a>
  );
}

export function SlideViewer({ deck, title, url, scope, prioritiseOpening }: Props) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const expand = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [selection, setSelection] = useState<{ fragment: string; index: number }>();
  const { ready } = useBrowserControls();
  const fragment = useSyncExternalStore(subscribeToFragment, browserFragment, serverFragment);
  const linkedSlide = deck.slides.findIndex((slide) => slideFragment(slide.id) === fragment);
  const index = selection?.fragment === fragment ? selection.index : Math.max(0, linkedSlide);
  const slide = deck.slides[index];
  const deckScope = useMemo(() => ({
    ...scope, deck_id: deck.id, deck_revision: deck.revision,
  }), [scope, deck.id, deck.revision]);
  const slideScope = { ...deckScope, slide_id: slide?.id };
  const expandedScope = { ...slideScope, surface: 'expanded_view' } as const;
  useExposure(section, deckScope);
  useExposure(stage, deckScope, slide?.id);

  useEffect(() => {
    if (linkedSlide !== -1) section.current?.scrollIntoView({ behavior: 'instant' });
  }, [linkedSlide]);

  if (!slide) return null;

  const change = (offset: number) => {
    const next = index + offset;
    if (next >= 0 && next < deck.slides.length) setSelection({ fragment, index: next });
  };

  const slideUrl = `${url}${slideFragment(slide.id)}`;

  return (
    <section className={styles.deck} id="slides" aria-labelledby="slides-title" ref={section}>
      <div className={styles.sectionHeading}>
        <h2 id="slides-title">Slides</h2>
        {deck.pdf && <Download asset={deck.pdf} scope={deckScope} />}
      </div>
      <div
        role="group"
        aria-roledescription="carousel"
        aria-label="Talk slides"
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
              (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) || dialog.current?.open) return;
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          change(event.key === 'ArrowLeft' ? -1 : 1);
        }}
      >
        <figure className={styles.slideFigure} id={slideFragment(slide.id).slice(1)}>
          <div
            className={styles.slideStage}
            ref={stage}
            onTouchStart={(event) => {
              const touch = event.touches[0];
              touchStart.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
            }}
            onTouchCancel={() => { touchStart.current = null; }}
            onTouchEnd={(event) => {
              const start = touchStart.current;
              touchStart.current = null;
              if (!start || event.touches.length) return;
              const end = event.changedTouches[0];
              const dx = end.clientX - start.x;
              const dy = end.clientY - start.y;
              if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) change(dx > 0 ? -1 : 1);
            }}
          >
            <SlideImage key={slide.id} slide={slide} priority={prioritiseOpening && index === 0} />
          </div>
          <div className={styles.slideToolbar}>
            {slide.download && <Download asset={slide.download} scope={slideScope} slide={slide} />}
            {ready && (
              <>
                <ShareActions key={slide.id} title={slide.title} url={slideUrl} scope={slideScope} subject="slide" />
                <button ref={expand} type="button" className={styles.control} onClick={() => {
                  if (!dialog.current?.showModal) return;
                  setExpanded(true);
                  dialog.current.showModal();
                }}>Expand</button>
              </>
            )}
          </div>
          <figcaption aria-live="polite" aria-atomic="true">
            <p className={styles.kicker}>Slide {index + 1} of {deck.slides.length}</p>
            <h3>{slide.title}</h3>
            <p>{slide.caption}</p>
          </figcaption>
        </figure>

        {ready && (
          <div className={styles.slideNavigation}>
            <button type="button" className={styles.control} aria-disabled={index === 0} onClick={() => change(-1)}>← Previous</button>
            <button type="button" className={styles.control} aria-disabled={index === deck.slides.length - 1} onClick={() => change(1)}>Next →</button>
            {deck.slides.length > 1 && (
              <label className={styles.slideChooser}>
                <span>Go to slide</span>
                <select className={styles.control} value={index} onChange={(event) => setSelection({ fragment, index: Number(event.target.value) })}>
                  {deck.slides.map(({ id, title }, order) => <option key={id} value={order}>{order + 1}. {title}</option>)}
                </select>
              </label>
            )}
          </div>
        )}
      </div>
      {deck.credit && <p className={styles.credit}>{deck.credit}</p>}

      <dialog ref={dialog} className={styles.slideDialog} aria-labelledby="expanded-slide-title" onClose={() => {
        setExpanded(false);
        expand.current?.focus();
      }}>
        <div className={styles.sectionHeading}>
          <h2 id="expanded-slide-title">{slide.title}</h2>
          <button type="button" className={styles.control} onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {expanded && <SlideImage key={slide.id} slide={slide} priority />}
        <p>{slide.caption}</p>
        <div className={styles.actions}>
          {slide.download && <Download asset={slide.download} scope={expandedScope} slide={slide} />}
          <ShareActions title={`${title} · ${slide.title}`} url={slideUrl} scope={expandedScope} subject="slide" />
        </div>
      </dialog>
    </section>
  );
}
