'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const getServerSnapshot = () => false;
const getBrowserSnapshot = () => true;
const getShareSnapshot = () => typeof navigator.share === 'function';

export function useBrowserControls() {
  const ready = useSyncExternalStore(subscribe, getBrowserSnapshot, getServerSnapshot);
  const canShare = useSyncExternalStore(subscribe, getShareSnapshot, getServerSnapshot);
  return { ready, canShare };
}
