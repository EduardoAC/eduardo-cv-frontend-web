'use client';

import { useEffect, useRef, useState } from 'react';
import { trackSpeaker, type TalkScope } from '@/lib/speaker/analytics';
import { useBrowserControls } from './useBrowserControls';
import styles from './Speaker.module.scss';

type Props = {
  title: string;
  url: string;
  subject: 'talk' | 'slide';
  scope: TalkScope & { deck_id?: string; deck_revision?: string; slide_id?: string };
};

export function ShareActions({ title, url, subject, scope }: Props) {
  const { ready, canShare } = useBrowserControls();
  const [manualCopy, setManualCopy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const copyField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (manualCopy) {
      copyField.current?.focus();
      copyField.current?.select();
    }
  }, [manualCopy]);

  if (!ready) return null;
  const control = subject === 'talk' ? `${styles.control} ${styles.cta}` : styles.control;

  async function copyLink() {
    const properties = { ...scope, share_method: 'copy_link' } as const;
    trackSpeaker('share_click', properties);
    try {
      await navigator.clipboard.writeText(url);
      setManualCopy(false);
      setFeedback('Link copied.');
      trackSpeaker('link_copied', properties);
    } catch {
      setManualCopy(true);
      setFeedback('Select and copy this link.');
    }
  }

  async function share() {
    const properties = { ...scope, share_method: 'native' } as const;
    setFeedback('');
    trackSpeaker('share_click', properties);
    try {
      await navigator.share({ title, url });
      trackSpeaker('share_resolved', properties);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        trackSpeaker('share_cancelled', properties);
        return;
      }
      setFeedback('Sharing is unavailable. You can copy the link.');
    }
  }

  return (
    <>
      {canShare && <button type="button" className={control} onClick={share}>Share {subject}</button>}
      <button type="button" className={control} onClick={copyLink}>Copy {subject} link</button>
      <div className={`${styles.shareFeedback}${feedback || manualCopy ? '' : ` ${styles.emptyFeedback}`}`}>
        <span role="status">{feedback}</span>
        {manualCopy && <input ref={copyField} aria-label={`${subject} link`} value={url} readOnly onFocus={(event) => event.currentTarget.select()} />}
      </div>
    </>
  );
}
