import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium, expect } from '@playwright/test';
import { DomUtils } from 'htmlparser2';
import exportedHtml from '../../scripts/lib/exported-html.js';

const publicOrigin = 'https://eduardoac.dev';
const preview = process.env.MENTOR_PREVIEW_URL;
const origin = preview ?? 'http://mentor-preview.local';
const dist = process.env.MENTOR_EXPORT_DIR ?? fileURLToPath(new URL('../../dist', import.meta.url));
const site = exportedHtml.resolveExport(dist, origin);
const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.xml': 'application/xml', '.txt': 'text/plain',
};
const route = '/mentoring';
const articleRoutes = [
  '/blog/strategic-mentorship-maximising-impact-with-new-joiners',
  '/blog/channeling-failure-into-success-mentoring-lessons-for-engineers',
];
const recordings = ['/speaker/software-engineering-mentorship-career-progression-and-burnout', '/speaker/software-engineering-responsibility-and-accountability-in-the-age-of-ai'];
const mentoringProfile = 'https://adplist.org/mentors/eduardo-dev';
const otherHosts = new Set(['o4509820055126016.ingest.de.sentry.io']);
// ADPList photos are local copies; only the lost Mentoring Club originals are still referenced remotely.
const reviewerPhotoHosts = new Set(['mentoring-club-mentors.s3.eu-central-1.amazonaws.com']);
const allowedHost = host => otherHosts.has(host) || reviewerPhotoHosts.has(host);
async function browserPreview(t, options = {}) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ serviceWorkers: 'block', ...options });
  const requests = { analytics: 0, external: new Set() };

  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) {
      if (preview) return route.continue();
      const file = site.file(url.pathname);
      return file ? route.fulfill({ path: file, contentType: contentTypes[extname(file)] })
        : route.fulfill({ status: 404 });
    }
    if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
      requests.analytics++;
      return route.fulfill({
        contentType: 'application/javascript',
        body: 'window.mentorTestEvents = []; window.gtag = (...args) => window.mentorTestEvents.push(args);',
      });
    }
    requests.external.add(url.hostname);
    return route.abort();
  });

  return { page: await context.newPage(), requests };
}

test('archive retains deep links and falls back to initials when a photo is unavailable, with or without JavaScript', async t => {
  for (const [colorScheme, javaScriptEnabled] of [['light', true], ['dark', false]]) {
    const { page, requests } = await browserPreview(t, { colorScheme, javaScriptEnabled, viewport: { width: 768, height: 900 } });
    await served(page, route + '#testimonial-mentoring-club-16');
    const review = page.locator('#testimonial-mentoring-club-16');
    await expect(review).toBeVisible();
    await expect(review.locator('header')).toContainText('MA');
    // With JavaScript the failed photo is removed; without it the initials stay visible behind it.
    if (javaScriptEnabled) await expect(review.locator('img')).toHaveCount(0);
    assert.equal(await page.locator('#testimonials li[id^="testimonial-"]').count(), 37);
    assert([...requests.external].every(allowedHost));
  }
});

async function served(page, path) {
  const response = await page.goto(origin + path);
  assert.equal(response?.status(), 200, path);
  const body = await response.text();
  return { body, parsed: exportedHtml.readHtml(body) };
}

test('robots policy has a single source in development and export', () => {
  assert(existsSync(new URL('../../app/robots.ts', import.meta.url)));
  assert(!existsSync(new URL('../../public/robots.txt', import.meta.url)), 'A public copy conflicts with the generated robots route in development');
});

test('the visual preview loads the primary Inter font', async t => {
  const { page } = await browserPreview(t, { javaScriptEnabled: false });
  await served(page, route);
  const primaryFontLoaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts).some(font =>
      font.status === 'loaded' && /Inter/i.test(font.family) && !/Fallback/i.test(font.family));
  });
  assert(primaryFontLoaded, 'The preview fell back from the primary Inter font');
});

test('booking illustration selects the supplied file for each pixel density', async t => {
  for (const deviceScaleFactor of [1, 2]) {
    const { page } = await browserPreview(t, { deviceScaleFactor, viewport: { width: 1440, height: 900 } });
    await served(page, route);
    const booking = page.locator('#booking');
    const illustration = booking.locator('img');
    await illustration.scrollIntoViewIfNeeded();
    await expect.poll(() => illustration.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    const { currentSrc, width, height } = await illustration.evaluate(img => ({
      currentSrc: img.currentSrc, width: img.width, height: img.height,
    }));
    assert.equal(new URL(currentSrc).pathname, `/images/mentoring/eduardo-mentoring-welcome-${432 * deviceScaleFactor}.webp`);
    assert.ok(width <= 252, 'The invitation illustration stays within its approved desktop display width');
    assert.equal(height, width);
    const heading = await booking.getByRole('heading').boundingBox();
    const firstParagraph = await booking.locator('p').first().boundingBox();
    assert(heading.y + heading.height <= firstParagraph.y, 'The booking copy follows the heading without overlap');
    await expect(booking.getByRole('link', { name: 'Check availability on ADPList' })).toHaveAttribute('href', mentoringProfile);
    const back = booking.getByRole('link', { name: 'Back to top' });
    await back.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#top$/);
  }
});

test('booking illustration stays within the responsive desktop and mobile display limits in both themes', async t => {
  for (const colorScheme of ['light', 'dark']) {
    for (const width of [375, 768, 1440]) {
      const { page } = await browserPreview(t, { colorScheme, viewport: { width, height: 900 } });
      await served(page, route);
      const illustration = page.locator('#booking img');
      await illustration.scrollIntoViewIfNeeded();
      await expect.poll(() => illustration.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
      const bounds = await illustration.boundingBox();
      const maxWidth = width < 688 ? 196 : 252;
      assert(bounds.width <= maxWidth, `${colorScheme} ${width}px illustration width ${bounds.width}px exceeds ${maxWidth}px`);
      assert(width >= await page.evaluate(() => document.documentElement.scrollWidth), `${colorScheme} ${width}px page has horizontal overflow`);
    }
  }
});

test('testimonial text keeps its card type scale in both themes', async t => {
  const roles = [
    ['blockquote, blockquote [lang]', 1, 1.6],
    ['header p', 0.875, 1.4],
    ['ul[aria-label="Original review tags"] > li', 0.8125, 1.35],
    ['footer > *', 0.875, 1.4],
  ];

  for (const theme of ['light', 'dark']) {
    const { page } = await browserPreview(t, { colorScheme: theme });
    await page.addInitScript(value => localStorage.setItem('eduardoac-theme-preference', value), theme);
    await served(page, route);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.getByRole('button', { name: 'Show all testimonials' }).click();
    const cards = page.locator('#testimonials li[id^="testimonial-"]');
    await expect(cards.filter({ visible: true })).toHaveCount(37);

    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [selector, size, leading] of roles) {
        const actual = await cards.locator(selector).evaluateAll(nodes => {
          const rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
          return nodes.map(node => {
            const style = getComputedStyle(node);
            return [parseFloat(style.fontSize) / rootSize, parseFloat(style.lineHeight) / rootSize];
          });
        });
        assert(actual.length > 0 && actual.every(([font, line]) =>
          Math.abs(font - size) < 0.001 && Math.abs(line - size * leading) < 0.002),
        `${theme} at ${width}px: expected ${selector} at ${size}rem with ${leading} line height`);
      }
    }
  }
});

test('mentor metadata, indexability and contextual resource paths agree in served HTML', async t => {
  const { page, requests } = await browserPreview(t, { javaScriptEnabled: false });
  const { parsed } = await served(page, route);
  const title = 'Software Engineering Mentor & Career Mentoring | Eduardo Aparicio Cardenes';
  const description = 'Grow your software engineering career through one-to-one mentoring. Get guidance on frontend architecture, technical interviews, career progression and engineering leadership.';
  assert.deepEqual(parsed.withTag('title').map(DomUtils.textContent), [title]);
  for (const key of ['description', 'og:description', 'twitter:description']) assert.deepEqual(parsed.meta(key), [description]);
  for (const key of ['og:title', 'twitter:title']) assert.deepEqual(parsed.meta(key), [title]);
  assert.deepEqual(parsed.canonical, [publicOrigin + route]);
  assert.deepEqual(parsed.meta('og:url'), [publicOrigin + route]);
  assert.deepEqual(parsed.meta('og:image'), [publicOrigin + '/images/profiles/mentor-profile-490px.png']);
  assert.deepEqual(parsed.meta('og:image'), parsed.meta('twitter:image'));
  // Only the MENTOR_TESTIMONIAL_PREVIEW export is noindex; the public export stays indexable.
  const previewExport = process.env.MENTOR_TESTIMONIAL_PREVIEW === '1';
  assert.deepEqual(parsed.meta('robots'), previewExport ? ['noindex, nofollow'] : []);
  assert.deepEqual(parsed.withTag('h1').map(DomUtils.textContent), ['Become the engineer you want to be.']);
  const schema = parsed.withTag('script').filter(tag => tag.attribs.type === 'application/ld+json').map(tag => JSON.parse(DomUtils.textContent(tag)));
  assert.equal(schema.length, 1);
  assert.equal(schema[0]['@type'], 'WebPage');
  assert.equal(schema[0].url, publicOrigin + route);
  assert.deepEqual(schema[0].mainEntity, { '@id': publicOrigin + '/blog/author/eduardo-aparicio-cardenes#person' });
  assert(!/AggregateRating|reviewRating/.test(JSON.stringify(schema)));

  for (const resource of recordings) {
    assert(parsed.links.includes(resource + '#recording'), resource);
    const { parsed: destination } = await served(page, resource);
    assert.deepEqual(destination.canonical, [publicOrigin + resource]);
    assert.equal(destination.elements.filter(element => element.attribs.id === 'recording').length, 1);
  }
  for (const resource of articleRoutes) {
    assert(parsed.links.includes(resource), resource);
    const { parsed: destination } = await served(page, resource);
    assert.deepEqual(destination.canonical, [publicOrigin + resource]);
    const returnLink = destination.withTag('article').some(node =>
      DomUtils.findAll(el => el.name === 'a' && el.attribs.href === route, node.children).length > 0);
    assert(returnLink, 'Missing contextual article link back to mentor: ' + resource);
  }
  const { parsed: about } = await served(page, '/about');
  assert(about.links.includes(route));
  assert(parsed.withTag('footer').some(node =>
    DomUtils.findAll(el => el.name === 'a' && el.attribs.href === route, node.children).length > 0));
  assert(parsed.links.includes('/contact'));
  assert(parsed.links.includes(mentoringProfile));
  await served(page, '/contact');
  const { body: sitemap } = await served(page, '/sitemap.xml');
  const { body: robots } = await served(page, '/robots.txt');
  assert.equal(sitemap.split('<loc>' + publicOrigin + route + '</loc>').length - 1, 1);
  assert(!sitemap.includes('<loc>' + publicOrigin + '/mentor-profile</loc>'));
  assert.match(robots, /User-Agent:\s*\*\s*Allow:\s*\//i);
  assert.equal(requests.analytics, 0);
});

test('mentor events are explicit, scoped to consent and contain bounded data', async t => {
  const { page, requests } = await browserPreview(t);
  await served(page, route);
  await expect(page.getByRole('group', { name: 'Platform', exact: true }).getByRole('button', { name: /^All \d+$/ }))
    .toHaveAttribute('aria-pressed', 'true');
  const years = page.getByRole('group', { name: 'Years', exact: true });
  await expect(years.getByRole('combobox', { name: 'From year' })).toHaveValue('2023');
  await expect(years.getByRole('combobox', { name: 'To year' })).toHaveValue('2026');
  await page.locator('#top a[href="#booking"]').click();
  await page.locator('#top a[href="#testimonials"]').click();
  await page.getByRole('button', { name: /^Mentoring Club \d+$/ }).click();
  assert.equal(requests.analytics, 0);
  assert.equal(await page.evaluate(() => typeof window.mentorTestEvents), 'undefined');

  const preferences = page.locator('#analytics-preferences');
  await preferences.locator('summary').click();
  await preferences.getByRole('button', { name: 'Allow analytics', exact: true }).click();
  await page.waitForFunction(() => window.analyticsTagReady && Array.isArray(window.mentorTestEvents));
  assert.equal(requests.analytics, 1);

  // Keep native link handlers in the test path. Destination HTTP and fragments are verified separately.
  await page.evaluate(profile => document.addEventListener('click', event => {
    const href = event.target.closest('a')?.getAttribute('href');
    if (href === profile || href?.match(/^\/(speaker\/|blog\/|contact$)/)) event.preventDefault();
  }), mentoringProfile);

  await page.locator('#top a[href="#booking"]').click();
  await page.locator('#top a[href="#testimonials"]').click();
  const mentoringClub = page.getByRole('button', { name: /^Mentoring Club \d+$/ });
  await mentoringClub.click();
  await mentoringClub.click();
  await page.getByRole('combobox', { name: 'From year' }).selectOption('2024');
  await expect(page.locator('#testimonials [role="status"]')).toHaveText('Showing 6 of 12 testimonials');
  await page.evaluate(() => { location.hash = 'testimonial-mentoring-club-16'; });
  await expect(page.locator('#testimonial-mentoring-club-16')).toBeFocused();
  await page.locator('#top a[href="#testimonials"]').click();
  await page.getByRole('button', { name: 'Show more testimonials', exact: true }).click();
  await page.getByRole('button', { name: 'Show all testimonials', exact: true }).click();
  await page.getByRole('link', { name: 'Open recording: Mentorship at Scale', exact: true }).click();
  await page.getByRole('link', { name: 'Watch our conversation', exact: true }).click();
  for (const href of [...articleRoutes, mentoringProfile, '/contact']) {
    // The testimonials section also links the ADPList profile and contact page; the booking actions carry the events.
    await page.locator((href === mentoringProfile || href === '/contact' ? '#booking' : 'main') + ' a[href="' + href + '"]').click();
  }

  const actual = await page.evaluate(() => window.mentorTestEvents.filter(args => args[0] === 'event'));
  const expected = [
    ['mentor_booking_section_click', {}],
    ['mentor_testimonials_click', {}],
    ['mentor_testimonial_platform_filter', { platform: 'mentoring_club' }],
    ['mentor_testimonial_year_filter', { year: '2024' }],
    ['mentor_testimonials_click', {}],
    ['mentor_testimonial_reveal', { reveal_method: 'more' }],
    ['mentor_testimonial_reveal', { reveal_method: 'all' }],
    ['mentor_recording_click', { resource_id: 'mentorship_at_scale' }],
    ['mentor_recording_click', { resource_id: 'unfiltered_engineer' }],
    ['mentor_article_click', { resource_id: 'strategic_mentorship' }],
    ['mentor_article_click', { resource_id: 'channeling_failure' }],
    ['mentor_booking_platform_click', { platform: 'adplist' }],
    ['mentor_contact_click', {}],
  ];
  assert.deepEqual(actual, expected.map(([name, params]) => [
    'event', name, { ...params, surface: 'mentor_profile', send_to: 'G-YRHBYKPJHZ' },
  ]));

  await preferences.getByRole('button', { name: 'Turn analytics off', exact: true }).click();
  await page.locator('#top a[href="#booking"]').click();
  assert.deepEqual(await page.evaluate(() => window.mentorTestEvents.filter(args => args[0] === 'event')), actual);
  assert.deepEqual([...requests.external].filter(host => !allowedHost(host)), []);
});

test('global privacy control keeps the mentor analytics provider off', async t => {
  const { page, requests } = await browserPreview(t);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });
    localStorage.setItem('eduardoac-analytics-preference', 'allow');
  });
  await served(page, route);
  const preferences = page.locator('#analytics-preferences');
  await preferences.locator('summary').click();
  await preferences.getByRole('button', { name: 'Allow analytics', exact: true }).click();
  await expect(preferences.getByRole('status')).toContainText('keeps analytics off');
  await page.locator('#top a[href="#testimonials"]').click();
  assert.equal(requests.analytics, 0);
});
