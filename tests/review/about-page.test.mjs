import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from '@playwright/test';

const exportDir = fileURLToPath(new URL('../../dist/', import.meta.url));
const previewOrigin = 'http://about-test.local';
const canonical = 'https://eduardoac.dev/about';
const mimeTypes = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};
const chapterIds = [
  'origins',
  'creation',
  'independent-thinking',
  'perseverance',
  'continuous-growth',
  'different-paths',
  'mentoring',
  'journey',
  'whats-next',
];

async function interceptPreview(context) {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== previewOrigin) {
      return route.abort();
    }

    const candidate = join(exportDir, url.pathname);
    const file = [candidate, `${candidate}.html`, join(candidate, 'index.html')]
      .find((path) => existsSync(path) && statSync(path).isFile());
    if (!file) {
      return route.fulfill({ status: 404, body: '' });
    }

    return route.fulfill({ path: file, contentType: mimeTypes[extname(file)] });
  });
}

test('About export keeps its identity, metadata, public routes and private boundary', async (t) => {
  const html = await readFile(join(exportDir, 'about.html'), 'utf8');

  await t.test('ABOUT-011: contextual links resolve to exported routes', () => {
    const pathnameLinks = [...html.matchAll(/<a[^>]+href="(\/[^"#?]*)"/g)].map((match) => match[1]);
    for (const path of [
      '/projects',
      '/resume',
      '/mentoring',
      '/blog/what-makes-a-software-engineer-excellent',
      '/blog/channeling-failure-into-success-mentoring-lessons-for-engineers',
      '/blog/strategic-mentorship-maximising-impact-with-new-joiners',
      '/blog/from-release-candidates-to-continuous-deployment-player-cashier-journey',
    ]) {
      assert.ok(pathnameLinks.includes(path), `Missing contextual link ${path}`);
      assert.ok(existsSync(join(exportDir, `${path}.html`)), `Missing exported route ${path}`);
    }
  });

  await t.test('ABOUT-012: own canonical URL, Open Graph identity and sitemap entry', async () => {
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}"`));
    assert.ok(html.includes(`<meta property="og:url" content="${canonical}"`));
    assert.match(html, /<title>My Story \| Eduardo Aparicio Cardenes<\/title>/);
    assert.doesNotMatch(html, /name="robots"[^>]+noindex/);
    assert.doesNotMatch(html, /name="viewport"[^>]+(?:maximum-scale=1(?:,|")|user-scalable=no)/);
    assert.ok((await readFile(join(exportDir, 'sitemap.xml'), 'utf8')).includes(`<loc>${canonical}</loc>`));
    assert.doesNotMatch(html, /"@type":"Person"/);
  });

  await t.test('ABOUT-016, ABOUT-017: audit records stay outside public export', async () => {
    const names = await readdir(exportDir, { recursive: true });
    assert.doesNotMatch(names.join('\n'), /personal-identity-audit|about-implementation|publication-review|H-interview-record/i);
    assert.doesNotMatch(html, /validated interview|publication-review|E-I\d+|family finances|workplace grievance/i);
  });
});

test('About story renders with accessible editorial content and responsive theme artwork', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'light',
    serviceWorkers: 'block',
  });
  await interceptPreview(context);
  const page = await context.newPage();
  const growth = page.locator('[data-growth-diagram]');
  const visibleArtwork = growth.locator('img:visible');
  const challengeRequests = [];
  const artworkRequests = new Set();
  page.on('request', (request) => {
    if (request.url().includes('/eduardo-challenge-complete-')) {
      challengeRequests.push(request.url());
    }
  });
  page.on('response', (reply) => {
    if (reply.url().includes('/personal-growth-cycle-') && reply.ok()) {
      artworkRequests.add(reply.url());
    }
  });
  const response = await page.goto(`${previewOrigin}/about`, { waitUntil: 'networkidle' });

  await t.test('ABOUT-001 to ABOUT-004: successful route and all chapters in order', async () => {
    assert.equal(response.status(), 200);
    assert.equal(await page.locator('h1').count(), 1);
    assert.equal(await page.locator('h1').innerText(), 'The Story of Eduardo Aparicio Cardenes');
    assert.deepEqual(await page.locator('main section h2').evaluateAll((headings) => headings.map(({ id }) => id)), chapterIds);
    assert.match(await page.locator('main header').innerText(), /Maker\. Building a better future\./);
    const heroPhoto = await page.locator('main header img').boundingBox();
    const heroFrame = await page.locator('main header').boundingBox();
    // page-split gives media two fifths of the frame, less the shared gap (.agents/context/project.md).
    assert.ok(heroPhoto.width >= heroFrame.width * 0.35, 'Desktop photo fills the page-split media column');
    const growthBox = await growth.boundingBox();
    assert.ok(growthBox.width >= 600 && growthBox.width <= 720, 'Desktop radial artwork has its intended width');
    const learning = await page.getByRole('heading', { name: 'Learning, exploring and building' }).boundingBox();
    const thinking = await page.getByRole('heading', { name: 'Swimming against the current' }).boundingBox();
    assert.ok(learning.x < thinking.x && Math.abs(learning.y - thinking.y) < 3, 'Related desktop chapters start on the same row');
  });

  await t.test('ABOUT-005 to ABOUT-009: Nin, six stages, recovery, outcomes and text equivalent', async () => {
    const perseverance = page.getByRole('region', { name: 'Perseverance', exact: true });
    assert.equal(await perseverance.locator('span[lang="ja"]').innerText(), '忍');
    assert.match(await perseverance.innerText(), /Nin\s+Keep going\.\s+Be strong\./);
    assert.match(await perseverance.innerText(), /associate it with endurance and perseverance/);
    const growthSection = page.getByRole('region', { name: 'My continuous personal growth' });
    const textDisclosure = growthSection.locator('details');
    const textToggle = textDisclosure.getByText('Read the growth cycle as text', { exact: true });
    assert.ok((await textToggle.boundingBox()).height >= 44);
    assert.ok(await textToggle.evaluate((control) => {
      const diagram = control.closest('section').querySelector('[data-growth-diagram]');
      return Boolean(control.compareDocumentPosition(diagram) & Node.DOCUMENT_POSITION_FOLLOWING);
    }), 'Readers can open the text alternative before reaching the illustration');
    await textToggle.press('Enter');
    assert.deepEqual(await textDisclosure.locator('strong').allTextContents(),
      ['dream', 'question', 'learn', 'make', 'accomplish', 'reflect']);
    assert.match(await textDisclosure.innerText(), /recover and start again.*personal growth.*freedom and independence.*empower others/s);
    assert.equal(await growth.getAttribute('aria-hidden'), 'true');
    assert.match(await textDisclosure.ariaSnapshot(), /recover and start again/);
    await textToggle.press('Space');
    assert.equal(await textDisclosure.getAttribute('open'), null);
  });

  await t.test('ABOUT-010, ABOUT-015: milestones stay readable and the optional photo loads when opened', async () => {
    const timeline = page.getByRole('region', { name: 'A few milestones along the way' });
    assert.equal(await timeline.getByRole('listitem').count(), 4);
    assert.doesNotMatch(await response.text(), /my-life-timeline|original 2015 timeline|dates for my first computer use/i);
    await page.getByRole('img', { name: /holding up devices/ }).waitFor();
    await page.getByRole('img', { name: /group gathered around laptops at an indoor table/ }).waitFor();
    const photoDisclosure = page.getByText('See the original challenge photo', { exact: true });
    assert.ok((await photoDisclosure.boundingBox()).height >= 44);
    await photoDisclosure.scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    assert.deepEqual(challengeRequests, [], 'Closed disclosure should make no photo request');
    const [photoResponse] = await Promise.all([
      page.waitForResponse((reply) => reply.url().includes('/eduardo-challenge-complete-') && reply.ok()),
      photoDisclosure.click(),
    ]);
    assert.equal(photoResponse.request().resourceType(), 'image');
    const photo = page.getByRole('img', { name: /empty plate and a thumbs-up/ });
    await photo.waitFor();
    assert.ok(await photo.evaluate((image) => image.decode().then(() => image.naturalWidth > 0)));
  });

  await t.test('ABOUT-013, ABOUT-014: both themes and all seven viewport widths', async () => {
    await growth.scrollIntoViewIfNeeded();
    await visibleArtwork.evaluate((image) => image.decode());
    assert.ok([...artworkRequests].every((url) => url.endsWith('personal-growth-cycle-light.svg')));
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme });
      for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        const actual = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          palette: getComputedStyle(document.documentElement).getPropertyValue('--site-surface').trim(),
        }));
        assert.equal(actual.scrollWidth, width, `${width}px ${colorScheme} must fit viewport`);
        assert.equal(actual.palette, colorScheme === 'light' ? '#ffffff' : '#21252b');
        const suffix = `personal-growth-cycle-${colorScheme}.svg`;
        assert.ok((await visibleArtwork.getAttribute('src')).endsWith(suffix));
        const artwork = await growth.boundingBox();
        assert.ok(Math.abs(artwork.height / artwork.width - 1.186) < 0.01, 'Radial art retains its proportions');
      }
    }

    await growth.scrollIntoViewIfNeeded();
    await visibleArtwork.evaluate((image) => image.decode());
    for (const url of artworkRequests) assert.ok(url.startsWith(previewOrigin));
    assert.equal(artworkRequests.size, 2);

    // Explicit site settings take precedence over the system colour scheme.
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.getByRole('button', { name: /Switch to light theme/ }).filter({ visible: true }).click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    assert.ok((await visibleArtwork.getAttribute('src')).endsWith('personal-growth-cycle-light.svg'));
    await page.reload({ waitUntil: 'networkidle' });
    assert.ok((await visibleArtwork.getAttribute('src')).endsWith('personal-growth-cycle-light.svg'));
    await page.emulateMedia({ colorScheme: 'light' });
    await page.getByRole('button', { name: 'Switch to dark theme' }).filter({ visible: true }).click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.ok((await visibleArtwork.getAttribute('src')).endsWith('personal-growth-cycle-dark.svg'));
  });
});
