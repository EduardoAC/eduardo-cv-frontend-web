import media from '@/content/mentoring/media.json';
import type { TestimonialPortrait } from '@/lib/mentoring/testimonials';

export type MentorImage = TestimonialPortrait & { alt: string };

export const approvedMedia: typeof media & { hero?: MentorImage } = media;

export const helpTopics = [
  ['code', 'Technical excellence', 'Build deeper engineering expertise, evaluate trade-offs and make better architectural decisions.'],
  ['trend', 'Career progression', 'Identify your strengths, find direction and develop a meaningful growth plan.'],
  ['conversation', 'Interview preparation', 'Practise interviews, communicate your experience and receive actionable feedback.'],
  ['people', 'Engineering leadership', 'Develop your influence, support others and navigate increasingly complex responsibilities.'],
] as const;

export const approachSteps = [
  ['Listen', 'Your situation', 'Understand what brought you here and what matters to you.'],
  ['Understand', 'Your challenges', 'Explore your challenges, goals and the context behind them.'],
  ['Challenge', 'Your perspective', 'Question assumptions, consider alternatives and develop your own perspective.'],
  ['Grow', 'Your next steps', 'Leave with practical next steps you can apply and build on.'],
] as const;

export const mentoringRecording = {
  title: 'Mentorship at Scale',
  durationMinutes: 58,
  description: 'Discover how I approach mentoring engineers, from breaking down unfamiliar challenges and preparing for interviews to navigating promotions, communicating impact and growing into Staff and Principal engineering roles.',
  href: '/speaker/software-engineering-mentorship-career-progression-and-burnout#recording',
  topics: ['Career growth', 'Technical leadership', 'Communication', 'Interviews'],
};

export const mentoringArticles = [
  {
    id: 'strategic_mentorship',
    title: 'Strategic Mentorship: Maximising Impact with New Joiners',
    description: 'Regular mentoring time, meaningful learning goals, reusable knowledge and patience can help new joiners become more independent. I share an investment-inspired framework for making that time count for both mentor and mentee.',
    href: '/blog/strategic-mentorship-maximising-impact-with-new-joiners',
  },
  {
    id: 'channeling_failure',
    title: 'Channeling Failure into Success: Mentoring Lessons for Engineers',
    description: 'Drawing on my own experience after recording a podcast, I explore how engineers can acknowledge frustration, reflect on setbacks and turn those lessons into practical goals and consistent action.',
    href: '/blog/channeling-failure-into-success-mentoring-lessons-for-engineers',
  },
] as const;

export const platformNames = {
  adplist: 'ADPList',
  'mentoring-club': 'Mentoring Club',
  direct: 'Direct submission',
} as const;
