import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DomUtils } from 'htmlparser2';
import exportedHtml from '../scripts/lib/exported-html.js';
import { verifyMentorComposition } from './lib/mentor-presentation.mjs';
import { reconcileLegacyTestimonials } from '../lib/mentoring/testimonials.ts';

const defaultExport = new URL('../dist/mentoring.html', import.meta.url);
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
const { approvedPortraits, legacyRecords } = JSON.parse(readFileSync(new URL('../app/mentoring/testimonial-catalogue.json', import.meta.url)));

function verifyBookingAction(links) {
  assert.deepEqual(links[0], ['Check availability on ADPList', 'https://adplist.org/mentors/eduardo-dev'], 'Booking intent and destination');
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
  heroCopy: findAll(hero, 'p').slice(1, 3).map(text),
  heroActions: findAll(hero, 'a').map(link => link.attribs.href).filter(href => href.startsWith('#')),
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
  const quote = find(story, 'blockquote');
  const preview = page.meta('robots').includes('noindex, nofollow');
  assert.equal(Boolean(quote), preview, 'The pending featured quote is preview-only');
  if (quote) {
    assert.equal(text(quote), "“In our first session together, he pointed out strengths in my work I hadn't seen myself”");
    const attribution = find(quote.parent, 'figcaption');
    assert.deepEqual(findAll(attribution, 'p').map(text), [
      'Vishakha Motwani', 'Software Engineer · Host of The Unfiltered Engineer',
    ]);
    assert.ok('data-testimonial-preview' in quote.parent.attribs);
  }
  assert.ok(findAll(story, 'p').some(node => text(node) ===
    'What started as a mentoring relationship led to an invitation to become the first guest on The Unfiltered Engineer. For me, it captures what mentoring is all about: helping people recognise their potential, build confidence and find their own direction.'));
  const [watch, source] = findAll(story, 'a').slice(1);
  assert.equal(text(watch), 'Watch our conversation');
  assert.equal(text(source), "Read Vishakha's original story");
  assert.match(source.attribs.href, /^https:\/\/www\.linkedin\.com\/posts\//);
  if (quote) assert.equal(quote.attribs.cite, source.attribs.href);
  for (const [section, href] of [[story, '/speaker/software-engineering-responsibility-and-accountability-in-the-age-of-ai#recording'], [recording, snapshot.recording.href]]) {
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

test('publishes every testimonial with its original photo, an approved portrait or initials', () => {
  const section = id('testimonials');
  const anchors = legacyRecords.map(record => 'testimonial-' + record.id);
  assert(anchors.every(anchor => page.idCounts.get(anchor) === 1));
  const archive = findAll(section, 'li').filter(card => card.attribs.id?.startsWith('testimonial-'));
  assert.equal(archive.length, anchors.length, 'All archived testimonials are public');
  assert.ok(!page.elements.some(node => 'data-testimonial-preview' in node.attribs));
  assert.match(text(find(section, 'p')), /^37 reviews from engineers I’ve mentored on ADPList and Mentoring Club/);

  const displayedIds = archive.filter(card => find(card, 'img')?.attribs.src.startsWith('/'))
    .map(card => card.attribs.id.slice('testimonial-'.length));
  verifyPortraitCoverage(Object.keys(approvedPortraits), displayedIds);
  // Each photo is the record's own original platform photo; provider defaults show initials instead.
  const originals = new Map(reconcileLegacyTestimonials(Object.fromEntries(['adplist', 'mentoring-club'].map(platform =>
    [platform, JSON.parse(readFileSync(new URL(`../app/mentoring/${platform}-reviews.json`, import.meta.url)))])),
  legacyRecords, approvedPortraits).map(record => ['testimonial-' + record.id, record.author.legacyAvatar]));
  for (const card of archive) {
    const img = find(card, 'img');
    if (!img || img.attribs.src.startsWith('/')) continue;
    assert.equal(img.attribs.src, originals.get(card.attribs.id), 'Original photo for ' + card.attribs.id);
    assert.equal(img.attribs.referrerpolicy, 'no-referrer');
    assert.equal(img.attribs.loading, 'lazy');
  }
  assert(!archive.some(card => findAll(card, 'img').some(img => /defaultMentor|placeholder/.test(img.attribs.src))));
  assert.equal(archive.filter(card => find(card, 'img')).length, 33, '20 local ADPList and 13 Mentoring Club photos');
  assert(!archive.flatMap(card => findAll(card, 'img')).some(img => img.attribs.src.includes('adplist-bucket')),
    'ADPList photos are served from local copies');
  const credit = findAll(section, 'p').at(-1);
  assert.match(text(credit), /^Reviews and photos were first published on ADPList\.org and The Mentoring Club/);
  assert.deepEqual(findAll(credit, 'a').map(link => link.attribs.href), ['https://adplist.org', '/contact']);
  const [first] = legacyRecords;
  assert.throws(() => verifyPortraitCoverage([first.id], []), /coverage must match approvals/);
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
  const recognition = id('recognition-title').parent;
  const credential = '/assets/mentoring-credentials/adplist-top10-mar-2026-front-end.webp';
  assert.deepEqual(findAll(impact, 'dd').map(text), ['86*', '5.0 / 5.0', 'Oct 2023', 'Top 10', 'View credential']);
  assert.deepEqual(findAll(impact, 'dt').map(text), ['Sessions conducted', 'Average feedback', 'Mentor since', 'Front-end mentors']);
  assert.equal(findAll(impact, 'svg').length, 4);
  assert.match(text(impact), /\* Last updated on 28 December 2026\. I update this number as new mentoring cycles complete\./);
  assert.deepEqual(findAll(impact, 'a').map(link => link.attribs.href), [credential]);
  assert.equal(text(id('recognition-title')), 'Mentoring achievements');
  const achievements = findAll(find(recognition, 'ul'), 'li');
  assert.deepEqual(achievements.map(item => text(find(item, 'p'))),
    ['Top 10 Front-end mentor', 'Top 50 Front-end mentor, twice', 'Outstanding Mentor', 'Certified Mentor']);
  // Every achievement shows its badge and links straight to the credential that proves it.
  assert.deepEqual(achievements.map(item => findAll(item, 'img').map(img => [img.attribs.src.split('/').pop(), img.attribs.alt])), [
    [['adplist-top-10.svg', '']],
    [['adplist-top-50.svg', ''], ['adplist-top-50.svg', '']],
    [['mentoring-club-outstanding-mentor.webp', '']],
    [['mentoring-club-certified-mentor.webp', '']],
  ]);
  const proof = achievements.map(item => findAll(item, 'a').map(link => [text(link), link.attribs.href]));
  assert.deepEqual(proof[0], [['Jan to Mar 2026', credential]]);
  assert.deepEqual(proof[1].map(([label]) => label), ['Apr to Jun 2026', 'Oct to Dec 2025']);
  for (const [label, href] of [...proof[2], ...proof[3]]) {
    assert.equal(label, 'Excellence letter (PDF)');
    assert.ok(href.endsWith('mentoring-excellence-letter.pdf'));
  }
  assert.match(findAll(achievements[0], 'a')[0].attribs['aria-label'], /Top 10 Front-end mentor credential, January to March 2026/);
  assert.doesNotMatch(text(recognition), /ADPList|Mentoring Club|sessions|5\.0|2023/);
  const credentials = findAll(find(recognition, 'details'), 'a').map(link => [text(link), link.attribs.href]);
  assert.equal(credentials.length, 6);
  assert.deepEqual(credentials[1], ['Top 10 Front-end mentor, January to March 2026', credential]);
  assert.ok(credentials.slice(0, 5).every(([, href]) => href.startsWith('/assets/mentoring-credentials/adplist-top')));
  assert.equal(credentials[5][0], 'Certified Mentor and Outstanding Mentor, Mentoring Excellence Letter (PDF)');
  assert.ok(credentials[5][1].endsWith('mentoring-excellence-letter.pdf'));
  assert.equal(recognition.name, 'aside');
  assert.equal(recognition.attribs['aria-labelledby'], 'recognition-title');
  assert.equal(DomUtils.prevElementSibling(recognition), id('testimonials'));
  assert.equal(DomUtils.nextElementSibling(recognition), booking);
  assert.match(text(booking), /Explore my 45-minute mentoring session on ADPList and check availability there/);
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
