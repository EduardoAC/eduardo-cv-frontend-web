import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium, expect } from '@playwright/test';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const catalogue = JSON.parse(await readFile(new URL('../content/speaker/appearances.json', import.meta.url)));
const talk = catalogue.find(({ slug }) => slug === 'jsmonthly-london-july-2026');
const route = '/speaker/' + talk.slug;
const [opening, next] = talk.deck.slides;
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

test('speaking shares the Blog palette and distinguishes actions from resource labels', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const { theme, viewport, isMobile } of [
    { theme: 'light', viewport: { width: 1440, height: 1000 }, isMobile: false },
    { theme: 'dark', viewport: { width: 375, height: 850 }, isMobile: true },
  ]) {
    const context = await browser.newContext({
      viewport, isMobile, hasTouch: isMobile, colorScheme: theme === 'dark' ? 'light' : 'dark',
      reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    await context.addInitScript((preference) => localStorage.setItem('eduardoac-theme-preference', preference), theme);
    await context.route('**/*', (request) => new URL(request.request().url()).origin === origin ? request.continue() : request.abort());
    const blog = await context.newPage();
    const speaker = await context.newPage();
    await Promise.all([blog.goto(origin + '/blog'), speaker.goto(origin + '/speaker')]);

    const blogPanel = blog.getByRole('region', { name: 'Browse blog tags' });
    const title = catalogue.find(({ slug }) => slug === 'aws-ug-uk-2026').title;
    const featured = speaker.getByRole('region', { name: title, exact: true });
    await expect(speaker.locator('html')).toHaveAttribute('data-theme', theme);
    assert.deepEqual(await appearanceStyles(featured), await appearanceStyles(blogPanel));
    assert.match(await featured.evaluate((node) => getComputedStyle(node).backgroundImage), /^linear-gradient\(/);
    const selected = speaker.getByRole('region', { name: 'Selected talks' }).getByRole('article').first();
    await expect(selected).toHaveCSS('background-image', 'none');

    const heading = featured.getByRole('heading', { name: title, exact: true });
    const headingSize = await heading.evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
    assert(headingSize < (isMobile ? 22 : 30), 'Featured heading fits the intended scale');

    const resources = featured.getByRole('list', { name: 'Available resources' });
    assert.deepEqual(await resources.getByRole('listitem').allTextContents(), ['Video available', 'Slides available']);
    await expect(resources.locator('a, button, [tabindex]')).toHaveCount(0);
    const label = await appearanceStyles(resources.getByRole('listitem').first());
    assert.equal(label.backgroundColor, 'rgba(0, 0, 0, 0)');
    assert.equal(label.borderRadius, '0px');

    const watch = featured.getByRole('link', { name: 'Watch recording' });
    const slides = featured.getByRole('link', { name: 'View slides', exact: true });
    const primary = await appearanceStyles(watch);
    assert.equal(primary.borderRadius, '8px');
    assert.notEqual(primary.backgroundColor, label.backgroundColor);
    await expect(slides).toHaveCSS('background-color', label.backgroundColor);
    await expect(slides).toHaveCSS('border-top-width', '0px');
    await expect(slides).toHaveCSS('text-decoration-line', 'underline');
    if (theme === 'dark') assert.equal(primary.color, (await appearanceStyles(heading)).color);
    if (isMobile) {
      const watchBox = await watch.boundingBox();
      const slidesBox = await slides.boundingBox();
      assert(Math.abs(watchBox.y + watchBox.height / 2 - (slidesBox.y + slidesBox.height / 2)) < 1);
    }
    await expect(watch).toHaveAttribute('href', '/speaker/aws-ug-uk-2026#recording');
    await expect(slides).toHaveAttribute('href', '/speaker/aws-ug-uk-2026#slides');

    const archive = speaker.getByRole('region', { name: 'Talk archive', exact: true });
    await expect(archive.locator('[data-appearance-id]')).toHaveCount(catalogue.length);
    await expect(archive.getByRole('button')).toHaveCount(0);

    await blog.goto(origin + '/blog/testing-payment-flows-with-outside-in-testing-part-2');
    const blogCopy = blog.getByRole('button', { name: 'Copy link', exact: true });

    await speaker.goto(origin + route);
    const speakerCopy = speaker.getByRole('button', { name: 'Copy talk link' });
    await expect(speakerCopy).toBeVisible();
    assert.deepEqual(await appearanceStyles(speakerCopy), await appearanceStyles(blogCopy));
    assert.deepEqual(await appearanceStyles(speaker.getByRole('link', { name: 'View slides', exact: true })), primary);
    await context.close();
  }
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

  const expand = stage.getByRole('button', { name: 'Expand' });
  await expand.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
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
