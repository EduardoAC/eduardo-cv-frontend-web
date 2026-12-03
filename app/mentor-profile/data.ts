import type { TestimonialPortrait } from '@/lib/mentoring/testimonials';

export type MentorImage = TestimonialPortrait & { alt: string };

// Add a local asset here once its publication rights for this page are confirmed.
export const approvedMedia: Partial<Record<'hero' | 'story' | 'recording', MentorImage>> = {};

export const helpTopics = [
  ['Technical excellence', 'Build deeper engineering expertise, evaluate trade-offs and make better architectural decisions.'],
  ['Career progression', 'Identify your strengths, find direction and develop a meaningful growth plan.'],
  ['Interview preparation', 'Practise interviews, communicate your experience and receive actionable feedback.'],
  ['Engineering leadership', 'Develop your influence, support others and navigate increasingly complex responsibilities.'],
] as const;

export const approachSteps = [
  ['Listen', 'Understand what brought you here and what matters to you.'],
  ['Understand', 'Explore your challenges, goals and the context behind them.'],
  ['Challenge', 'Question assumptions, consider alternatives and develop your own perspective.'],
  ['Grow', 'Leave with practical next steps you can apply and build on.'],
] as const;

export const mentoringRecording = {
  title: 'Mentorship at Scale',
  description: 'A conversation about developing engineers and helping others grow.',
  href: '/speaker/mentorship-at-scale#recording',
};

export const mentoringArticles = [
  {
    id: 'strategic_mentorship',
    title: 'Strategic Mentorship: Maximising Impact with New Joiners',
    href: '/blog/strategic-mentorship-maximising-impact-with-new-joiners',
  },
  {
    id: 'channeling_failure',
    title: 'Channeling Failure into Success: Mentoring Lessons for Engineers',
    href: '/blog/channeling-failure-into-success-mentoring-lessons-for-engineers',
  },
] as const;

export const platformNames = {
  adplist: 'ADPList',
  'mentoring-club': 'Mentoring Club',
  direct: 'Direct submission',
} as const;
