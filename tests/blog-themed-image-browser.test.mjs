import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium, expect } from '@playwright/test';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const slug = 'how-to-answer-interview-questions-without-rambling';
const route = `/blog/${slug}`;
const alt = 'Clear, Concise and Connected overlap to create effective communication through understanding the question, communicating what matters and remaining present with your audience.';
const themeKey = 'eduardoac-theme-preference';
const screenshotDir = process.env.BLOG_THEMED_IMAGE_SCREENSHOT_DIR;
const viewports = [375, 768, 1440, 1920];
const mime = {
  '.pdf': 'application/pdf',
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.txt': 'text/plain',
  '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json',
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

test('CV examples open separately and report only the selected version with consent', async (t) => {
  const base = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route('**/*', (request) => {
    const url = new URL(request.request().url());
    if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
      return request.fulfill({ contentType: 'application/javascript', body: 'window.dataLayer = [];' });
    }
    return url.origin === base ? request.continue() : request.abort();
  });
  const page = await context.newPage();
  const article = base + '/blog/how-to-show-impact-on-a-software-engineer-cv';
  await page.goto(article);
  const links = page.locator('.cv-comparison a');
  const events = () => page.evaluate(() => (window.dataLayer ?? [])
    .filter((entry) => entry[1] === 'cv_pdf_click').map((entry) => entry[2]));
  const openPdf = async (index) => {
    const link = links.nth(index);
    const href = await link.getAttribute('href');
    assert.equal(await link.locator('img').getAttribute('src'), href.replace('.pdf', '.webp'));
    await expect(link).toHaveAccessibleName(/in a new tab/);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    // Headless Chromium downloads PDFs before the new tab commits its URL.
    const [popup, response] = await Promise.all([
      page.waitForEvent('popup', { timeout: 5000 }),
      context.waitForEvent('response', { predicate: (res) => res.url() === base + href, timeout: 5000 }),
      index === 1 ? link.press('Enter') : link.locator('img').click(),
    ]);
    assert.equal(response.status(), 200);
    assert.equal(response.headers()['content-type'], 'application/pdf');
    await popup.close();
    assert.equal(page.url(), article);
  };
  await openPdf(0);
  assert.deepEqual(await events(), []);
  await page.evaluate(() => localStorage.setItem('eduardoac-analytics-preference', 'allow'));
  await page.reload();
  await page.waitForFunction(() => window.analyticsTagReady, null, { timeout: 5000 });
  const expected = [];
  for (const [index, version] of ['original', 'clear_and_concise', 'tailored'].entries()) {
    await openPdf(index);
    expected.push({ cv_version: version, send_to: 'G-YRHBYKPJHZ' });
    assert.deepEqual(await events(), expected);
  }
  await page.evaluate(() => localStorage.setItem('eduardoac-analytics-preference', 'decline'));
  await openPdf(2);
  assert.deepEqual(await events(), expected);
});

// Opens a page with an OS colour scheme and optional stored preference, and records
// illustration downloads, console problems and the variant painted at DOMContentLoaded.
async function open(browser, base, { scheme, stored, width = 1440, url = route }) {
  const context = await browser.newContext({ colorScheme: scheme, viewport: { width, height: 900 } });
  if (stored) await context.addInitScript(([key, value]) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(key, value);
      sessionStorage.setItem('seeded', '1');
    }
  }, [themeKey, stored]);
  await context.addInitScript(() => {
    window.__shifts = [];
    new PerformanceObserver((list) => window.__shifts.push(...list.getEntries().map((entry) => entry.value)))
      .observe({ type: 'layout-shift', buffered: true });
    document.addEventListener('DOMContentLoaded', () => {
      window.__firstPaintVariant = [...document.querySelectorAll('.snap-blog-themed-image img')]
        .filter((image) => getComputedStyle(image).display !== 'none')
        .map((image) => image.className.match(/theme-(light|dark)/)[1]);
    });
  });
  const page = await context.newPage();
  const downloads = [];
  const problems = [];
  page.on('response', (response) => {
    if (response.url().includes('/three-cs-original-')) downloads.push({ file: response.url().split('/').pop(), status: response.status() });
  });
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(base + url);
  return { context, page, downloads, problems };
}

async function shown(page) {
  const figure = page.locator('.snap-blog-themed-image');
  await figure.scrollIntoViewIfNeeded();
  const visible = page.getByRole('img', { name: alt });
  await expect(visible).toHaveCount(1);
  await expect.poll(() => visible.evaluate((image) => image.complete && image.naturalWidth > 0)).toBe(true);
  return visible.evaluate((image) => image.className.match(/theme-(light|dark)/)[1]);
}

const loaded = (downloads, theme) => downloads.filter(({ file }) => file.includes(`-${theme}-`));

function expectOnly(downloads, theme) {
  const other = theme === 'dark' ? 'light' : 'dark';
  assert.equal(loaded(downloads, theme).length, 1, `exactly one ${theme} variant download`);
  assert.equal(loaded(downloads, other).length, 0, `no ${other} variant download`);
  assert(downloads.every(({ status }) => status === 200));
}

const hydrationProblems = (problems) => problems.filter((text) => /hydrat|did not match|mismatch/i.test(text));

test('the Three Cs illustration follows the resolved theme in every scenario', async (t) => {
  const base = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());

  const cases = [
    { name: 'system light', scheme: 'light', expected: 'light' },
    { name: 'system dark', scheme: 'dark', expected: 'dark' },
    { name: 'manual light on dark OS', scheme: 'dark', stored: 'light', expected: 'light' },
    { name: 'manual dark on light OS', scheme: 'light', stored: 'dark', expected: 'dark' },
  ];

  for (const scenario of cases) {
    await t.test(scenario.name, async () => {
      const { context, page, downloads, problems } = await open(browser, base, scenario);
      assert.deepEqual(await page.evaluate(() => window.__firstPaintVariant), [scenario.expected], 'correct variant before hydration');
      assert.equal(await shown(page), scenario.expected);
      expectOnly(downloads, scenario.expected);
      assert.deepEqual(hydrationProblems(problems), []);
      await context.close();
    });
  }

  for (const [from, to] of [['light', 'dark'], ['dark', 'light']]) {
    await t.test(`${from} to ${to} toggle, then refresh`, async () => {
      const { context, page, downloads } = await open(browser, base, { scheme: from });
      assert.equal(await shown(page), from);
      const figure = page.locator('.snap-blog-themed-image');
      const before = await figure.boundingBox();
      await page.evaluate(() => { window.__shifts = []; });
      await page.getByRole('button', { name: new RegExp(`Switch to ${to} theme`) }).click();
      const after = await figure.boundingBox();
      assert.equal(Math.round(after.height), Math.round(before.height), 'space stays reserved before the new variant loads');
      assert.equal(await shown(page), to);
      assert.equal(await page.evaluate(() => window.__shifts.reduce((sum, value) => sum + value, 0)), 0, 'no layout shift');
      assert.equal(loaded(downloads, to).length, 1);

      downloads.length = 0;
      await page.reload();
      assert.equal(await page.evaluate((key) => localStorage.getItem(key), themeKey), to);
      assert.deepEqual(await page.evaluate(() => window.__firstPaintVariant), [to]);
      assert.equal(await shown(page), to);
      expectOnly(downloads, to);
      await context.close();
    });
  }

  await t.test('client-side navigation from the blog index', async () => {
    const { context, page, downloads, problems } = await open(browser, base, { scheme: 'light', stored: 'dark', url: '/blog' });
    await page.evaluate(() => { window.__sameDocument = true; });
    await page.locator(`a[href="${route}"]`).first().click();
    await page.waitForURL('**' + route);
    assert.equal(await page.evaluate(() => window.__sameDocument), true, 'navigation stayed in the document');
    assert.equal(await shown(page), 'dark');
    expectOnly(downloads, 'dark');
    assert.deepEqual(hydrationProblems(problems), []);
    await context.close();
  });

  await t.test('the static export serves every variant', async () => {
    const { context, page } = await open(browser, base, { scheme: 'light' });
    const sources = await page.locator('.snap-blog-themed-image img').evaluateAll((images) => images.flatMap((image) => [
      image.getAttribute('src'), ...image.getAttribute('srcset').split(', ').map((candidate) => candidate.split(' ')[0]),
    ]));
    for (const source of [...new Set(sources), `/images/blog/${slug}/three-cs-original-light.webp`, `/images/blog/${slug}/three-cs-original-dark.webp`]) {
      const response = await page.request.get(base + source);
      assert.equal(response.status(), 200, source);
      assert.equal(response.headers()['content-type'], 'image/webp', source);
    }
    await context.close();
  });

  await t.test('mobile readers can reach the last summary column without scrolling the page sideways', async () => {
    const { context, page } = await open(browser, base, { scheme: 'light', width: 375 });
    const summary = page.getByRole('region', { name: /Moment in the interview/ });
    await summary.focus();
    await summary.evaluate((region) => region.scrollIntoView({ block: 'start' }));
    for (let step = 0; step < 4; step++) await page.keyboard.press('ArrowRight');
    await expect(summary.getByRole('columnheader', { name: 'Connected' })).toBeInViewport({ ratio: 0.99 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await context.close();
  });

  await t.test('both themes keep one aligned, equally sized illustration at each viewport', async () => {
    if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
    for (const width of viewports) {
      const boxes = [];
      for (const scheme of ['light', 'dark']) {
        const { context, page } = await open(browser, base, { scheme, width });
        assert.equal(await shown(page), scheme);
        const metrics = await page.locator('.snap-blog-themed-image').evaluate((figure) => {
          const image = [...figure.querySelectorAll('img')].find((node) => getComputedStyle(node).display !== 'none');
          const content = figure.closest('.snap-markdown-content').getBoundingClientRect();
          const box = image.getBoundingClientRect();
          const style = getComputedStyle(image);
          return {
            width: box.width, height: box.height, ratio: box.width / box.height,
            centreOffset: Math.abs(box.left + box.width / 2 - (content.left + content.width / 2)),
            inside: box.left >= content.left - 0.5 && box.right <= content.right + 0.5,
            overflow: document.documentElement.scrollWidth > window.innerWidth,
            background: style.backgroundColor, border: style.borderTopWidth, filter: style.filter,
          };
        });
        assert(Math.abs(metrics.ratio - 1920 / 1308) < 0.01, `aspect ratio kept at ${width}px`);
        assert(metrics.centreOffset < 1 && metrics.inside && !metrics.overflow, `aligned without overflow at ${width}px`);
        assert.deepEqual([metrics.background, metrics.border, metrics.filter], ['rgba(0, 0, 0, 0)', '0px', 'none']);
        boxes.push(metrics);
        if (screenshotDir) {
          await page.evaluate(() => document.fonts.ready);
          await page.locator('.snap-blog-themed-image').locator('xpath=preceding::h2[1]').evaluate((heading) => heading.scrollIntoView({ block: 'start' }));
          // A scrolled lazy image can paint blank until it decodes again.
          await page.getByRole('img', { name: alt }).evaluate(async (image) => {
            await image.decode();
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          });
          await page.screenshot({ path: path.join(screenshotDir, `three-cs-${scheme}-${width}.png`), animations: 'disabled' });
        }
        await context.close();
      }
      assert.equal(Math.round(boxes[0].width), Math.round(boxes[1].width), `same width in both themes at ${width}px`);
      assert.equal(Math.round(boxes[0].height), Math.round(boxes[1].height), `same height in both themes at ${width}px`);
    }
  });
});

test('capped figures open their full source in an Expand dialog on wider screens', async (t) => {
  const base = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const article = base + '/blog/critical-path-principles-frontend-performance';

  await t.test('figures stay within 960px and Expand opens, resizes and closes the source', async () => {
    const { context, page, problems } = await open(browser, base, { scheme: 'light', url: '/blog/critical-path-principles-frontend-performance' });
    t.after(() => context.close());
    const widths = await page.locator('.snap-blog-narrow-image').evaluateAll((figures) => figures.map((figure) => figure.getBoundingClientRect().width));
    assert(widths.length > 0 && widths.every((width) => width <= 960.5), `figures capped at 960px: ${widths}`);

    const expand = page.getByRole('button', { name: 'Expand Figure 3' });
    await expect(expand).toBeVisible();
    await expand.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: /^Figure 3: / });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
    const image = dialog.locator('img');
    await expect(image).toHaveAttribute('src', '/images/blog/critical-path-principles-frontend-performance/critical-path-initialisation-sequence.webp');
    await expect.poll(() => image.evaluate((node) => node.complete && node.naturalWidth)).toBe(2600);
    const fitted = (await image.boundingBox()).width;
    assert(fitted > 960, `expanded figure is wider than the capped one: ${fitted}`);

    const actual = dialog.getByRole('button', { name: 'Actual size' });
    await actual.click();
    await expect(actual).toHaveAttribute('aria-pressed', 'true');
    assert.equal(Math.round((await image.boundingBox()).width), 2600);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(expand).toBeFocused();

    // The image opens the same dialog, which resets Actual size, and the backdrop closes it.
    await page.locator('.snap-blog-narrow-image').nth(2).locator('.snap-blog-image-layout-wide').click();
    await expect(dialog).toBeVisible();
    await expect(actual).toHaveAttribute('aria-pressed', 'false');
    await page.mouse.click(4, 4);
    await expect(dialog).toBeHidden();
    assert.deepEqual(problems, []);
  });

  await t.test('phones show the phone layout without Expand', async () => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    t.after(() => context.close());
    const page = await context.newPage();
    await page.goto(article);
    await expect(page.locator('.snap-blog-image-layout-narrow').first()).toBeVisible();
    await expect(page.locator('.snap-blog-image-expand').first()).toBeHidden();
  });
});
