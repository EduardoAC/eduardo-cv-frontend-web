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

const snapshot = {
  sections: page.withTag('main')[0].children.filter(node => node.attribs?.id).map(node => node.attribs.id),
  heroCopy: findAll(hero, 'p').map(text).filter(copy => copy.length > 75),
  heroActions: findAll(hero, 'a').map(link => link.attribs.href),
  featuredTitle: text(find(id('featured-story'), 'h2')),
  resourceHeading: text(find(resource, 'h2')),
  recording: {
    title: text(find(recording, 'h3')),
    description: text(find(recording, 'p')),
    href: find(recording, 'a').attribs.href,
  },
  articles: articles.map(card => text(find(card, 'h3'))),
};

test('preserves the ordered mentor sections, full hero and recording plus two article cards', () => {
  verifyMentorComposition(snapshot);
  assert.equal(page.withTag('iframe').length, 0);
  assert.equal(articles.filter(card => text(find(card, 'p')) === 'Article').length, 2);
});

test('keeps optional hero and recording imagery local and excludes archival graduation photography', () => {
  for (const image of [...findAll(hero, 'img'), ...findAll(recording, 'img')]) {
    assert.match(image.attribs.src, /^\/(?:images|generated\/site-images)\//);
    assert.doesNotMatch(image.attribs.src, /graduation/i);
    assert.ok(image.attribs.alt?.trim());
    assert.ok(Number(image.attribs.width) > 0 && Number(image.attribs.height) > 0);
  }
});

test('rejects shortened copy, simplified resources and missing sections', () => {
  assert.throws(() => verifyMentorComposition({ ...snapshot, heroCopy: snapshot.heroCopy.slice(0, 1) }), /Full approved hero copy/);
  assert.throws(() => verifyMentorComposition({ ...snapshot, articles: [] }), /Two article cards/);
  assert.throws(() => verifyMentorComposition({ ...snapshot, sections: snapshot.sections.slice(1) }), /Eight-section hierarchy/);
});
