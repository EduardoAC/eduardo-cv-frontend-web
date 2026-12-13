import { feature } from './evolution';
import type { CostRow } from './cost-history';

const labels: Record<string, string> = {
  'initial-preflight': 'Preflight',
  'hook-trust': 'Hook trust',
  'capture-verification': 'Verification',
  delivery: 'Delivery',
};

export const featuredDelivery = feature.delivery;
export const featuredPrompts = featuredDelivery.details.prompts.map((prompt) => ({
  ...prompt,
  title: labels[prompt.id],
  date: prompt.cutoff.slice(0, 10),
  at: prompt.cutoff,
  href: '',
  measured: true,
  tokens: prompt.usage.total_tokens,
  seconds: null,
  estimate: null,
})) satisfies CostRow[];

// ICU versions can disagree on compact suffix case between the static build and browser.
export const compactTokens = (value: number) => new Intl.NumberFormat('en-GB', {
  notation: 'compact', maximumFractionDigits: value >= 1_000_000 ? 2 : 0,
}).format(value).toUpperCase();

export const featuredRootComposition = [
  { label: 'Cached input', tokens: featuredPrompts.reduce((sum, p) => sum + p.usage.cached_input_tokens, 0) },
  { label: 'Uncached input', tokens: featuredPrompts.reduce((sum, p) => sum + p.usage.input_tokens - p.usage.cached_input_tokens, 0) },
  { label: 'Output', tokens: featuredPrompts.reduce((sum, p) => sum + p.usage.output_tokens, 0) },
];

export const featuredDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long', timeZone: 'UTC',
}).format(new Date(featuredDelivery.through));
