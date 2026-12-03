import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DomUtils } from 'htmlparser2';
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
const mediaSlots = [hero, story, recording, ...articles, id('booking')]
  .map(slot => [slot.attribs?.id ?? text(find(slot, 'h3')), findAll(slot, 'img')]);

function verifyRequiredMedia(slots) {
  for (const [name, images] of slots) {
    assert.equal(images.length, 1, `One visual in ${name}`);
    const [image] = images;
    assert.match(image.attribs.src, /^\/(?:images|generated\/site-images)\//);
    assert.doesNotMatch(image.attribs.src, /graduation/i);
    assert.equal(image.attribs.alt, '', 'Decorative artwork is omitted from the accessible reading order');
    assert.ok(Number(image.attribs.width) > 0 && Number(image.attribs.height) > 0);
    assert.ok(image.attribs.srcset?.includes('w,'));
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

test('renders six local responsive visuals and actionable no-JS recording previews', () => {
  verifyRequiredMedia(mediaSlots);
  for (const [section, href] of [[story, '/speaker/can-ai-take-this#recording'], [recording, snapshot.recording.href]]) {
    const links = findAll(section, 'a');
    assert.equal(links.length, 2);
    assert.ok(links.every(link => link.attribs.href === href));
    const preview = links.find(link => find(link, 'img'));
    assert.match(preview?.attribs['aria-label'], /^Open recording/);
  }
  assert.ok(articles.every(card => text(findAll(card, 'p')[1]).length > 40));
});

test('preserved text cannot compensate for stripped required media', () => {
  const textOnly = mediaSlots.map(([name]) => [name, []]);
  verifyMentorComposition(snapshot);
  assert.throws(() => verifyRequiredMedia(textOnly), /One visual in top/);
  const posterless = mediaSlots.map(([name, images]) => [name, name === 'Mentorship at Scale' ? [] : images]);
  assert.throws(() => verifyRequiredMedia(posterless), /One visual in Mentorship at Scale/);
});

test('scopes historical metrics and separates certificate and current booking evidence', () => {
  const impact = id('mentoring-impact');
  const recognition = find(id('approach'), 'aside');
  assert.deepEqual(findAll(impact, 'dd').map(text), ['35', '5.0 / 5.0', 'Oct 2023']);
  assert.match(text(impact), /The Mentoring Club · 20 July 2025/);
  assert.ok(!find(impact, 'a'));
  assert.match(text(recognition), /Certified Mentor · Outstanding Mentor/);
  assert.ok(find(recognition, 'a').attribs.href.endsWith('mentoring-excellence-letter.pdf'));
  const booking = id('booking');
  assert.match(text(booking), /Visit my ADPList mentoring profile to check for availability/);
  assert.deepEqual(findAll(booking, 'a').map(link => link.attribs.href), [
    'https://adplist.org/mentors/eduardo-dev', '/contact', '#top',
  ]);
});

test('rejects shortened copy, simplified resources and missing sections', () => {
  assert.throws(() => verifyMentorComposition({ ...snapshot, heroCopy: snapshot.heroCopy.slice(0, 1) }), /Full approved hero copy/);
  assert.throws(() => verifyMentorComposition({ ...snapshot, articles: [] }), /Two article cards/);
  assert.throws(() => verifyMentorComposition({ ...snapshot, sections: snapshot.sections.slice(1) }), /Eight-section hierarchy/);
});
