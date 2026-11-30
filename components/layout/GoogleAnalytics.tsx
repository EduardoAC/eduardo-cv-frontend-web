'use client'

import Script from 'next/script'
import { GA_MEASUREMENT_ID } from '@/lib/analytics'

interface GoogleAnalyticsProps {
  trackingId?: string
}

export const GoogleAnalytics = ({
  trackingId = GA_MEASUREMENT_ID
}: GoogleAnalyticsProps) => {
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${trackingId}`}
        strategy="afterInteractive"
        onReady={() => {
          (window as Window & { analyticsTagReady?: boolean }).analyticsTagReady = trackingId === GA_MEASUREMENT_ID
        }}
      />
      <Script
        id="google-analytics"
        strategy="afterInteractive"
        nonce="google-analytics-nonce"
      >
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());

          gtag('config', '${trackingId}');
        `}
      </Script>
    </>
  )
}

export type { GoogleAnalyticsProps } 
