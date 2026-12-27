import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { coverMatches, fixFrontMatter, matchArticles, planChange, readPosts } from '../scripts/devto/core.mjs';

const SITE = 'https://eduardoac.dev';
const post = (slug, title, cover = `${SITE}/images/blog/${slug}.png`) => ({
  slug,
  title,
  canonicalUrl: `${SITE}/blog/${slug}`,
  cover,
});
const article = (id, fields) => ({ id, title: '', canonical_url: null, published: false, cover_image: null, body_markdown: '', ...fields });
const proxied = (url) => `https://media2.dev.to/dynamic/image/width=1000,height=420,fit=cover,gravity=auto/${encodeURIComponent(url)}`;

test('reads every post with its canonical URL and absolute cover', () => {
  const directory = mkdtempSync(join(tmpdir(), 'devto-posts-'));
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'alpha.md'), '---\ntitle: "Alpha: A"\nimage: /images/blog/alpha.png\n---\nBody\n');
  writeFileSync(join(directory, 'beta.md'), '---\ntitle: Beta\n---\nBody\n');
  writeFileSync(join(directory, '.draft.md'), '---\ntitle: Hidden\n---\n');
  writeFileSync(join(directory, 'notes.txt'), 'ignored');

  assert.deepEqual(readPosts(directory, SITE), [
    { slug: 'alpha', title: 'Alpha: A', canonicalUrl: `${SITE}/blog/alpha`, cover: `${SITE}/images/blog/alpha.png` },
    { slug: 'beta', title: 'Beta', canonicalUrl: `${SITE}/blog/beta`, cover: null },
  ]);
});

test('matches on the canonical URL and never on a partial word', () => {
  const cv = post('how-to-show-impact-on-a-software-engineer-cv', 'Would You Hire Yourself Based on Your CV?');
  const mentoring = article(5369243, {
    title: 'Strategic Mentorship: Maximising Impact with New Joiners',
    canonical_url: `${SITE}/blog/strategic-mentorship-maximising-impact-with-new-joiners`,
  });
  const cvArticle = article(5369264, { title: cv.title, canonical_url: `${cv.canonicalUrl}/` });

  const { matches, ambiguous, missing } = matchArticles([cv], [mentoring, cvArticle]);
  assert.deepEqual(matches.map(({ article: found }) => found.id), [5369264]);
  assert.deepEqual(ambiguous, []);
  assert.deepEqual(missing, []);
});

test('falls back to the exact title only for an article without a canonical URL', () => {
  const target = post('alpha', 'Alpha Guide');
  const elsewhere = article(1, { title: 'alpha guide ', canonical_url: 'https://example.com/alpha' });
  const untitled = article(2, { title: '  Alpha Guide' });
  assert.deepEqual(matchArticles([target], [elsewhere, untitled]).matches.map(({ article: found }) => found.id), [2]);
  assert.deepEqual(matchArticles([target], [elsewhere]).missing, [target]);
});

test('lists a post with several matching articles instead of choosing one', () => {
  const target = post('alpha', 'Alpha');
  const result = matchArticles(
    [target],
    [article(1, { canonical_url: target.canonicalUrl }), article(2, { canonical_url: target.canonicalUrl })],
  );
  assert.deepEqual(result.matches, []);
  assert.deepEqual(result.ambiguous, [{ post: target, ids: [1, 2] }]);
});

test('quotes a title with a colon and publishes the draft front matter', () => {
  const body = [
    '---',
    'title: Frontend Infrastructure at Scale: Migrating AWS S3',
    'published: false',
    'tags: AWS,CloudFront',
    'canonical_url: https://eduardoac.dev/blog/frontend-infrastructure',
    '---',
    '',
    'Body: unchanged',
  ].join('\n');
  const { body: fixed, fixes, error } = fixFrontMatter(body, { publish: true, cover: `${SITE}/cover.png` });
  assert.equal(error, undefined);
  assert.deepEqual(fixes, ['quote title', 'published: true']);
  assert.equal(
    fixed,
    [
      '---',
      'title: "Frontend Infrastructure at Scale: Migrating AWS S3"',
      'published: true',
      'tags: AWS,CloudFront',
      'canonical_url: https://eduardoac.dev/blog/frontend-infrastructure',
      '---',
      '',
      'Body: unchanged',
    ].join('\n'),
  );
});

test('repairs a missing space, a wrapped URL and a stale cover_image line', () => {
  const body = [
    '---',
    'title:Alpha',
    'published: true',
    'canonical_url: https://eduardoac.dev/blog/',
    'alpha',
    'cover_image: https://example.com/old.png',
    '---',
    'Body',
  ].join('\n');
  const { body: fixed, fixes } = fixFrontMatter(body, { publish: true, cover: `${SITE}/new.png` });
  assert.deepEqual(fixes, ['join the wrapped canonical_url', 'add a space after title:', 'cover_image: feed cover']);
  assert.equal(
    fixed,
    ['---', 'title: Alpha', 'published: true', 'canonical_url: https://eduardoac.dev/blog/alpha', `cover_image: ${SITE}/new.png`, '---', 'Body'].join('\n'),
  );
});

test('leaves valid front matter and bodies without front matter alone', () => {
  const valid = '---\ntitle: "Quoted: fine"\npublished: true\n---\nBody';
  assert.deepEqual(fixFrontMatter(valid, { publish: true, cover: `${SITE}/c.png` }), { body: valid, fixes: [] });
  assert.deepEqual(fixFrontMatter('Plain body', { publish: true }), { body: 'Plain body', fixes: [] });
});

test('refuses front matter it cannot repair safely', () => {
  assert.match(fixFrontMatter('---\ntitle: Alpha\nBody', { publish: true }).error, /no closing ---/);
  assert.match(fixFrontMatter('---\ntitle: Alpha\n  bad: [indent\n---\nBody', { publish: true }).error, /does not parse/);
});

test('recognises a cover served through the DEV image proxy', () => {
  const cover = `${SITE}/images/blog/alpha/hero.webp`;
  assert.equal(coverMatches(proxied(cover), cover), true);
  assert.equal(coverMatches(cover, cover), true);
  assert.equal(coverMatches(proxied(`${SITE}/images/blog/other/hero.webp`), cover), false);
  assert.equal(coverMatches(null, cover), false);
});

test('plans only the changes an article needs', () => {
  const target = post('alpha', 'Alpha');
  const inStep = article(1, {
    published: true,
    cover_image: proxied(target.cover),
    body_markdown: '---\ntitle: Alpha\npublished: true\n---\nBody',
  });
  assert.equal(planChange(target, inStep), null);

  const draft = article(2, { cover_image: proxied(`${SITE}/wrong.png`), body_markdown: '---\ntitle: Alpha\npublished: false\n---\nBody' });
  assert.deepEqual(planChange(target, draft), {
    update: { main_image: target.cover, published: true, body_markdown: '---\ntitle: Alpha\npublished: true\n---\nBody' },
    changes: ['cover', 'publish', 'published: true'],
  });

  assert.deepEqual(planChange({ ...target, cover: null }, draft), { skip: 'the post has no cover image' });
});
