'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { trackSpeaker, type TalkScope } from '@/lib/speaker/analytics';
import type { Deck, Slide, SpeakerAsset } from '@/lib/speaker/model';
import { ShareActions } from './ShareActions';
import { useBrowserControls } from './useBrowserControls';
import styles from './Speaker.module.scss';

type DeckScope = TalkScope & { deck_id: string; deck_revision: string };
type Props = {
  deck: Pick<Deck, 'id' | 'revision' | 'slides' | 'pdf' | 'credit'>;
  title: string; url: string; scope: TalkScope;
  prioritiseOpening?: boolean;
  children: ReactNode;
};

const slideChange = 'speaker-slide-change';
function subscribeToFragment(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  window.addEventListener(slideChange, onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
    window.removeEventListener(slideChange, onChange);
  };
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
        const tracked = slideId
          ? trackSpeaker('slide_view', { ...scope, slide_id: slideId })
          : trackSpeaker('deck_open', scope);
        if (tracked) seen.current.add(key);
      }, 1000);
    };

    const observer = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      intersecting = last.isIntersecting && last.intersectionRatio >= 0.5;
      syncTimer();
    }, { threshold: 0.5 });
    observer.observe(element);
    document.addEventListener('visibilitychange', syncTimer);
    window.addEventListener('analytics-provider-ready', syncTimer);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncTimer);
      window.removeEventListener('analytics-provider-ready', syncTimer);
    };
  }, [scope, target, slideId]);
}

function SlideImage({ slide, actualSize = false, priority = false }: { slide: Slide; actualSize?: boolean; priority?: boolean }) {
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
      sizes={actualSize ? `${preview.width}px` : '(min-width: 1160px) 1060px, 92vw'}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      style={actualSize ? { inlineSize: preview.width } : undefined}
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

export function SlideViewer({ deck, title, url, scope, prioritiseOpening, children }: Props) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const expand = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [actualSize, setActualSize] = useState(false);
  const localFragment = useRef('');
  const { ready } = useBrowserControls();
  const fragment = useSyncExternalStore(subscribeToFragment, browserFragment, serverFragment);
  const linkedSlide = deck.slides.findIndex((slide) => slideFragment(slide.id) === fragment);
  const index = Math.max(0, linkedSlide);
  const slide = deck.slides[index];
  const deckScope = useMemo(() => ({
    ...scope, deck_id: deck.id, deck_revision: deck.revision,
  }), [scope, deck.id, deck.revision]);
  const slideScope = { ...deckScope, slide_id: slide?.id };
  const expandedScope = { ...slideScope, surface: 'expanded_view' } as const;
  useExposure(stage, deckScope);
  useExposure(stage, deckScope, slide?.id);

  useEffect(() => {
    if (linkedSlide !== -1 && localFragment.current !== fragment) section.current?.scrollIntoView({ behavior: 'instant' });
    localFragment.current = '';
  }, [fragment, linkedSlide]);

  if (!slide) return null;

  const choose = (position: number) => {
    const next = deck.slides[position];
    if (!next || position === index) return;
    localFragment.current = slideFragment(next.id);
    window.history.replaceState(null, '', localFragment.current);
    window.dispatchEvent(new Event(slideChange));
  };

  const slideUrl = `${url}${slideFragment(slide.id)}`;
  const previous = (label = '← Previous') => (
    <button type="button" className={styles.control} aria-disabled={index === 0} onClick={() => choose(index - 1)}>{label}</button>
  );
  const next = (label = 'Next →') => (
    <button type="button" className={styles.control} aria-disabled={index === deck.slides.length - 1} onClick={() => choose(index + 1)}>{label}</button>
  );
  const readNotes = () => {
    const target = document.getElementById(slideFragment(slide.id).slice(1));
    const notes = target?.closest('details');
    if (notes) notes.open = true;
    target?.focus();
  };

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
          choose(index + (event.key === 'ArrowLeft' ? -1 : 1));
        }}
      >
        <figure className={styles.slideFigure} data-slide-id={slide.id}>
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
              if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) choose(index + (dx > 0 ? -1 : 1));
            }}
          >
            <SlideImage key={slide.id} slide={slide} priority={prioritiseOpening && index === 0} />
          </div>
          <div className={styles.slideNavigation}>
            {ready && previous()}
            <p className={`${styles.kicker} ${styles.slideProgress}`} aria-live="polite">Slide {index + 1} of {deck.slides.length}</p>
            {ready && next()}
            {ready && deck.slides.length > 1 && (
              <label className={styles.slideChooser}>
                <span>Go to slide</span>
                <select className={styles.control} value={index} onChange={(event) => choose(Number(event.target.value))}>
                  {deck.slides.map(({ id, title }, order) => <option key={id} value={order}>{order + 1}. {title}</option>)}
                </select>
              </label>
            )}
          </div>
          <div className={styles.slideToolbar}>
            {slide.download && <Download asset={slide.download} scope={slideScope} slide={slide} />}
            {ready && (
              <>
                <ShareActions key={slide.id} title={slide.title} url={slideUrl} scope={slideScope} subject="slide" />
                <button ref={expand} type="button" className={styles.control} onClick={() => {
                  if (!dialog.current?.showModal) return;
                  expand.current?.focus({ preventScroll: true });
                  setExpanded(true);
                  dialog.current.showModal();
                }}>Expand</button>
                <button type="button" className={styles.control} onClick={readNotes}>Read slide notes</button>
              </>
            )}
          </div>
          <figcaption aria-live="polite" aria-atomic="true">
            <h3>{slide.title}</h3>
            <p>{slide.caption}</p>
          </figcaption>
        </figure>
      </div>
      {deck.credit && <p className={styles.credit}>{deck.credit}</p>}
      {children}

      <dialog ref={dialog} className={styles.slideDialog} aria-labelledby="expanded-slide-title" onClose={() => {
        setExpanded(false);
        setActualSize(false);
      }}>
        <div className={styles.sectionHeading}>
          <h2 id="expanded-slide-title">Expanded slide</h2>
          <button type="button" className={styles.control} onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {expanded && <div className={styles.zoomArea} data-actual-size={actualSize} tabIndex={actualSize ? 0 : undefined} role="region" aria-label="Slide image">
          <SlideImage key={slide.id} slide={slide} actualSize={actualSize} />
        </div>}
        <div className={styles.actions}>
          {previous('Previous slide')}
          {next('Next slide')}
          <button type="button" className={styles.control} aria-pressed={actualSize} onClick={() => setActualSize(!actualSize)}>Actual size</button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <p>Slide {index + 1} of {deck.slides.length}</p>
          <h3>{slide.title}</h3>
          <p>{slide.caption}</p>
          {slide.notes && <p>{slide.notes}</p>}
        </div>
        <div className={styles.actions}>
          {slide.download && <Download asset={slide.download} scope={expandedScope} slide={slide} />}
          <ShareActions title={`${title} · ${slide.title}`} url={slideUrl} scope={expandedScope} subject="slide" />
        </div>
      </dialog>
    </section>
  );
}
