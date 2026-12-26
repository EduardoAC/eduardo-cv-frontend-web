import inventory from '@/content/speaker/appearances.json';
import type { Appearance } from './model';
import { compareAppearanceDates, isIndexableTalk } from './resources';

export const appearances = (inventory as Appearance[])
  .sort(compareAppearanceDates);

export const details = appearances.filter(isIndexableTalk);
export const getAppearanceById = (id: string) => appearances.find((appearance) => appearance.id === id);
export const getAppearanceDetail = (slug: string) => appearances.find((appearance) => appearance.slug === slug);
export const talkPath = (slug: string) => `/speaker/${slug}`;

const dateFormat = 'en-GB';

export function formatAppearanceDate({ date, datePrecision }: Appearance) {
  if (!date) return undefined;
  return new Intl.DateTimeFormat(dateFormat, {
    year: 'numeric',
    month: 'long',
    day: datePrecision === 'day' ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(new Date(date));
}

export const familyLabels: Record<string, string> = {
  'aws-migration': 'AWS migration',
  'payment-platform-evolution': 'Payment platforms',
  'payment-performance': 'Payment performance',
  'api-contracts': 'API contracts',
  'outside-in-testing': 'Outside-in testing',
  'continuous-deployment': 'Continuous deployment',
  'maker-mindset': 'Maker mindset',
  'engineering-effectiveness': 'Engineering effectiveness',
  'mentoring': 'Mentoring',
  'engineering-and-ai': 'Engineering and AI',
};

// Keep the archive's focused families and point readers to the existing article collections.
export const familyBlogTopics: Partial<Record<string, string>> = {
  'aws-migration': 'frontend-architecture',
  'payment-platform-evolution': 'frontend-architecture',
  'payment-performance': 'web-performance-reliability-security',
  'api-contracts': 'developer-experience',
  'outside-in-testing': 'testing-strategy',
  'continuous-deployment': 'testing-strategy',
  'engineering-effectiveness': 'developer-experience',
  'mentoring': 'engineering-leadership',
};

// The row and byline label: an accepted talk that has not happened yet says so.
export function appearanceFormat(appearance: Appearance) {
  const label = formatLabel(appearance);
  return appearance.status === 'upcoming' ? `Upcoming ${label.toLowerCase()}` : label;
}

// The archive filter label, shared by delivered and upcoming talks of one format.
export function formatLabel(appearance: Appearance) {
  if (appearance.status === 'presentation') return 'Dated slide deck';
  switch (appearance.format) {
    case 'conference': return 'Conference talk';
    case 'meetup': return 'Meetup talk';
    case 'podcast': return 'Podcast';
    case 'demonstration': return 'Project demonstration';
    default: return 'Talk';
  }
}
