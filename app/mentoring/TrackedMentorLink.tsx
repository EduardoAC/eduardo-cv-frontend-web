'use client';

import type { ComponentPropsWithoutRef } from 'react';
import { trackMentor, type MentorAction } from '@/lib/mentoring/analytics';

type Props = Omit<ComponentPropsWithoutRef<'a'>, 'onClick'> & { action: MentorAction };

export function TrackedMentorLink({ action, ...props }: Props) {
  return <a {...props} onClick={() => trackMentor(action)} />;
}
