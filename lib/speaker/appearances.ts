import inventory from '@/content/speaker/appearances.json';
import type { Appearance } from './model';

export const appearances = (inventory as Appearance[])
  .filter((appearance) => appearance.status === 'delivered')
  .sort((a, b) => b.date.localeCompare(a.date));

export const details = appearances.filter((appearance) => appearance.detail);
export const getAppearanceDetail = (slug: string) => details.find((appearance) => appearance.slug === slug);
export const talkPath = (slug: string) => `/speaker/${slug}`;

const dateFormat = 'en-GB';

export function formatAppearanceDate({ date, datePrecision }: Appearance) {
  return new Intl.DateTimeFormat(dateFormat, {
    year: 'numeric',
    month: 'long',
    day: datePrecision === 'day' ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(new Date(date));
}

export const familyLabels: Record<string, string> = {
  'payment-performance': 'Payment performance',
  'api-contracts': 'API contracts',
};
