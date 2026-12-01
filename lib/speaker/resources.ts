import type { Appearance } from './model';

export function compareAppearanceDates(a: Pick<Appearance, 'date'>, b: Pick<Appearance, 'date'>) {
  return (b.date ?? '').localeCompare(a.date ?? '');
}

export function getResourceAvailability({ recording, deck }: Pick<Appearance, 'recording' | 'deck'>) {
  return {
    video: recording?.status === 'available' ? recording : undefined,
    pending: recording?.status === 'pending',
    slides: deck,
  };
}

export function getLatestRecordedTalks(appearances: readonly Appearance[], featuredId?: string) {
  return appearances
    .filter((appearance) => appearance.id !== featuredId && appearance.format !== 'demonstration' &&
      appearance.date && getResourceAvailability(appearance).video)
    .sort(compareAppearanceDates)
    .slice(0, 3);
}

export function getTalkCover(appearance: Appearance) {
  const { video, slides } = getResourceAvailability(appearance);
  const opening = slides?.slides[0];
  return opening ? { ...opening.preview, credit: slides.credit } : appearance.cover ?? video?.thumbnail;
}

export function isIndexableTalk(appearance: Appearance) {
  const { video, slides } = getResourceAvailability(appearance);
  return Boolean(video || slides || appearance.detail?.background.length);
}
