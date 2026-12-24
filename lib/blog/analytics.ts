import { analyticsAllowed, GA_MEASUREMENT_ID } from '../analytics';

const optOutKey = `ga-disable-${GA_MEASUREMENT_ID}` as const;

export function trackCvExample(version: string) {
  if (!['original', 'clear_and_concise', 'tailored'].includes(version) || !analyticsAllowed()) return;

  const provider = window as Window & {
    analyticsTagReady?: boolean;
    [optOutKey]?: boolean;
    gtag?: (command: 'event', name: string, params: Record<string, string>) => void;
  };
  if (!provider.analyticsTagReady || provider[optOutKey] || typeof provider.gtag !== 'function') return;

  try {
    provider.gtag('event', 'cv_pdf_click', { cv_version: version, send_to: GA_MEASUREMENT_ID });
  } catch {
    // The browser can still open the PDF if the analytics provider fails.
  }
}
