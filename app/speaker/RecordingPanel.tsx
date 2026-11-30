'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { AvailableRecording, SpeakerImage } from '@/lib/speaker/model';
import { trackSpeaker, type TalkScope } from '@/lib/speaker/analytics';
import { useBrowserControls } from './useBrowserControls';
import styles from './Speaker.module.scss';

export function RecordingPanel({ recording, cover, title, scope }: {
  recording: AvailableRecording; cover?: SpeakerImage & { credit?: string }; title: string; scope: TalkScope;
}) {
  const { ready } = useBrowserControls();
  const [loadPlayer, setLoadPlayer] = useState(false);
  const player = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (loadPlayer) player.current?.focus({ preventScroll: true });
  }, [loadPlayer]);
  const { youtubeId, watchUrl } = recording;
  const trackWatch = () => trackSpeaker('watch_click', scope);

  return (
    <section className={styles.recording} id="recording" aria-labelledby="talk-recording">
      <div className={styles.sectionHeading}>
        <h2 id="talk-recording">Recording</h2>
        <a className={styles.textLink} href={watchUrl} onClick={trackWatch}>Watch on the publisher’s site <span aria-hidden="true">↗</span></a>
      </div>
      {(cover || (ready && youtubeId)) && (
        <figure className={styles.recordingFigure}>
          <div className={styles.videoStage}>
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
                {cover && <Image src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} sizes="(min-width: 1160px) 1060px, 92vw" loading="eager" fetchPriority="high" />}
                {ready && youtubeId && (
                  <button type="button" className={`${styles.control} ${styles.loadPlayer}`} onClick={() => { setLoadPlayer(true); trackWatch(); }}>
                    <span aria-hidden="true">▶</span> Load YouTube player
                  </button>
                )}
              </>
            )}
          </div>
          {cover?.credit && !loadPlayer && <figcaption>{cover.credit}</figcaption>}
        </figure>
      )}
    </section>
  );
}
