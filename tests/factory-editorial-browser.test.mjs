import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium, expect } from '@playwright/test';
import axe from 'axe-core';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const root = '/projects/software-factory';
const reference = '/blog/from-release-candidates-to-continuous-deployment-player-cashier-journey';
const articles = fs.readdirSync(path.join(dist, root, 'learning'))
  .filter((file) => file.endsWith('.html'))
  .map((file) => file.slice(0, -5));

async function visit(page, route) {
  const response = await page.goto('http://factory-preview.test' + route);
  assert.equal(response.status(), 200, route);
  await page.evaluate(() => document.fonts.ready);
}

async function exportBrowser(t) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  return async (width, colorScheme) => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme, reducedMotion: 'reduce' });
    t.after(() => page.close().catch(() => {}));
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname !== 'factory-preview.test') return route.abort();
      const stem = path.join(dist, decodeURIComponent(url.pathname));
      if (!stem.startsWith(dist + path.sep)) return route.abort();
      const file = [stem, stem + '.html', path.join(stem, 'index.html')]
        .find((candidate) => fs.statSync(candidate, { throwIfNoEntry: false })?.isFile());
      return file ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'Missing' });
    });
    return page;
  };
}

test('overview exposes the verified four-root chart, exact period means and no page overflow', async (t) => {
  const newPage = await exportBrowser(t);
  for (const [width, theme] of [[1440, 'light'], [1440, 'dark'], [768, 'light'], [390, 'dark'], [320, 'light']]) {
    const page = await newPage(width, theme);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await visit(page, root);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    const chart = page.getByRole('article', { name: /Measured root tokens|Average tokens per execution/ });
    const svg = chart.getByRole('img');
    await expect(svg.locator('rect')).toHaveCount(4);
    await expect(svg).toHaveAccessibleName(/Preflight: 1,362,106.*Delivery: 14,581,819/);
    await chart.getByText('Exact values and accounting boundaries').click();
    await expect(chart.getByRole('row')).toHaveCount(5);
    await expect(chart.getByRole('cell', { name: 'Recovered native' })).toHaveCount(2);
    for (const [label, date] of [['Day', '2026-12-05'], ['Week', '2026-11-30'], ['Month', '2026-12-01']]) {
      const button = page.getByRole('button', { name: label, exact: true });
      await button.focus();
      await button.press('Enter');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(svg.locator('rect')).toHaveCount(1);
      await expect(page.getByRole('row', { name: new RegExp(date + '.*4/4.*17,374,525.*4,343,631.25') })).toBeVisible();
    }
    const reviewers = page.getByRole('article').filter({ hasText: 'Separately measured reviewer streams' });
    await expect(reviewers.getByRole('link')).toHaveCount(5);
    await page.addScriptTag({ content: axe.source });
    const serious = await page.evaluate(async () =>
      (await window.axe.run('main')).violations.filter(({ impact }) => ['critical', 'serious'].includes(impact)));
    assert.deepEqual(serious.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })), []);
    assert.deepEqual(errors, [], 'Overview should hydrate without errors');
    await page.close();
  }
});

const readingStyles = (page) => page.locator('article .snap-markdown-content > p').first().evaluate((element) => {
  const computed = getComputedStyle(element);
  return {
    width: element.getBoundingClientRect().width,
    fontFamily: computed.fontFamily,
    fontSize: computed.fontSize,
    lineHeight: computed.lineHeight,
    marginBlockEnd: computed.marginBlockEnd,
  };
});

test('factory articles reuse Blog cover, reading styles, TOC and canonical routes', async (t) => {
  const newPage = await exportBrowser(t);
  for (const [width, theme] of [[1440, 'light'], [1440, 'dark'], [390, 'light'], [390, 'dark']]) {
    const page = await newPage(width, theme);
    await visit(page, reference);
    const referenceStyle = await readingStyles(page);
    for (const slug of articles) {
      const route = root + '/learning/' + slug;
      await visit(page, route);
      assert.deepEqual(await readingStyles(page), referenceStyle);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://eduardoac.dev' + route);
      await expect(page.locator('h1')).toHaveCount(1);
      const cover = page.locator('article img[fetchpriority="high"]');
      await expect(cover).toHaveAttribute('alt', /\S/);
      await expect(cover).toHaveAttribute('width', /\d+/);
      assert.ok(await cover.evaluate(async (image) => { await image.decode(); return image.naturalWidth; }));
      const toc = page.getByLabel('Table of contents', { exact: true });
      await toc.locator('summary').click();
      if (theme === 'dark' && width === 390) {
        await page.addScriptTag({ content: axe.source });
        const violations = await page.evaluate(async () =>
          (await window.axe.run('section[aria-labelledby="blog-author-card-title"]', {
            runOnly: ['color-contrast'],
          })).violations.map(({ id }) => id));
        assert.deepEqual(violations, []);
      }
      for (const href of await toc.getByRole('link').evaluateAll((links) => links.map((link) => link.hash))) {
        await expect(page.locator(href)).toHaveCount(1);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    }
    await page.close();
  }
});


async function computed(locator, properties) {
  return locator.evaluate((element, names) => {
    const style = getComputedStyle(element);
    return names.map((name) => style.getPropertyValue(name));
  }, properties);
}

test('Learning and Improvements use Blog cards and the case study link inherits prose sizing', async (t) => {
  const newPage = await exportBrowser(t);
  const type = ['font-family', 'font-size', 'line-height', 'font-weight', 'letter-spacing'];
  const surface = ['background-color', 'border-color', 'border-radius', 'padding'];
  for (const width of [375, 768, 1440]) {
    for (const theme of ['light', 'dark']) {
      const page = await newPage(width, theme);
      await visit(page, '/blog');
      const blogCard = page.locator('.snap-card').filter({ has: page.getByRole('link', { name: 'Read article →' }) }).first();
      const expectedSurface = await computed(blogCard, surface);
      const expectedTitle = await computed(blogCard.getByRole('heading'), type);
      const expectedSummary = await computed(blogCard.locator('p'), type);
      const expectedAction = await computed(blogCard.getByRole('link', { name: 'Read article →' }), type);

      for (const section of ['learning', 'improvements']) {
        await visit(page, root + '/' + section);
        const card = page.locator('.snap-card').first();
        const heading = card.getByRole('heading');
        assert.deepEqual(await computed(card, surface), expectedSurface);
        assert.deepEqual(await computed(heading, type), expectedTitle);
        assert.deepEqual(await computed(card.locator('p').first(), type), expectedSummary);

        const action = card.getByRole('link', { name: section === 'learning' ? /^Read article:/ : /^Read improvement:/ });
        assert.deepEqual(await computed(action, type), expectedAction);
        const href = await action.getAttribute('href');
        await expect(card.locator('a[href="' + href + '"]')).toHaveCount(1);

        if (section === 'improvements') {
          const link = page.getByRole('link', { name: 'Read the measured feature case study' });
          const paragraph = page.locator('p').filter({ has: link });
          assert.deepEqual(await computed(link, ['font-size', 'line-height']), await computed(paragraph, ['font-size', 'line-height']));
          await expect(link).toHaveCSS('text-decoration-line', 'underline');
          await link.focus();
          await expect(link).toHaveCSS('outline-width', '2px');
          await link.press('Enter');
          await expect(page).toHaveURL('http://factory-preview.test' + root + '/learning/building-the-software-factory-with-the-software-factory');
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      }
      await page.close();
    }
  }
});
