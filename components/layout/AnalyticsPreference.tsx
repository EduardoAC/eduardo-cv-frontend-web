'use client';

import { useState, useSyncExternalStore } from 'react';
import {
  analyticsAllowed, browserAnalyticsBlocked, setAnalyticsPreference, subscribeToAnalyticsPreference,
} from '@/lib/analytics';
import styles from './AnalyticsPreference.module.scss';

const serverPreference = () => false;

export function AnalyticsPreference() {
  const enabled = useSyncExternalStore(subscribeToAnalyticsPreference, analyticsAllowed, serverPreference);
  const [feedback, setFeedback] = useState('');

  return (
    <details className={styles.settings} id="analytics-preferences">
      <summary>Analytics preferences</summary>
      <p>Google Analytics is optional. If you allow it, Google receives information about the pages you visit and the resources you use. You can turn it off here at any time.</p>
      <button type="button" onClick={() => {
        if (!enabled && browserAnalyticsBlocked()) {
          setFeedback('Your browser’s privacy preference keeps analytics off.');
          return;
        }
        setFeedback(setAnalyticsPreference(enabled ? 'decline' : 'allow')
          ? enabled ? 'Analytics is off.' : 'Analytics is on.'
          : 'Your browser could not save this preference.');
      }}>{enabled ? 'Turn analytics off' : 'Allow analytics'}</button>
      <p role="status">{feedback}</p>
    </details>
  );
}
