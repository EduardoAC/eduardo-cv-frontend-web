import inventory from '@/content/speaker/appearances.json';
import type { Appearance } from './model';
import { isIndexableTalk } from './resources';

export const appearances = (inventory as Appearance[])
  .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));

export const details = appearances.filter(isIndexableTalk);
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
};
