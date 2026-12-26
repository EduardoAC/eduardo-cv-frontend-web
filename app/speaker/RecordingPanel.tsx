'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { AvailableRecording, SpeakerImage } from '@/lib/speaker/model';
import { trackSpeaker, type TalkScope } from '@/lib/speaker/analytics';
import { useBrowserControls } from './useBrowserControls';
import styles from './Speaker.module.scss';

export function RecordingPanel({ recording, cover, coverCredit, title, scope, podcast = false, preloadCover = false }: {
  recording: AvailableRecording; cover?: SpeakerImage; coverCredit?: string; title: string; scope: TalkScope; podcast?: boolean;
  preloadCover?: boolean;
}) {
  const { ready } = useBrowserControls();
  const [loadPlayer, setLoadPlayer] = useState(false);
  const player = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (loadPlayer) player.current?.focus({ preventScroll: true });
  }, [loadPlayer]);
  const { youtubeId, watchUrl } = recording;

  return (
    <section className={styles.recording} id="recording" aria-labelledby="talk-recording">
      <div className={styles.sectionHeading}>
        <h2 id="talk-recording">{podcast ? 'Episode' : 'Recording'}</h2>
        <a className={styles.textLink} href={watchUrl} onClick={() => trackSpeaker('watch_click', { ...scope, recording_action: 'publisher' })}>
          Watch on the publisher’s site
        </a>
      </div>
      {(cover || youtubeId) && (
        <figure>
          <div className={`${styles.videoStage}${cover ? '' : ` ${styles.coverlessVideoStage}`}`}>
            {loadPlayer && youtubeId ? (
              <iframe
                ref={player}
                src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
                title={`Video: ${title}`}
                referrerPolicy="strict-origin-when-cross-origin"
                allow="encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
            ) : (
              <>
                {cover && <Image src={cover.src} alt={cover.alt} width={cover.width} height={cover.height}
                  sizes="(min-width: 1160px) 1060px, 92vw" preload={preloadCover} />}
                {youtubeId && (
                  <button type="button" className={`${styles.control} ${styles.loadPlayer}`} disabled={!ready} onClick={() => {
                    setLoadPlayer(true);
                    trackSpeaker('watch_click', { ...scope, recording_action: 'load_player' });
                  }}>
                    <span aria-hidden="true">▶</span> Load YouTube player
                  </button>
                )}
              </>
            )}
          </div>
          {coverCredit && !loadPlayer && <figcaption className={styles.credit}>{coverCredit}</figcaption>}
        </figure>
      )}
    </section>
  );
}
