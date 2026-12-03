type ImpactMetric = 'minutes' | 'distinct-mentees' | 'countries' | 'weekly-slots' | 'rating' | 'adplist-recognition';

type ImpactEvidence = {
  status: 'pending';
  needs: string;
} | {
  status: 'verified';
  value: number | string;
  unit: string;
  definition: string;
  scope: string;
  asOf: string;
  checkedOn: string;
  source: string;
};

export const impactEvidence: Readonly<Record<ImpactMetric, ImpactEvidence>> = {
  minutes: { status: 'pending', needs: 'Documented completed minutes with platform and date scope' },
  'distinct-mentees': { status: 'pending', needs: 'Deduplicated participant count' },
  countries: { status: 'pending', needs: 'Documented aggregate count of countries' },
  'weekly-slots': { status: 'pending', needs: 'Current owner-confirmed schedule of offered slots' },
  rating: { status: 'pending', needs: 'Platform, period, scale and response count' },
  'adplist-recognition': { status: 'pending', needs: 'Award with date, category and geographic scope' },
};

// The original image is not available in the checkout. Keep the owner's
// transcription separate from the locally verified letter below.
export const earlierMentoringClubLetter = {
  status: 'owner-transcription',
  issuedOn: '2025-04-20',
  mentorSince: '2023-10-04',
  sessionsConducted: 30,
  averageFeedback: { value: 5, scale: 5, responseCount: null },
  badges: ['Certified Mentor', 'Outstanding Mentor'],
} as const;

export const mentoringExcellenceLetter = {
  status: 'verified-historical',
  platform: 'mentoring-club',
  file: '/assets/eduardo-aparicio-cardenes-mentoring-excellence-letter.pdf',
  description: 'Mentoring Excellence Letter',
  preview: '/images/mentor-profile/certified-mentor-light.png',
  issuedOn: '2025-07-20',
  mentorSince: '2023-10-04',
  checkedOn: '2026-12-03',
  sessionsConducted: 35,
  averageFeedback: { value: 5, scale: 5, responseCount: null },
  badges: ['Certified Mentor', 'Outstanding Mentor'],
} as const;

export const featuredMentoringStory = {
  guestOf: 'Vishakha Motwani',
  programme: 'The Unfiltered Engineer',
  publishedOn: '2026-08-13',
  recording: '/speaker/can-ai-take-this#recording',
  testimonial: { status: 'pending' },
  artwork: {
    status: 'pending',
    candidate: '/images/speaker/can-ai-take-this.webp',
    width: 1280,
    height: 720,
    credit: 'The Unfiltered Engineer · YouTube',
  },
} as const;

type BookingEvidence = {
  status: 'active' | 'unknown' | 'retired';
  href: string;
  profileConfirmed?: boolean;
  checkedOn: string;
  observation: string;
};

export const bookingEvidence: Readonly<Record<'adplist' | 'mentoring-club', BookingEvidence>> = {
  adplist: {
    status: 'unknown',
    href: 'https://adplist.org/mentors/eduardo-dev',
    profileConfirmed: true,
    checkedOn: '2026-12-03',
    observation: 'Public profile and 45-minute mentorship listing were reachable. Eligibility and slots were unverified.',
  },
  'mentoring-club': {
    status: 'unknown',
    href: 'https://www.mentoring-club.com/profiles/eduardo-ac',
    checkedOn: '2026-12-03',
    observation: 'The saved public profile timed out during the baseline probe.',
  },
};
