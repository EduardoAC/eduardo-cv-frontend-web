import { analyticsAllowed, GA_MEASUREMENT_ID } from '../analytics';

type Surface = 'speaker_index' | 'talk_detail' | 'expanded_view';

export type TalkScope = {
  talk_id: string;
  appearance_id: string;
  work_id?: string;
  surface: Surface;
};

type MediaScope = TalkScope & {
  deck_id?: string;
  deck_revision?: string;
  slide_id?: string;
};

type DeckScope = MediaScope & Required<Pick<MediaScope, 'deck_id' | 'deck_revision'>>;
type SlideScope = DeckScope & Required<Pick<MediaScope, 'slide_id'>>;
type ShareScope = MediaScope & { share_method: 'native' | 'copy_link' };

type Events = {
  deck_open: DeckScope;
  slide_view: SlideScope;
  asset_download_click: DeckScope & { asset_id: string; asset_kind: 'deck' | 'slide'; file_format: 'pdf' | 'png' };
  share_click: ShareScope;
  share_resolved: ShareScope;
  link_copied: ShareScope;
  share_cancelled: ShareScope;
  watch_click: TalkScope & { recording_action: 'publisher' | 'load_player' };
  speaker_contact_click: TalkScope | { surface: 'speaker_index' };
  talk_related_article_click: TalkScope & { article_id: string };
};

const optOutKey = `ga-disable-${GA_MEASUREMENT_ID}` as const;
const keyPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const idKeys = ['talk_id', 'appearance_id', 'work_id', 'deck_id', 'deck_revision', 'slide_id', 'asset_id', 'article_id'] as const;
const surfaces = ['speaker_index', 'talk_detail', 'expanded_view'];
const shareMethods = ['native', 'copy_link'];
const events = ['deck_open', 'slide_view', 'asset_download_click', 'share_click', 'share_resolved', 'link_copied', 'share_cancelled', 'watch_click', 'speaker_contact_click', 'talk_related_article_click'];

// Talk views use the existing page-view event with the detail route as its page path.
export function trackSpeaker<Event extends keyof Events>(event: Event, props: Events[Event]) {
  const provider = window as Window & {
    gtag?: (command: 'event', name: string, params: Record<string, string>) => void;
    analyticsTagReady?: boolean;
    [optOutKey]?: boolean;
  };
  if (!provider.analyticsTagReady || typeof provider.gtag !== 'function' ||
      provider[optOutKey] || !analyticsAllowed() || !events.includes(event)) return false;

  const params: Record<string, string> = {};
  const input = props as Record<string, unknown>;
  for (const key of idKeys) {
    const value = input[key];
    if (value === undefined) continue;
    if (typeof value !== 'string' || value.length > (key === 'article_id' ? 120 : 64) || !keyPattern.test(value)) return false;
    params[key] = value;
  }
  if (!surfaces.includes(props.surface)) return false;
  params.surface = props.surface;
  if (typeof input.share_method === 'string' && shareMethods.includes(input.share_method)) {
    params.share_method = input.share_method;
  }
  if (event === 'watch_click' && (input.recording_action === 'publisher' || input.recording_action === 'load_player')) {
    params.recording_action = input.recording_action;
  }
  if (event === 'asset_download_click') {
    // GA collects matching extension clicks automatically when File downloads is enabled.
    // Emit the richer PDF event once that stream setting has been disabled and verified.
    if (input.asset_kind === 'deck' && input.file_format === 'pdf' &&
        process.env.NEXT_PUBLIC_SPEAKER_MANUAL_PDF_EVENTS === '1') {
      params.asset_kind = 'deck';
      params.file_format = 'pdf';
    } else if (input.asset_kind === 'slide' && input.file_format === 'png') {
      params.asset_kind = 'slide';
      params.file_format = 'png';
    } else {
      return false;
    }
  }

  try {
    provider.gtag('event', event, { ...params, send_to: GA_MEASUREMENT_ID });
    return true;
  } catch {
    return false;
  }
}
