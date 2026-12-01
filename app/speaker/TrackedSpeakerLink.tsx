'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { trackSpeaker, type TalkScope } from '@/lib/speaker/analytics';

type Props = {
  href: string;
  className?: string;
  children: ReactNode;
} & (
  { action: 'speaker_contact_click'; scope: TalkScope | { surface: 'speaker_index' } } |
  { action: 'talk_related_article_click'; scope: TalkScope & { article_id: string } }
);

export function TrackedSpeakerLink({ href, className, children, ...props }: Props) {
  return <Link href={href} className={className} prefetch={false} onClick={() => {
    if (props.action === 'speaker_contact_click') trackSpeaker(props.action, props.scope);
    else trackSpeaker(props.action, props.scope);
  }}>{children}</Link>;
}
