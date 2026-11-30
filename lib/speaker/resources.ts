import type { Appearance } from './model';

export function getResourceAvailability({ recording, deck }: Pick<Appearance, 'recording' | 'deck'>) {
  return {
    video: recording?.status === 'available' ? recording : undefined,
    pending: recording?.status === 'pending',
    slides: deck,
  };
}

export function getTalkCover(appearance: Appearance) {
  const { video, slides } = getResourceAvailability(appearance);
  return appearance.cover ?? video?.thumbnail ??
    (slides?.slides[0] ? { ...slides.slides[0].preview, credit: slides.credit } : undefined);
}

export function isIndexableTalk(appearance: Appearance) {
  const { video, slides } = getResourceAvailability(appearance);
  return Boolean(video || slides || appearance.detail?.background.length);
}
