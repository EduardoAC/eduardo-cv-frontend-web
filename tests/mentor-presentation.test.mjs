import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DomUtils } from 'htmlparser2';
import { legacyReviewDigest } from '../lib/mentoring/testimonials.ts';
import exportedHtml from '../scripts/lib/exported-html.js';
import { verifyMentorComposition } from './lib/mentor-presentation.mjs';

const defaultExport = new URL('../dist/mentor-profile.html', import.meta.url);
const page = exportedHtml.readHtml(readFileSync(process.env.MENTOR_HTML ?? defaultExport, 'utf8'));
const id = value => page.elements.find(node => node.attribs?.id === value);
const find = (node, tag) => DomUtils.findOne(el => el.name === tag, node.children);
const findAll = (node, tag) => DomUtils.findAll(el => el.name === tag, node.children);
const text = DomUtils.textContent;
const hero = id('top');
const resource = id('mentoring-resources');
const [recording, ...articles] = findAll(resource, 'article');
const story = id('featured-story');
const media = JSON.parse(readFileSync(new URL('../content/mentoring/media.json', import.meta.url)));
const mediaSlots = [...(media.hero ? [hero] : []), story, recording, ...articles, id('booking')]
  .map(slot => [slot.attribs?.id ?? text(find(slot, 'h3')), findAll(slot, 'img')]);
const help = findAll(id('how-i-can-help'), 'li');
const approach = findAll(id('approach'), 'li');
const booking = id('booking');
const { approvedPortraits, legacyRecords } = JSON.parse(readFileSync(new URL('../app/mentor-profile/testimonial-catalogue.json', import.meta.url)));

function verifyBookingAction(links) {
  assert.deepEqual(links[0], ['Book a mentoring session', 'https://adplist.org/mentors/eduardo-dev'], 'Booking intent and destination');
  assert.deepEqual(links.map(([, href]) => href), ['https://adplist.org/mentors/eduardo-dev', '/contact', '#top']);
}

function verifyPortraitCoverage(expectedIds, renderedIds) {
  assert.deepEqual(renderedIds.toSorted(), expectedIds.toSorted(), 'Rendered portrait coverage must match approvals by record');
}

function verifyRequiredMedia(slots) {
  for (const [name, images] of slots) {
    assert.equal(images.length, 1, `One visual in ${name}`);
    const [image] = images;
    assert.match(image.attribs.src, /^\/(?:images|generated\/site-images)\//);
    assert.doesNotMatch(image.attribs.src, /graduation/i);
    if (name === 'top') assert.ok(image.attribs.alt.trim(), 'An approved portrait identifies its subject');
    else if (name === 'featured-story') assert.equal(image.attribs.alt, media.story.alt);
    else if (name === 'Mentorship at Scale') assert.equal(image.attribs.alt, media.recording.alt);
    else assert.equal(image.attribs.alt, '', 'Decorative artwork is omitted from the accessible reading order');
    assert.ok(Number(image.attribs.width) > 0 && Number(image.attribs.height) > 0);
    assert.match(image.attribs.srcset, /\d+[wx],/);
  }
}

const snapshot = {
  sections: page.withTag('main')[0].children.filter(node => node.attribs?.id).map(node => node.attribs.id),
  heroCopy: findAll(hero, 'p').map(text).filter(copy => copy.length > 75),
  heroActions: findAll(hero, 'a').map(link => link.attribs.href),
  featuredTitle: text(find(id('featured-story'), 'h2')),
  resourceHeading: text(find(resource, 'h2')),
  recording: {
    title: text(find(recording, 'h3')),
    description: text(findAll(recording, 'p')[1]),
    href: find(recording, 'a').attribs.href,
  },
  articles: articles.map(card => text(find(card, 'h3'))),
};

test('preserves the ordered mentor sections, full hero and recording plus two article cards', () => {
  verifyMentorComposition(snapshot);
  assert.equal(page.withTag('iframe').length, 0);
  assert.equal(articles.filter(card => text(find(card, 'p')) === 'Article').length, 2);
});

test('renders authorised local responsive visuals and actionable no-JS recording previews', () => {
  verifyRequiredMedia(mediaSlots);
  if (!media.hero) assert.equal(findAll(hero, 'figure').length, 0, 'No empty hero portrait slot');
  const episodePreview = find(story, 'img').attribs;
  const previewPaths = new Set(episodePreview.srcset.split(', ').map(candidate => candidate.split(' ')[0]));
  assert.deepEqual([...previewPaths], [400, 640, 960, 1280].map(width =>
    `/generated/site-images/speaker/can-ai-take-this-site-${width}.webp`));
  const { src, srcset, width, height, loading, decoding } = find(booking, 'img').attribs;
  assert.equal(src, media.booking.src);
  assert.equal(srcset, `${media.booking.src} 1x, ${media.booking.highDensitySrc} 2x`);
  assert.deepEqual([width, height, loading, decoding], ['432', '432', 'lazy', 'async']);
  assert.equal(text(find(recording, 'p')), 'Recording · 58 min');
  assert.deepEqual(findAll(recording, 'ul')[0].children.filter(node => node.type === 'tag').map(text), [
    'Career growth', 'Technical leadership', 'Communication', 'Interviews',
  ]);
  assert.equal(text(findAll(story, 'a').find(link => link.attribs.href.startsWith('https://www.linkedin.com/'))), "Vishakha's original post");
  assert.match(text(story), /helping people recognise their potential/);
  for (const [section, href] of [[story, '/speaker/can-ai-take-this#recording'], [recording, snapshot.recording.href]]) {
    const links = findAll(section, 'a');
    assert.equal(links.filter(link => link.attribs.href === href).length, 2);
    const preview = links.find(link => find(link, 'img'));
    assert.match(preview?.attribs['aria-label'], /^Open recording/);
  }
  assert.equal(findAll(recording, 'a').find(link => link.attribs.href.startsWith('https://neciudan.dev/'))?.attribs.href,
    'https://neciudan.dev/takeaways/mentorship-at-scale-with-eduardo-aparicio-cardenes');
  const descriptions = articles.map(card => findAll(card, 'p')[1]);
  assert(descriptions.every(Boolean), 'Each article should render supporting copy');
  assert.deepEqual(descriptions.map(text), [
    'Regular mentoring time, meaningful learning goals, reusable knowledge and patience can help new joiners become more independent. I share an investment-inspired framework for making that time count for both mentor and mentee.',
    'Drawing on my own experience after recording a podcast, I explore how engineers can acknowledge frustration, reflect on setbacks and turn those lessons into practical goals and consistent action.',
  ]);
  assert(articles.every(card => text(find(card, 'a')) === 'Read article'));
});

test('renders original avatars on the corresponding records and uses initials for provider defaults', () => {
  const archive = findAll(id('testimonials'), 'li').filter(card => card.attribs.id?.startsWith('testimonial-'));
  const displayedIds = archive.filter(card => find(card, 'img')?.attribs.src.startsWith('/'))
    .map(card => card.attribs.id.slice('testimonial-'.length));
  verifyPortraitCoverage(Object.keys(approvedPortraits), displayedIds);
  const [first, next] = archive.map(card => card.attribs.id.slice('testimonial-'.length));
  assert.throws(() => verifyPortraitCoverage([first], []), /coverage must match approvals/);
  assert.throws(() => verifyPortraitCoverage([first], [next]), /coverage must match approvals/);

  const cards = new Map(archive.map(card => [card.attribs.id, card]));
  for (const platform of ['adplist', 'mentoring-club']) {
    const reviews = JSON.parse(readFileSync(new URL(`../app/mentor-profile/${platform}-reviews.json`, import.meta.url)));
    for (const review of reviews) {
      const { id } = legacyRecords.find(record => record.platform === platform && record.sha256 === legacyReviewDigest(review));
      if (approvedPortraits[id]) continue;
      const image = find(cards.get('testimonial-' + id), 'img');
      if (review.image.endsWith('/defaultMentor.jpg')) assert.ok(!image, id);
      else {
        assert.equal(image?.attribs.src, review.image, id);
        assert.equal(image.attribs.loading, 'lazy');
        assert.equal(image.attribs.referrerpolicy, 'no-referrer');
      }
    }
  }
});

test('preserved text cannot compensate for stripped required media', () => {
  const textOnly = mediaSlots.map(([name]) => [name, []]);
  verifyMentorComposition(snapshot);
  assert.throws(() => verifyRequiredMedia(textOnly), /One visual in (?:top|featured-story)/);
  const posterless = mediaSlots.map(([name, images]) => [name, name === 'Mentorship at Scale' ? [] : images]);
  assert.throws(() => verifyRequiredMedia(posterless), /One visual in Mentorship at Scale/);
});

test('scopes historical metrics and separates certificate and current booking evidence', () => {
  const impact = id('mentoring-impact');
  const recognition = id('recognition-title').parent.parent;
  assert.deepEqual(findAll(impact, 'dd').map(text), ['35', '5.0 / 5.0', 'Oct 2023']);
  assert.equal(findAll(impact, 'svg').length, 3);
  assert.match(text(impact), /The Mentoring Club · 20 July 2025/);
  assert.ok(!find(impact, 'a'));
  assert.match(text(recognition), /Certified Mentor · Outstanding Mentor/);
  assert.match(text(recognition), /confirmation letter dated 20 April 2025/);
  assert.match(text(recognition), /PDF · 20 July 2025/);
  assert.equal(text(find(recognition, 'a')), 'View Mentoring Excellence Letter');
  assert.ok(find(recognition, 'a').attribs.href.endsWith('mentoring-excellence-letter.pdf'));
  assert.equal(recognition.name, 'aside');
  assert.equal(recognition.attribs['aria-labelledby'], 'recognition-title');
  assert.equal(DomUtils.prevElementSibling(recognition), id('testimonials'));
  assert.equal(DomUtils.nextElementSibling(recognition), booking);
  assert.match(text(booking), /Find a time that works for you on ADPList/);
  const links = findAll(booking, 'a').map(link => [text(link), link.attribs.href]);
  verifyBookingAction(links);
  assert.throws(() => verifyBookingAction([['Get in touch', links[0][1]], ...links.slice(1)]), /Booking intent and destination/);
});

test('gives all four help areas visible icons and preserves the numbered approach with captions', () => {
  assert.deepEqual(help.map(card => [text(find(card, 'h3')), text(find(card, 'p'))]), [
    ['Technical excellence', 'Build deeper engineering expertise, evaluate trade-offs and make better architectural decisions.'],
    ['Career progression', 'Identify your strengths, find direction and develop a meaningful growth plan.'],
    ['Interview preparation', 'Practise interviews, communicate your experience and receive actionable feedback.'],
    ['Engineering leadership', 'Develop your influence, support others and navigate increasingly complex responsibilities.'],
  ]);
  assert(help.every(card => find(card, 'svg')?.attribs['aria-hidden'] === 'true' && find(card, 'path')?.attribs.d));
  assert.deepEqual(approach.map(step => [text(find(step, 'span')), text(find(step, 'h3')), ...findAll(step, 'p').map(text)]), [
    ['01', 'Listen', 'Your situation', 'Understand what brought you here and what matters to you.'],
    ['02', 'Understand', 'Your challenges', 'Explore your challenges, goals and the context behind them.'],
    ['03', 'Challenge', 'Your perspective', 'Question assumptions, consider alternatives and develop your own perspective.'],
    ['04', 'Grow', 'Your next steps', 'Leave with practical next steps you can apply and build on.'],
  ]);
});

test('rejects shortened copy, simplified resources and missing sections', () => {
  assert.throws(() => verifyMentorComposition({ ...snapshot, heroCopy: snapshot.heroCopy.slice(0, 1) }), /Full approved hero copy/);
  assert.throws(() => verifyMentorComposition({ ...snapshot, articles: [] }), /Two article cards/);
  assert.throws(() => verifyMentorComposition({ ...snapshot, sections: snapshot.sections.slice(1) }), /Eight-section hierarchy/);
});
