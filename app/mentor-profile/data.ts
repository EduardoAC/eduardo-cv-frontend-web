import media from '@/content/mentoring/media.json';
import type { TestimonialPortrait } from '@/lib/mentoring/testimonials';

export type MentorImage = TestimonialPortrait & { alt: string };

export const approvedMedia = media;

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
  description: 'Dan Neciu and I discuss career changes, promotions and burnout. The episode covers mock interviews, frontend system design and how the work changes when engineers move into Staff or Principal roles.',
  href: '/speaker/mentorship-at-scale#recording',
};

export const mentoringArticles = [
  {
    id: 'strategic_mentorship',
    title: 'Strategic Mentorship: Maximising Impact with New Joiners',
    description: 'Set clear goals, share reusable learning materials and help new joiners build the confidence to work independently.',
    href: '/blog/strategic-mentorship-maximising-impact-with-new-joiners',
  },
  {
    id: 'channeling_failure',
    title: 'Channeling Failure into Success: Mentoring Lessons for Engineers',
    description: 'Use feedback and reflection to turn a setback into practical steps for your next interview or career decision.',
    href: '/blog/channeling-failure-into-success-mentoring-lessons-for-engineers',
  },
] as const;

export const platformNames = {
  adplist: 'ADPList',
  'mentoring-club': 'Mentoring Club',
  direct: 'Direct submission',
} as const;
