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

// The owner supplied this confirmation as an image for evidence review.
// Only the July letter below is published on the site.
export const earlierMentoringClubLetter = {
  status: 'verified-historical',
  platform: 'mentoring-club',
  checkedOn: '2026-12-03',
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

// Read from the public ADPList profile's community statistics; the owner confirmed the count.
export const adplistCommunityStatistics = {
  status: 'verified',
  platform: 'adplist',
  source: 'https://adplist.org/mentors/eduardo-dev',
  checkedOn: '2026-12-28',
  sessionsCompleted: 51,
  mentoringMinutes: 2295,
} as const;

// Sessions across platforms: completed on ADPList, plus those in the latest Mentoring Club letter.
export const mentoringSessionsTotal =
  adplistCommunityStatistics.sessionsCompleted + mentoringExcellenceLetter.sessionsConducted;

export const featuredMentoringStory = {
  guestOf: 'Vishakha Motwani',
  programme: 'The Unfiltered Engineer',
  publishedOn: '2026-08-13',
  recording: '/speaker/software-engineering-responsibility-and-accountability-in-the-age-of-ai#recording',
  testimonial: {
    status: 'pending',
    quote: "In our first session together, he pointed out strengths in my work I hadn't seen myself",
    source: 'https://www.linkedin.com/posts/eacardenes_ep-1-can-ai-take-this-feat-eduardo-aparicio-activity-7493718985906057217-VBbU',
  },
  artwork: {
    status: 'approved',
    src: '/images/speaker/can-ai-take-this.webp',
    approvedOn: '2026-12-04',
    credit: 'The Unfiltered Engineer · YouTube',
  },
} as const;

type BookingEvidence = {
  status: 'active' | 'unknown' | 'retired';
  href: string;
  profileConfirmed?: boolean;
  sessionMinutes?: number;
  checkedOn: string;
  observation: string;
};

export const bookingEvidence: Readonly<Record<'adplist' | 'mentoring-club', BookingEvidence>> = {
  adplist: {
    status: 'unknown',
    href: 'https://adplist.org/mentors/eduardo-dev',
    profileConfirmed: true,
    sessionMinutes: 45,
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
