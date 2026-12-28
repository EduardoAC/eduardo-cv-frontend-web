import { analyticsAllowed, GA_MEASUREMENT_ID } from '../analytics';

const events = {
  mentor_booking_section_click: null,
  mentor_testimonials_click: null,
  mentor_contact_click: null,
  mentor_testimonial_platform_filter: { key: 'platform', values: ['all', 'adplist', 'mentoring_club'] },
  // Years are bounded to the archive's range; extend the list when a newer testimonial is added.
  mentor_testimonial_year_filter: { key: 'year', values: ['all', '2023', '2024', '2025', '2026'] },
  mentor_testimonial_reveal: { key: 'reveal_method', values: ['more', 'all'] },
  mentor_recording_click: { key: 'resource_id', values: ['unfiltered_engineer', 'mentorship_at_scale'] },
  mentor_article_click: { key: 'resource_id', values: ['strategic_mentorship', 'channeling_failure'] },
  mentor_booking_platform_click: { key: 'platform', values: ['adplist', 'mentoring_club'] },
} as const;

export type MentorAction = {
  [Name in keyof typeof events]: typeof events[Name] extends { values: readonly (infer Value)[] }
    ? { name: Name; value: Value }
    : { name: Name };
}[keyof typeof events];

const optOutKey = `ga-disable-${GA_MEASUREMENT_ID}` as const;

export function trackMentor(action: MentorAction) {
  if (typeof window === 'undefined' || !analyticsAllowed()) return false;

  const provider = window as Window & {
    analyticsTagReady?: boolean;
    [optOutKey]?: boolean;
    gtag?: (command: 'event', name: string, params: Record<string, string>) => void;
  };
  if (!provider.analyticsTagReady || provider[optOutKey] || typeof provider.gtag !== 'function' ||
    !Object.prototype.hasOwnProperty.call(events, action.name)) return false;

  const params: Record<string, string> = { surface: 'mentor_profile', send_to: GA_MEASUREMENT_ID };
  const definition = events[action.name];
  if (definition) {
    if (!('value' in action) || !(definition.values as readonly string[]).includes(action.value)) return false;
    params[definition.key] = action.value;
  }

  try {
    provider.gtag('event', action.name, params);
    return true;
  } catch {
    return false;
  }
}
