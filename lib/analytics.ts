export const GA_MEASUREMENT_ID = 'G-YRHBYKPJHZ';
export const ANALYTICS_PREFERENCE_KEY = 'eduardoac-analytics-preference';

type AnalyticsPreference = 'allow' | 'decline';
const preferenceEvent = 'analytics-preference-change';

export function setAnalyticsDisabled(trackingId: string, disabled: boolean) {
  Object.assign(window, { [`ga-disable-${trackingId}`]: disabled });
}

export function browserAnalyticsBlocked() {
  const browser = navigator as Navigator & { globalPrivacyControl?: boolean };
  return Boolean(browser.globalPrivacyControl || browser.doNotTrack === '1');
}

export function analyticsAllowed() {
  try {
    return !browserAnalyticsBlocked() && localStorage.getItem(ANALYTICS_PREFERENCE_KEY) === 'allow';
  } catch {
    return false;
  }
}

export function subscribeToAnalyticsPreference(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(preferenceEvent, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(preferenceEvent, onChange);
  };
}

export function setAnalyticsPreference(preference: AnalyticsPreference) {
  try {
    localStorage.setItem(ANALYTICS_PREFERENCE_KEY, preference);
  } catch {
    return false;
  }

  const enabled = analyticsAllowed();
  setAnalyticsDisabled(GA_MEASUREMENT_ID, !enabled);
  if (!enabled) {
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.split('=')[0].trim();
      if (!/^_ga(?:_[A-Z0-9]+)?$/i.test(name)) continue;
      const expired = `${name}=; Max-Age=0; Path=/`;
      document.cookie = expired;
      if (location.hostname === 'eduardoac.dev' || location.hostname.endsWith('.eduardoac.dev')) {
        document.cookie = `${expired}; Domain=eduardoac.dev`;
      }
    }
  }
  window.dispatchEvent(new Event(preferenceEvent));
  return true;
}
