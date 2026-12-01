'use client';

import Script from 'next/script';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { analyticsAllowed, GA_MEASUREMENT_ID, setAnalyticsDisabled, subscribeToAnalyticsPreference } from '@/lib/analytics';

interface GoogleAnalyticsProps {
  trackingId?: string;
}

type AnalyticsProvider = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  analyticsTagReady?: boolean;
};

const serverPreference = () => false;

export const GoogleAnalytics = ({ trackingId = GA_MEASUREMENT_ID }: GoogleAnalyticsProps) => {
  const enabled = useSyncExternalStore(subscribeToAnalyticsPreference, analyticsAllowed, serverPreference);
  const configured = useRef(false);

  useEffect(() => {
    const provider = window as AnalyticsProvider;
    setAnalyticsDisabled(trackingId, !enabled);
    if (!enabled) provider.analyticsTagReady = false;
  }, [enabled, trackingId]);

  if (!enabled) return null;

  return <Script
    src={`https://www.googletagmanager.com/gtag/js?id=${trackingId}`}
    strategy="afterInteractive"
    onReady={() => {
      if (!analyticsAllowed()) return;
      const provider = window as AnalyticsProvider;
      setAnalyticsDisabled(trackingId, false);
      provider.dataLayer ??= [];
      // gtag consumes the JavaScript arguments object as its command format.
      // eslint-disable-next-line prefer-rest-params
      provider.gtag ??= function () { provider.dataLayer?.push(arguments); };
      if (!configured.current) {
        provider.gtag('js', new Date());
        provider.gtag('config', trackingId, {
          allow_google_signals: false,
          allow_ad_personalization_signals: false,
        });
        configured.current = true;
      }
      provider.analyticsTagReady = trackingId === GA_MEASUREMENT_ID;
      window.dispatchEvent(new Event('analytics-provider-ready'));
    }}
  />;
};

export type { GoogleAnalyticsProps };
