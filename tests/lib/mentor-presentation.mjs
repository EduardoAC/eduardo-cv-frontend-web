import assert from 'node:assert/strict';

export const sectionIds = [
  'top', 'mentoring-impact', 'featured-story', 'how-i-can-help',
  'approach', 'mentoring-resources', 'testimonials', 'booking',
];

const expectedHero = [
  "Growing as an engineer is about more than mastering technologies. It's about developing the confidence to make decisions, communicate your ideas and take ownership of your career.",
  "My goal isn't to give you all the answers. It's to help you develop the tools, perspective and confidence to find them yourself.",
];

const expectedArticles = [
  'Strategic Mentorship: Maximising Impact with New Joiners',
  'Channeling Failure into Success: Mentoring Lessons for Engineers',
];

export function verifyMentorComposition(snapshot) {
  assert.deepEqual(snapshot.sections, sectionIds, 'Eight-section hierarchy');
  assert.deepEqual(snapshot.heroCopy, expectedHero, 'Full approved hero copy');
  assert.deepEqual(snapshot.heroActions, ['#booking', '#testimonials'], 'Both hero actions');
  assert.equal(snapshot.featuredTitle, 'Seeing potential. Building confidence.', 'Separate featured story');
  assert.equal(snapshot.resourceHeading, 'Mentoring beyond the session', 'Resources heading');
  assert.deepEqual(snapshot.recording, {
    title: 'Mentorship at Scale',
    description: 'In this conversation with Dan Neciu, I explore how mentoring sharpens communication, how engineers can make their impact visible when pursuing promotion, and how practising both sides of an interview changes the way we prepare. We also discuss turning frustration into learning and breaking unfamiliar challenges into manageable steps.',
    href: '/speaker/mentorship-at-scale#recording',
  }, 'Complete recording row');
  assert.deepEqual(snapshot.articles, expectedArticles, 'Two article cards below recording row');
}
