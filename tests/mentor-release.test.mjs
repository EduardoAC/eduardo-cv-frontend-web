import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, expect } from '@playwright/test';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import exportedHtml from '../scripts/lib/exported-html.js';

const root = process.env.MENTOR_EXPORT_DIR ?? fileURLToPath(new URL('../dist/', import.meta.url));
const host = 'https://eduardoac.dev';
const destination = '/mentoring';
const legacy = ['/mentor-profile', '/mentor-profile/', '/mentor-profile.html'];
const base = process.env.MENTOR_PAGES_URL;
const site = exportedHtml.resolveExport(root, host);
const page = readFileSync(join(root, 'mentoring.html'), 'utf8');
const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8');
// Include the entry points that served stale links in the production migration.
const referringRoutes = [
  { route: '/', within: 'main' },
  { route: '/about', within: 'main' },
  { route: '/my-experience' },
  { route: '/speaker' },
  { route: '/speaker/software-engineering-responsibility-and-accountability-in-the-age-of-ai', within: 'main', href: destination + '#approach' },
  { route: '/speaker/software-engineering-mentorship-career-progression-and-burnout', within: 'main' },
  { route: '/blog/strategic-mentorship-maximising-impact-with-new-joiners', within: 'article' },
  { route: '/blog/channeling-failure-into-success-mentoring-lessons-for-engineers', within: 'article' },
];
const digest = body => createHash('sha256').update(body).digest('hex');
const catalogue = JSON.parse(readFileSync(new URL('../app/mentoring/testimonial-catalogue.json', import.meta.url)));
const sensitive = ['adplist', 'mentoring-club'].flatMap(platform =>
  JSON.parse(readFileSync(new URL(`../app/mentoring/${platform}-reviews.json`, import.meta.url)))
    .flatMap(({ image, text }) => [image, text].filter(value => typeof value === 'string' && value.length > 30)),
);

function validatePage(body) {
  const document = exportedHtml.readHtml(body);
  assert.deepEqual(document.canonical, [host + destination], 'Current canonical');
  assert.equal(document.idCounts.get('mentor-title'), 1, 'Mentoring heading, not a generic fallback');
  assert.equal(document.idCounts.get('booking'), 1, 'Booking destination exists');
  assert(!document.meta('robots').some(value => /noindex|none/i.test(value)), 'Public page is indexable');
  assert(document.links.includes('https://adplist.org/mentors/eduardo-dev'), 'Public feedback and booking source');
  for (const record of catalogue.legacyRecords) assert.equal(document.idCounts.get('testimonial-' + record.id), 1);
}

function validateSitemap(body) {
  const location = '<loc>' + host + destination + '</loc>';
  assert.equal(body.split(location).length - 1, 1, 'New sitemap entry');
  assert(!body.includes('<loc>' + host + legacy[0] + '</loc>'), 'Old URL must not be in the sitemap');
  const entry = body.match(/<url>[\s\S]*?<\/url>/g)?.find(url => url.includes(location));
  assert(entry, 'Canonical mentoring sitemap entry');
  assert.doesNotMatch(entry, /<lastmod\b/, 'Mentoring sitemap entry must omit untracked lastmod');
}

function validateArtifact(actual, expected, label) {
  assert.equal(actual.status, 200, label + ' status');
  assert.equal(digest(actual.body), digest(expected), label + ' matches the frozen export');
}

function readReferringArtifact(route) {
  const filename = site.file(route);
  assert(filename, route + ' exists in the frozen export');
  return readFileSync(filename, 'utf8');
}

function validateReferringPage(body, { route, within, href = destination }) {
  const links = exportedHtml.readHtml(body).withTag('a').flatMap(anchor => {
    const raw = anchor.attribs.href;
    if (!raw || !URL.canParse(raw, host + route)) return [];
    const url = new URL(raw, host + route);
    return url.origin === host ? [{ url, anchor }] : [];
  });
  assert(!links.some(({ url }) => legacy.includes(url.pathname)), route + ' links to a retired mentoring URL');
  assert(links.some(({ url, anchor }) => {
    if (url.pathname + url.search + url.hash !== href) return false;
    if (!within) return true;
    let parent = anchor.parent;
    while (parent && parent.name !== within && parent.name !== 'footer') parent = parent.parent;
    return parent?.name === within;
  }), route + ' is missing its ' + (within ? 'contextual ' : '') + 'mentoring link');
}

function validateRedirect(status, location, source) {
  assert([301, 308].includes(status), source + ' permanent redirect');
  assert(location, source + ' Location');
  const target = new URL(location, base ?? host);
  assert.equal(target.origin, base ? new URL(base).origin : host);
  assert.equal(target.pathname, destination);
  assert.equal(target.hash, '', 'Location leaves the original browser fragment intact');
}

function assertPublic(body) {
  assert(!body.includes('data-testimonial-preview'), 'Export contains the private archive preview');
  assert(!sensitive.some(value => body.includes(value) || body.includes(JSON.stringify(value).slice(1, -1))),
    'Export contains an original testimonial or reviewer photo URL');
}

test('public mentoring export and redirect rules are ready for Pages', () => {
  validatePage(page);
  validateSitemap(sitemap);
  for (const referrer of referringRoutes) {
    validateReferringPage(readReferringArtifact(referrer.route), referrer);
  }
  const redirects = readFileSync(join(root, '_redirects'), 'utf8').split('\n');
  for (const source of legacy) assert.equal(redirects.filter(rule => rule.split(/\s+/)[0] === source).length, 1);
  for (const source of legacy) assert(redirects.includes(source + ' ' + destination + ' 301'));
  assert(!existsSync(join(root, 'mentor-profile.html')));
  assert.match(readFileSync(join(root, '_headers'), 'utf8'), /\n\/mentoring\n\s+Cache-Control: public, max-age=0, must-revalidate/);
  for (const file of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!file.isFile() || !/\.(html|js|json|txt|rsc)$/.test(file.name)) continue;
    assertPublic(readFileSync(join(file.parentPath, file.name), 'utf8'));
  }
});

test('release checks reject known stale, invalid and private responses', () => {
  assert.throws(() => validatePage(page.replace(host + destination, host + legacy[0])));
  assert.throws(() => validateSitemap(sitemap.replace(host + destination, host + legacy[0])));
  const canonical = '<loc>' + host + destination + '</loc>';
  assert.throws(() => validateSitemap(sitemap.replace(canonical, canonical + '<lastmod>2026-12-04</lastmod>')),
    /must omit untracked lastmod/);
  assert.throws(() => validateRedirect(200, null, legacy[0]));
  assert.throws(() => validateArtifact({ status: 404, body: '' }, page, destination));
  assert.throws(() => validateArtifact({ status: 200, body: '<main>Generic fallback</main>' }, page, destination));
  assert.throws(() => validateArtifact({ status: 200, body: page + 'stale revision' }, page, destination));
  const about = referringRoutes.find(({ route }) => route === '/about');
  assert.throws(() => validateReferringPage(
    '<main><a href="/mentor-profile">My mentoring journey</a></main><footer><a href="/mentoring">Mentoring</a></footer>',
    about,
  ), /retired mentoring URL/);
  assert.throws(() => validateReferringPage(
    '<main><h1>About</h1></main><footer><a href="/mentoring">Mentoring</a></footer>',
    about,
  ), /missing its contextual mentoring link/);
  assert.throws(() => assertPublic('<div data-testimonial-preview>'));
  assert(sensitive.length > 0);
  assert.throws(() => assertPublic(sensitive[0]));
});

test('Pages serves ordinary warm requests and redirects with the matching export', {
  skip: !base && 'Set MENTOR_PAGES_URL to the local Wrangler Pages server.',
}, async () => {
  const expectedReferrers = new Map(referringRoutes.map(({ route }) => [route, readReferringArtifact(route)]));
  for (let round = 0; round < 2; round++) {
    for (const route of [...legacy, legacy[0] + '?source=profile']) {
      const response = await fetch(new URL(route, base), { redirect: 'manual' });
      validateRedirect(response.status, response.headers.get('location'), route);
      assert.equal(new URL(response.headers.get('location'), base).search, new URL(route, base).search);
      await response.body?.cancel();
      const target = await fetch(new URL(route, base));
      validateArtifact({ status: target.status, body: await target.text() }, page, route);
    }
    for (const [route, expected] of [[destination, page], [destination + '?source=profile', page], ['/sitemap.xml', sitemap]]) {
      const response = await fetch(new URL(route, base));
      validateArtifact({ status: response.status, body: await response.text() }, expected, route);
    }
    for (const referrer of referringRoutes) {
      const response = await fetch(new URL(referrer.route, base), { redirect: 'manual' });
      assert.equal(response.status, 200, referrer.route + ' status');
      const body = await response.text();
      validateReferringPage(body, referrer);
      validateArtifact({ status: response.status, body }, expectedReferrers.get(referrer.route), referrer.route);
    }
    const missing = await fetch(new URL('/mentoring/no-such-page', base));
    assert.equal(missing.status, 404, 'Missing routes do not serve generic 200s');
    await missing.body?.cancel();
  }
});


test('browser preserves a legacy review deep link and refreshes the public page', {
  skip: !base && 'Set MENTOR_PAGES_URL to the local Wrangler Pages server.',
}, async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ javaScriptEnabled: false, serviceWorkers: 'block' });
    const tab = await context.newPage();
    const anchor = 'testimonial-mentoring-club-16';
    const response = await tab.goto(new URL(legacy[0] + '#' + anchor, base).href);
    assert.equal(response.status(), 200);
    assert.equal(new URL(tab.url()).pathname, destination);
    assert.equal(new URL(tab.url()).hash, '#' + anchor);
    await expect(tab.locator(':target')).toHaveAttribute('id', anchor);
    const reviewLink = tab.getByRole('link', { name: 'Read mentee reviews on ADPList' });
    await expect(reviewLink).toBeVisible();
    const feedback = tab.locator('#testimonials');
    const boxes = await Promise.all([
      feedback.getByRole('heading').boundingBox(), feedback.locator('p').boundingBox(), reviewLink.boundingBox(),
    ]);
    const [heading, copy, link] = boxes;
    assert(copy.y - (heading.y + heading.height) < 48, 'Fragment targets do not insert visual rows');
    assert(link.width < (await feedback.boundingBox()).width, 'Feedback link keeps its natural width');
    assert.equal((await tab.reload()).status(), 200);
    await expect(tab.locator(':target')).toHaveAttribute('id', anchor);
  } finally {
    await browser.close();
  }
});
