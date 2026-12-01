import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium, expect } from '@playwright/test';
import { assertSameSection, screenshotSection } from './lib/visual-section.mjs';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const catalogue = JSON.parse(await readFile(new URL('../content/speaker/appearances.json', import.meta.url)));
const editorial = JSON.parse(await readFile(new URL('../content/speaker/editorial.json', import.meta.url)));
const talk = catalogue.find(({ slug }) => slug === 'jsmonthly-london-july-2026');
const route = '/speaker/' + talk.slug;
const [opening, next] = talk.deck.slides;
const screenshotDir = process.env.SPEAKER_SCREENSHOT_DIR;
const baselineDir = process.env.SPEAKER_BASELINE_DIR;
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript',
  '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
};

async function preview(t) {
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      const file = path.join(dist, pathname === '/' ? '/index.html' : pathname + (path.extname(pathname) ? '' : '.html'));
      if (!file.startsWith(dist + path.sep)) return res.writeHead(404).end();
      const content = await readFile(file);
      res.setHeader('Content-Type', mime[path.extname(file)] ?? 'application/octet-stream');
      res.end(content);
    } catch (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  });
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  t.after(() => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  return 'http://127.0.0.1:' + server.address().port;
}

const appearanceStyles = (element) => element.evaluate((node) => {
  const { backgroundColor, borderColor, borderRadius, color } = getComputedStyle(node);
  return { backgroundColor, borderColor, borderRadius, color };
});

async function capture(page, name) {
  if (!screenshotDir) return;
  await mkdir(screenshotDir, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(screenshotDir, name + '.png'), animations: 'disabled' });
}

async function captureProtected(section, name) {
  if (!screenshotDir && !baselineDir) return;
  const filename = name + '.png';
  const screenshot = await screenshotSection(section);
  if (screenshotDir) {
    await mkdir(screenshotDir, { recursive: true });
    await writeFile(path.join(screenshotDir, filename), screenshot);
  }
  if (baselineDir) await assertSameSection(screenshot, await readFile(path.join(baselineDir, filename)), name);
}

test('the archive keeps its hierarchy, chronology and shareable discovery in both themes', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const expectedOrder = catalogue.toSorted((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).map(({ id }) => id);
  for (const site of [
    { theme: 'light', viewport: { width: 1440, height: 1000 } },
    { theme: 'dark', viewport: { width: 1440, height: 1000 } },
    { theme: 'light', viewport: { width: 768, height: 1024 }, hasTouch: true },
    { theme: 'dark', viewport: { width: 768, height: 1024 }, hasTouch: true },
    { theme: 'light', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    { theme: 'dark', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    { theme: 'light', viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true },
    { theme: 'dark', viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true },
  ]) {
    const context = await browser.newContext({
      viewport: site.viewport, isMobile: site.isMobile, hasTouch: site.hasTouch,
      colorScheme: site.theme, reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    await context.addInitScript((theme) => localStorage.setItem('eduardoac-theme-preference', theme), site.theme);
    await context.route('**/*', (request) => new URL(request.request().url()).origin === origin ? request.continue() : request.abort());
    const page = await context.newPage();
    await page.goto(origin + '/speaker');
    await expect(page.locator('html')).toHaveAttribute('data-theme', site.theme);
    await expect(page.getByRole('heading', { level: 1, name: 'Speaking' })).toBeVisible();
    const hero = page.getByRole('img', { name: /Sharon team/ });
    await expect(hero).toBeVisible();
    await expect(page.getByRole('link', { name: 'For organisers' })).toBeVisible();
    const archive = page.getByRole('region', { name: 'Talk archive' });
    assert.deepEqual(await archive.locator('[data-appearance-id]').evaluateAll((rows) => rows.map((row) => row.dataset.appearanceId)), expectedOrder);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), site.viewport.width);
    const suffix = `${site.viewport.width}-${site.theme}`;
    await capture(page, `landing-${suffix}`);
    await captureProtected(archive, `protected-archive-${suffix}`);
    await captureProtected(page.getByRole('region', { name: 'Invite me to speak' }), `protected-invitation-${suffix}`);
    await page.locator('main header a[href="#archive"]').click();
    await expect(page).toHaveURL(/#archive$/);
    await expect(archive.getByRole('heading', { name: 'Talk archive' })).toBeInViewport();

    const topic = archive.getByLabel('Topic', { exact: true });
    await expect(topic).toBeEnabled();
    await topic.selectOption('api-contracts');
    await expect(archive.getByRole('status')).toHaveText('3 appearances');
    await expect(page).toHaveURL(/topic=api-contracts/);
    await captureProtected(archive, `protected-archive-filtered-${suffix}`);
    await page.reload();
    await expect(topic).toHaveValue('api-contracts');
    await expect(archive.locator('[data-appearance-id]')).toHaveCount(3);
    await archive.getByLabel('Format', { exact: true }).selectOption('podcast');
    await expect(archive.getByRole('status')).toHaveText('No appearances match both filters.');
    await page.goBack();
    await expect(archive.locator('[data-appearance-id]')).toHaveCount(3);
    await archive.getByRole('button', { name: 'Clear filters' }).click();
    await archive.getByLabel('Format', { exact: true }).selectOption('podcast');
    await expect(archive.locator('[data-appearance-id]')).toHaveCount(2);

    const blog = await context.newPage();
    await blog.goto(origin + '/blog/testing-payment-flows-with-outside-in-testing-part-2');
    await page.goto(origin + route + '#slides');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), site.viewport.width);
    await expect(page.getByRole('button', { name: 'Read slide notes' })).toBeVisible();
    await capture(page, `viewer-${site.viewport.width}-${site.theme}`);
    assert.deepEqual(
      await appearanceStyles(page.getByRole('button', { name: 'Copy talk link' })),
      await appearanceStyles(blog.getByRole('button', { name: 'Copy link', exact: true })),
    );
    await context.close();
  }
});

test('the compact introduction leads to meaningful, linkable media on the static page', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, javaScriptEnabled: false,
    reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.route('**/*', (request) => new URL(request.request().url()).origin === origin ? request.continue() : request.abort());
  const page = await context.newPage();
  await page.goto(origin + '/speaker');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/speaker$/);
  const featured = catalogue.find(({ slug }) => slug === editorial.featured);
  const slide = featured.deck.slides.find(({ id }) => id === editorial.featuredSlideId);
  const intro = page.locator('main header');
  await expect(intro.getByText('Eduardo Aparicio Cárdenes', { exact: true })).toBeVisible();
  await expect(intro.getByText(/senior frontend engineer/i)).toBeVisible();
  await expect(intro.locator('a[href="#archive"]')).toBeVisible();
  await expect(intro.locator('a[href="#organisers"]')).toBeVisible();
  const feature = page.getByRole('region', { name: editorial.featuredHook });
  await expect(feature.getByRole('link', { name: featured.title, exact: true })).toHaveAttribute('href', '/speaker/' + featured.slug);
  const previewLink = feature.getByRole('link', { name: `See slide ${slide.number}: ${slide.title}` });
  await expect(previewLink).toHaveAttribute('href', `/speaker/${featured.slug}#slide-${slide.id}`);
  const art = previewLink.getByRole('img', { name: slide.preview.alt });
  await expect(art).toBeInViewport({ ratio: 1 });
  assert(await art.evaluate((img) => img.complete && img.naturalWidth > 0), 'The feature needs loaded artwork');
  await expect(feature.getByRole('link', { name: 'View slides', exact: true })).toHaveAttribute('href', `/speaker/${featured.slug}#slides`);
  const watch = feature.getByRole('link', { name: 'View recording', exact: true });
  await expect(watch).toHaveAttribute('href', `/speaker/${featured.slug}#recording`);
  await expect(watch).toBeInViewport({ ratio: 1 });
  const invitationAction = page.getByRole('link', { name: 'Send a speaking enquiry' });
  assert.deepEqual(await appearanceStyles(watch), await appearanceStyles(invitationAction));
  await expect(page.locator('iframe')).toHaveCount(0);

  const selected = feature.getByRole('region', { name: 'Selected talks' });
  await expect(selected.getByRole('article')).toHaveCount(editorial.selected.length);
  for (const entry of editorial.selected) {
    const item = catalogue.find(({ slug }) => slug === entry.slug);
    const card = selected.getByRole('article').filter({ has: page.getByRole('heading', { name: entry.headline }) });
    const fragment = entry.slideId ? `#slide-${entry.slideId}` : '#recording';
    const media = card.locator(`a[href="/speaker/${item.slug}${fragment}"]`);
    await expect(media.getByRole('img')).toHaveAttribute('loading', 'lazy');
    await expect(card.getByRole('link', { name: entry.headline })).toHaveAttribute('href', '/speaker/' + item.slug);
    await media.scrollIntoViewIfNeeded();
    await expect.poll(() => media.getByRole('img').evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
  }
  await previewLink.click();
  await expect(page).toHaveURL(new RegExp(`#slide-${slide.id}$`));
  await expect(page.locator(`[id="slide-${slide.id}"]`)).toContainText(slide.caption);
  await context.close();
});

test('archive → slides → keyboard → share or download through the production export', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.route('**/*', (request) => new URL(request.request().url()).origin === origin ? request.continue() : request.abort());
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new DOMException('Clipboard denied', 'NotAllowedError')) },
    });
  });
  const page = await context.newPage();
  await page.goto(origin + '/speaker');
  const item = page.locator(`#archive [data-appearance-id="${talk.id}"]`);
  const requests = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/slides/')) requests.push(url.pathname);
  });
  await item.getByRole('link', { name: 'View slides' }).click();
  await expect(page).toHaveURL(origin + route + '#slides');
  const gallery = page.locator('#slides');
  const stage = gallery.locator('figure');
  await expect(stage.getByRole('heading', { name: opening.title, exact: true })).toBeVisible();
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  assert.deepEqual([...new Set(requests)], [opening.preview.src]);
  await expect(page.getByRole('link', { name: 'Watch recording' })).toHaveCount(0);
  const advance = gallery.getByRole('button', { name: 'Next' });
  await advance.focus();
  await page.keyboard.press('ArrowRight');
  await expect(stage.getByRole('heading', { name: next.title, exact: true })).toBeVisible();
  await expect(advance).toBeFocused();
  await expect(page).toHaveURL(new RegExp('#slide-' + next.id + '$'));

  const expand = stage.getByRole('button', { name: 'Expand' });
  await expand.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Actual size' }).click();
  await expect(dialog.getByRole('button', { name: 'Actual size' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(expand).toBeFocused();

  const copy = stage.getByRole('button', { name: 'Copy slide link' });
  await copy.focus();
  await page.keyboard.press('Enter');
  const expectedFragment = '#slide-' + next.id;
  await expect(stage.getByRole('textbox', { name: 'slide link' })).toHaveValue(new RegExp(route + expectedFragment + '$'));
  const downloadLink = stage.getByRole('link', { name: /Download slide/ });
  await downloadLink.scrollIntoViewIfNeeded();
  await downloadLink.focus();
  await expect(downloadLink).toBeFocused();
  const [download] = await Promise.all([page.waitForEvent('download'), downloadLink.press('Enter')]);
  assert.equal(download.suggestedFilename(), path.basename(next.download.src));
  const bytes = await readFile(await download.path());
  assert.equal(bytes.byteLength, next.download.bytes);
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');

  await page.goto(origin + route + expectedFragment);
  await page.reload();
  await expect(stage.getByRole('heading', { name: next.title, exact: true })).toBeVisible();
  const readNotes = stage.getByRole('button', { name: 'Read slide notes' });
  await readNotes.click();
  await expect(page.locator(expectedFragment)).toBeVisible();
  await expect(page.locator(expectedFragment)).toBeFocused();
  await context.close();
});

test('touch navigation recovers from a missing image and keeps download and analytics semantics', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({
    viewport: { width: 375, height: 850 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  });
  await context.route('**/*', (request) => {
    const url = new URL(request.request().url());
    if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
      return request.fulfill({ contentType: 'application/javascript', body: 'window.dataLayer = window.dataLayer || [];' });
    }
    if (url.origin !== origin) return request.abort();
    if (url.pathname.replace(/-768w\.webp$/, '.webp') === next.preview.src) return request.fulfill({ status: 404 });
    return request.continue();
  });
  await context.addInitScript(() => localStorage.setItem('eduardoac-analytics-preference', 'allow'));
  const page = await context.newPage();
  await page.goto(origin + route + '#slide-unknown');
  const gallery = page.locator('#slides');
  const figure = gallery.locator('figure');
  await expect(figure.getByRole('heading', { name: opening.title, exact: true })).toBeVisible();
  await page.waitForFunction(() => window.analyticsTagReady === true);
  await gallery.getByRole('button', { name: 'Next' }).tap();
  await expect(figure.getByText('Slide preview unavailable.', { exact: true })).toBeVisible();
  await expect(figure.getByText(next.preview.alt, { exact: true })).toBeVisible();
  const control = figure.getByRole('link', { name: /Download slide/ });
  const [download] = await Promise.all([page.waitForEvent('download'), control.tap()]);
  assert.equal(download.suggestedFilename(), path.basename(next.download.src));
  const clicks = await page.evaluate(() => (window.dataLayer ?? [])
    .filter((entry) => entry[0] === 'event' && entry[1] === 'asset_download_click')
    .map((entry) => ({ slide: entry[2].slide_id, format: entry[2].file_format })));
  assert.deepEqual(clicks, [{ slide: next.id, format: 'png' }]);
  await context.close();
});

test('organisers can open the mobile navigation and retry an actual speaking enquiry', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark', serviceWorkers: 'block',
  });
  let attempts = 0;
  const sent = [];
  await context.route('**/*', async (r) => {
    const request = r.request();
    const url = new URL(request.url());
    if (request.method() === 'POST' && url.pathname.startsWith('/subscribe')) {
      attempts += 1;
      sent.push(request.postDataJSON());
      await r.fulfill({
        status: 200,
        json: attempts === 1 ? { success: true } : { success: true, contactAccepted: true },
        headers: { 'Access-Control-Allow-Origin': origin },
      });
    } else if (url.origin === origin) await r.continue();
    else await r.abort();
  });
  const page = await context.newPage();
  await page.goto(origin + '/');
  const toggle = page.getByRole('button', { name: 'Open navigation' });
  await toggle.click();
  const dialog = page.getByRole('dialog', { name: 'Site navigation' });
  await expect(dialog.getByRole('button', { name: 'Close navigation' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await toggle.click();
  await dialog.getByRole('link', { name: 'Speaking' }).click();
  await expect(page).toHaveURL(origin + '/speaker');
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: 'For organisers' }).click();
  await expect(page.getByRole('link', { name: 'Biography and portrait' })).toBeVisible();
  await page.getByRole('link', { name: 'Send a speaking enquiry' }).click();
  const form = page.getByRole('form', { name: 'Speaking enquiry' });
  await expect(form).toBeVisible();
  await form.getByLabel('Name').fill('Audit Visitor');
  await form.getByLabel('Email').fill('audit@example.test');
  await form.getByLabel('Message').fill('A local test of the speaking form.');
  const send = form.getByRole('button', { name: 'Send message' });
  await send.click();
  await expect(page.locator('#contact-form').getByRole('alert')).toHaveText(/could not be sent/);
  await expect(form.getByLabel('Message')).toHaveValue('A local test of the speaking form.');
  await send.click();
  await expect(page.getByRole('status').filter({ hasText: 'Your message was sent' })).toBeVisible();
  assert.equal(attempts, 2);
  assert.equal(sent[0].kind, 'contact');
  assert.equal(sent[0].subject, 'Speaking enquiry');
  await context.close();
});

test('analytics stays off by default and honours explicit consent, withdrawal and GPC', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const gpc of [false, true]) {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    if (gpc) await context.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
    const requests = [];
    await context.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
        requests.push(url.pathname);
        return r.fulfill({ contentType: 'application/javascript', body: 'window.dataLayer = window.dataLayer || [];' });
      }
      return url.origin === origin ? r.continue() : r.abort();
    });
    const page = await context.newPage();
    await page.goto(origin + route);
    const settings = page.locator('#analytics-preferences');
    await settings.getByText('Analytics preferences').click();
    const allow = settings.getByRole('button', { name: 'Allow analytics' });
    await expect(allow).toBeVisible();
    assert.deepEqual(requests, []);
    await allow.click();
    if (gpc) {
      await expect(settings.getByRole('status')).toContainText('privacy preference');
      assert.deepEqual(requests, []);
    } else {
      await page.waitForFunction(() => window.analyticsTagReady === true);
      const sample = page.getByRole('link', { name: /outside-in testing strategy/i }).first();
      await page.evaluate(() => { document.cookie = '_ga=seed; Path=/'; });
      await sample.evaluate((link) => link.addEventListener('click', (event) => event.preventDefault(), { once: true }));
      await sample.click();
      const events = await page.evaluate(() => window.dataLayer.filter((entry) => entry[0] === 'event' && entry[1] === 'talk_related_article_click'));
      assert.equal(events.length, 1);
      assert.equal(events[0][2].appearance_id, talk.id);
      await settings.getByRole('button', { name: 'Turn analytics off' }).click();
      await expect(settings.getByRole('status')).toHaveText('Analytics is off.');
      assert(!(await page.evaluate(() => document.cookie)).includes('_ga='));
      await page.reload();
      await expect(settings.getByText('Analytics preferences')).toBeVisible();
      assert.deepEqual(requests, ['/gtag/js']);
      assert.equal(await page.evaluate(() => window.analyticsTagReady ?? false), false);
    }
    await context.close();
  }
});

test('the no-JavaScript archive and slide deep links retain a complete text path', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ javaScriptEnabled: false, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto(origin + '/speaker?topic=api-contracts#archive');
  await expect(page.locator('#archive [data-appearance-id]')).toHaveCount(catalogue.length);
  await page.goto(origin + route + '#slide-' + next.id);
  const note = page.locator('#slide-' + next.id);
  await expect(note).toBeVisible();
  await expect(note).toContainText(next.caption);
  await context.close();
});

test('key Speaker and contact pages have no detected WCAG A/AA issues at the mobile boundary', async (t) => {
  const axe = import.meta.resolve('axe-core/axe.min.js');
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: theme, serviceWorkers: 'block',
    });
    await context.route('**/*', (r) => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    const page = await context.newPage();
    for (const path of ['/speaker', route + '#slides', '/contact?subject=speaking']) {
      await page.goto(origin + path);
      await page.addScriptTag({ path: fileURLToPath(axe) });
      const failures = await page.evaluate(async () => {
        const result = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'] } });
        return result.violations.map(({ id, nodes }) => [id, nodes.map(({ target, failureSummary }) => [target, failureSummary])]);
      });
      assert.deepEqual(failures, [], path + ' in ' + theme);
    }
    await context.close();
  }
});
