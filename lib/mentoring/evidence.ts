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

type MentorRanking = {
  tier: 10 | 50 | 100;
  area: 'Front-end';
  period: { start: string; end: string; label: string };
  certificateId: string;
  source: string;
  copy: string;
};

const ranking = (tier: MentorRanking['tier'], id: string, start: string, end: string, label: string): MentorRanking => ({
  tier,
  area: 'Front-end',
  period: { start, end, label },
  certificateId: id + '-front-end-772a2c',
  source: 'https://adplist.org/community-certifications/' + id + '-front-end-772a2c',
  copy: '/assets/mentoring-credentials/adplist-' + id + '-front-end.webp',
});

// ADPList's quarterly rankings of the highest-impact mentors in each area, newest first.
// Periods and IDs were read from each certificate on 28 December 2026. The local copies are the
// unmodified certificate images, kept so each credential stays verifiable if the platform page changes.
export const mentoringRankings: readonly MentorRanking[] = [
  ranking(50, 'top50-jun-2026', '2026-04', '2026-06', 'April to June 2026'),
  ranking(10, 'top10-mar-2026', '2026-01', '2026-03', 'January to March 2026'),
  ranking(50, 'top50-dec-2025', '2025-10', '2025-12', 'October to December 2025'),
  ranking(100, 'top100-sep-2025', '2025-07', '2025-09', 'July to September 2025'),
  ranking(100, 'top100-jun-2025', '2025-04', '2025-06', 'April to June 2025'),
];

export const topMentorRanking = mentoringRankings.reduce((best, entry) => entry.tier < best.tier ? entry : best);

export const impactEvidence: Readonly<Record<ImpactMetric, ImpactEvidence>> = {
  minutes: { status: 'pending', needs: 'Documented completed minutes with platform and date scope' },
  'distinct-mentees': { status: 'pending', needs: 'Deduplicated participant count' },
  countries: { status: 'pending', needs: 'Documented aggregate count of countries' },
  'weekly-slots': { status: 'pending', needs: 'Current owner-confirmed schedule of offered slots' },
  rating: { status: 'pending', needs: 'Platform, period, scale and response count' },
  'adplist-recognition': {
    status: 'verified',
    value: 'Top ' + topMentorRanking.tier,
    unit: 'quarterly ranking tier',
    definition: 'ADPList ranks the highest-impact mentors in each area of expertise every quarter, based on verified mentorship activity',
    scope: topMentorRanking.area + ', worldwide, ' + topMentorRanking.period.label,
    asOf: topMentorRanking.period.end,
    checkedOn: '2026-12-28',
    source: topMentorRanking.source,
  },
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
