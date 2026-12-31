import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium, expect } from '@playwright/test';
import axe from 'axe-core';
import { relationshipFixture } from '../fixtures/factory-analytics-ledger.mjs';
import { originalPrompt, publicAnalyticsFixture } from '../fixtures/factory-public-analytics-fixture.mjs';

const dist = fileURLToPath(new URL('../../dist', import.meta.url));
const root = '/projects/software-factory';
const archiveSnapshot = JSON.parse(fs.readFileSync(new URL('../../content/factory/archive-v1.json', import.meta.url), 'utf8'));
const primaryDays = archiveSnapshot.days.filter(({ lane }) => lane === 'root');
const primaryCoverage = primaryDays.reduce((totals, day) => ({
  count: totals.count + day.count,
  measured: totals.measured + day.measured,
  tokens: totals.tokens + day.tokens,
}), { count: 0, measured: 0, tokens: 0 });
const primaryTotal = new Intl.NumberFormat('en-GB').format(primaryCoverage.tokens);
function countWeeks(days) {
  return new Set(days.map(({ day }) => {
    const date = new Date(day + 'T00:00:00Z');
    date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
    return date.toISOString().slice(0, 10);
  })).size;
}
const measuredWeeks = countWeeks(primaryDays.filter(({ measured }) => measured > 0));
const archiveWeekCoverage = `${measuredWeeks} of ${countWeeks(primaryDays)} recorded periods have measured token totals.`;
const primaryAverage = new Intl.NumberFormat('en-GB', {
  notation: 'compact', maximumFractionDigits: 2,
}).format(primaryCoverage.tokens / primaryCoverage.measured).toUpperCase();
const reference = '/blog/from-release-candidates-to-continuous-deployment-player-cashier-journey';
const articles = fs.readdirSync(path.join(dist, root, 'learning'))
  .filter((file) => file.endsWith('.html'))
  .map((file) => file.slice(0, -5));

async function visit(page, route) {
  const response = await page.goto('http://factory-preview.test' + route);
  assert.equal(response.status(), 200, route);
  await page.evaluate(() => document.fonts.ready);
}

// The reference archive is what the routes show when no approved snapshot manifest is served.
const referenceArchive = () => new Map([['/factory-analytics/manifest.json', null]]);
const approvedSnapshot = fs.existsSync(path.join(dist, 'factory-analytics', 'manifest.json'));

async function exportBrowser(t, assets = new Map()) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  return async (width, colorScheme, javaScriptEnabled = true) => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme, reducedMotion: 'reduce', javaScriptEnabled });
    t.after(() => page.close().catch(() => {}));
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname !== 'factory-preview.test') return route.abort();
      const asset = assets.get(url.pathname);
      if (asset === null) return route.fulfill({ status: 404, body: 'Missing' });
      if (asset !== undefined) return route.fulfill({ contentType: 'application/json', body: asset });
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
  const newPage = await exportBrowser(t, referenceArchive());
  for (const [width, theme] of [[1440, 'light'], [1440, 'dark'], [768, 'light'], [390, 'dark'], [320, 'light']]) {
    const page = await newPage(width, theme);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await visit(page, root);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    const filters = page.getByRole('group', { name: 'Token chart filters' });
    const chart = page.getByRole('article').filter({ has: filters });
    const svg = chart.getByRole('img');
    const scope = filters.getByLabel('Scope');
    const period = filters.getByLabel('Group by');
    const metric = filters.getByLabel('Metric');
    await expect(scope).toHaveValue('archive');
    await expect(scope.getByRole('option', { name: 'Primary archive' })).toBeAttached();
    await expect(period).toHaveValue('week');
    await expect(period.getByRole('option', { name: 'Execution', exact: true })).toHaveCount(0);
    await expect(chart.getByText(`Recorded primary executions · ${primaryCoverage.measured}/${primaryCoverage.count} measured · UTC`)).toBeVisible();
    await expect(chart.getByRole('status')).toContainText(`Total: ${primaryTotal} tokens`);
    await expect(chart.getByRole('status')).toContainText(archiveWeekCoverage);
    await expect(svg.locator('rect')).toHaveCount(measuredWeeks);
    await expect(chart.locator('dl').getByText(primaryAverage, { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'The measured archive' })).toHaveCount(0);
    await scope.selectOption('history');
    await expect(svg).toHaveAccessibleName(/Published root prompt history/);
    await expect(svg.locator('rect')).toHaveCount(2);
    await scope.focus();
    await expect(scope).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(period).toBeFocused();
    await scope.selectOption('featured');
    await expect(scope).toHaveValue('featured');
    await period.selectOption('execution');
    await expect(period).toHaveValue('execution');
    await expect(metric).toBeDisabled();
    await expect(svg.locator('rect')).toHaveCount(4);
    await expect(svg).toHaveAccessibleName(/Preflight: 1,362,106.*Delivery: 14,581,819/);
    await chart.getByText('Exact values and accounting boundaries').click();
    await expect(chart.getByRole('row')).toHaveCount(5);
    await expect(chart.getByRole('cell', { name: 'Recovered native' })).toHaveCount(2);
    for (const [label, date] of [['day', '2026-12-05'], ['week', '2026-11-30'], ['month', '2026-12-01']]) {
      await period.selectOption(label);
      await expect(period).toHaveValue(label);
      await expect(svg.locator('rect')).toHaveCount(1);
      await expect(chart.getByRole('row', { name: new RegExp(date + '.*4/4.*17,374,525.*4,343,631.25') })).toBeVisible();
    }
    await metric.selectOption('total');
    await expect(metric).toHaveValue('total');
    await expect(svg).toHaveAccessibleName(/Total tokens.*17,374,525/);
    const reviewers = page.getByRole('article').filter({ hasText: 'Separately measured reviewer streams' });
    await expect(reviewers.getByRole('link')).toHaveCount(5);
    await page.addScriptTag({ content: axe.source });
    const violations = await page.evaluate(async () =>
      (await window.axe.run('main')).violations);
    assert.deepEqual(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })), []);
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
      const blogCard = page.locator('.snap-card').filter({ has: page.getByRole('link', { name: 'Read article', exact: true }) }).first();
      const expectedSurface = await computed(blogCard, surface);
      const expectedTitle = await computed(blogCard.getByRole('heading'), type);
      const expectedSummary = await computed(blogCard.locator('p'), type);
      const expectedAction = await computed(blogCard.getByRole('link', { name: 'Read article', exact: true }), type);

      for (const section of ['learning', 'improvements']) {
        await visit(page, root + '/' + section);
        const actionName = section === 'learning' ? /^Read article:/ : /^Read improvement:/;
        const card = page.getByRole('article').filter({ has: page.getByRole('link', { name: actionName }) }).first();
        const heading = card.getByRole('heading');
        assert.deepEqual(await computed(card, surface), expectedSurface);
        assert.deepEqual(await computed(heading, type), expectedTitle);
        assert.deepEqual(await computed(card.locator('p').first(), type), expectedSummary);

        const action = card.getByRole('link', { name: actionName });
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

test('overview and analytics preserve navigation, measurement scopes and filter states', async (t) => {
  const newPage = await exportBrowser(t);
  for (const width of [375, 768, 1440]) for (const theme of ['light', 'dark']) {
    const page = await newPage(width, theme);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const editorialType = ['font-family', 'font-size', 'font-weight', 'line-height', 'color'];
    const title = page.getByRole('heading', { level: 1 });
    const lead = page.locator('header h1 + p');
    await visit(page, '/blog');
    const titleStyle = await computed(title, editorialType);
    const leadStyle = await computed(lead, editorialType);
    await visit(page, root);
    assert.deepEqual(await computed(title, editorialType), titleStyle);
    assert.deepEqual(await computed(lead, editorialType), leadStyle);

    const nav = page.getByRole('navigation', { name: 'Software Factory', exact: true });
    await expect(nav.getByRole('link')).toHaveCount(7);
    await expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'location');
    const navStyle = await computed(nav.getByRole('link', { name: 'Learning' }), ['font-size', 'min-block-size']);
    const cover = page.locator('#case-study img');
    await expect(cover).toHaveAttribute('alt', /\S/);
    assert.ok(await cover.evaluate(async (image) => {
      image.loading = 'eager';
      await image.decode();
      return image.naturalWidth > 0;
    }));

    const analyticsLink = page.getByRole('link', { name: 'Explore the analytics', exact: true });
    await analyticsLink.focus();
    await analyticsLink.press('Enter');
    await expect(page).toHaveURL('http://factory-preview.test' + root + '#cost');
    const fullAnalyticsLink = page.getByRole('link', { name: 'Explore all analytics', exact: true });
    await fullAnalyticsLink.focus();
    await fullAnalyticsLink.press('Enter');
    await expect(page).toHaveURL('http://factory-preview.test' + root + '/analytics');
    assert.deepEqual(await computed(title, editorialType), titleStyle);
    assert.deepEqual(await computed(lead, editorialType), leadStyle);
    await expect(nav.getByRole('link', { name: 'Analytics' })).toHaveAttribute('aria-current', 'location');
    assert.deepEqual(await computed(nav.getByRole('link', { name: 'Learning' }), ['font-size', 'min-block-size']), navStyle);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);

    const efficiency = page.locator('section[aria-labelledby="return"] p').first();
    for (const link of await efficiency.getByRole('link').all()) {
      assert.deepEqual(await computed(link, ['font-size', 'line-height']), await computed(efficiency, ['font-size', 'line-height']));
      await link.focus();
      await expect(link).toHaveCSS('outline-width', '2px');
    }

    const original = page.getByRole('table', { name: 'Root usage for the original delivery' });
    await expect(original.getByRole('row', { name: /Measured root subtotal.*17,374,525/ })).toBeAttached();
    const composition = page.getByRole('table', { name: 'What the measured root subtotal includes' });
    await expect(composition.getByRole('rowheader', { name: 'Reasoning included in output' })).toBeAttached();
    await expect(page.getByRole('table', { name: 'Separately measured reviewer streams' })).toBeAttached();

    const filter = page.getByRole('group', { name: 'Filter history' });
    const entity = filter.getByLabel('Entity');
    const reviewer = await entity.locator('option').filter({ hasText: /^Engineering quality reviewer$/i }).first().getAttribute('value');
    assert.ok(reviewer);
    await entity.selectOption(reviewer);
    await filter.getByLabel('Group by').selectOption('month');
    await expect(page).toHaveURL(/period=month/);
    await filter.getByLabel('Metric').selectOption('estimate');
    const result = page.locator('section[aria-labelledby="cost"]').getByRole('status');
    await expect(result).toContainText('unavailable');
    await filter.getByLabel('From (UTC)').fill('2099-01-01');
    await expect(result).toContainText(/0 measured of 0/);
    assert.deepEqual(errors, [], 'Overview and Analytics should hydrate without errors');
    await page.close();
  }
});

test('Factory capability directories use the Blog archive roles and retain every profile link', async (t) => {
  const newPage = await exportBrowser(t);
  const roles = ['font-family', 'font-size', 'line-height', 'font-weight', 'color'];
  const surface = ['background-color', 'border-color', 'border-radius', 'padding'];
  for (const width of [375, 768, 1440]) for (const theme of ['light', 'dark']) {
    const page = await newPage(width, theme);
    const heading = page.getByRole('heading', { level: 1 });
    const lead = page.locator('header h1 + p');
    await visit(page, '/blog');
    const titleStyle = await computed(heading, roles);
    const leadStyle = await computed(lead, roles);
    const blogCard = page.locator('.snap-card').filter({ has: page.getByRole('link', { name: 'Explore topic' }) }).first();
    const cardStyle = await computed(blogCard, [...surface, 'background-image']);
    const cardTitle = await computed(blogCard.getByRole('heading'), roles);
    const cardLead = await computed(blogCard.locator('p'), roles);
    const cardAction = await computed(blogCard.getByRole('link'), roles);

    for (const kind of ['agents', 'skills', 'tools']) {
      await visit(page, root + '/' + kind);
      assert.deepEqual(await computed(heading, roles), titleStyle);
      assert.deepEqual(await computed(lead, roles), leadStyle);
      const actionName = new RegExp('^Explore ' + kind.slice(0, -1) + ':');
      const links = page.getByRole('link', { name: actionName });
      const targets = await links.evaluateAll((anchors) => anchors.map((anchor) => anchor.pathname));
      const published = fs.readdirSync(path.join(dist, root, kind)).filter((file) => file.endsWith('.html'))
        .map((file) => root + '/' + kind + '/' + file.slice(0, -5)).sort();
      assert.ok(published.length);
      assert.deepEqual(targets.slice().sort(), published);
      const capability = page.getByRole('article').filter({ has: links }).first();
      assert.deepEqual(await computed(capability, [...surface, 'background-image']), cardStyle);
      assert.deepEqual(await computed(capability.getByRole('heading'), roles), cardTitle);
      assert.deepEqual(await computed(capability.locator('p'), roles), cardLead);
      assert.deepEqual(await computed(capability.getByRole('link'), roles), cardAction);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    }
    await page.close();
  }
});

test('Factory evidence details preserve scope, unknown counters and keyboard navigation', async (t) => {
  const newPage = await exportBrowser(t);
  const receipt = 'factory-evolution-hook-verification';
  const telemetry = JSON.parse(fs.readFileSync(path.join(dist, root, 'executions', receipt, 'telemetry.json'), 'utf8'));
  const usage = telemetry.streams.find(({ parent }) => parent === null).usage;
  const number = new Intl.NumberFormat('en-GB');
  for (const [width, theme] of [[375, 'dark'], [768, 'light'], [1440, 'dark']]) {
    const page = await newPage(width, theme);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await visit(page, root + '/agents/design-style-reviewer');
    await expect(page.getByText('Not measured', { exact: true })).toBeVisible();
    const back = page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Agents', exact: true });
    await back.focus();
    await expect(back).toHaveCSS('outline-width', '2px');
    await back.press('Enter');
    await expect(page).toHaveURL('http://factory-preview.test' + root + '/agents');

    await visit(page, root + '/tools/shell#cost');
    await expect(page.locator('#cost')).toBeVisible();
    const history = page.getByRole('region', { name: 'Observed execution evidence' });
    await history.getByLabel('Group by').selectOption('day');
    await expect(page).toHaveURL(/period=day.*#cost/);
    await expect(history.getByRole('status')).toContainText('unavailable');

    await visit(page, root + '/executions/' + receipt);
    const table = page.getByRole('table', { name: 'Token composition' });
    await expect(table.getByRole('row', { name: 'Total tokens ' + number.format(usage.total_tokens) })).toBeAttached();
    await expect(table.getByRole('row', { name: 'Uncached input ' + number.format(usage.input_tokens - usage.cached_input_tokens) })).toBeAttached();
    await expect(page.getByRole('link', { name: 'Download prompt telemetry JSON' })).toHaveAttribute('href', root + '/executions/' + receipt + '/telemetry.json');
    await expect(page.getByRole('table', { name: 'Unique observed model requests' })).toBeAttached();

    await visit(page, root + '/executions/speaking-ecosystem-stream-1#boundary');
    await expect(page.locator('#boundary')).toBeAttached();
    await expect(page.getByText('This published historical window retains its original scope.', { exact: false })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download prompt telemetry JSON' })).toHaveCount(0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

test('published execution breakdown preserves exact totals and exposes bounded controls to keyboard users', async (t) => {
  const newPage = await exportBrowser(t);
  for (const theme of ['light', 'dark']) {
    const page = await newPage(375, theme);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await visit(page, root + '/executions/factory-evolution-hook-verification');
    const breakdown = page.getByRole('region', { name: 'Execution breakdown' });
    const summary = breakdown.locator('summary').first();
    await expect(summary).toContainText('676,914');
    await expect(summary).toContainText('Stream subtotal');
    await expect(breakdown).toContainText('Adding those rows again would count the same requests twice.');
    await summary.focus();
    await summary.press('Enter');
    await expect(summary.locator('..')).not.toHaveAttribute('open', '');
    await summary.press('Enter');
    const toggle = breakdown.getByRole('button', { name: 'Show share of root' });
    await toggle.focus();
    await toggle.press('Space');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(summary).toContainText('100%');
    await expect(breakdown.getByText('Unallocated requests', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download prompt telemetry JSON' })).toBeVisible();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await page.addScriptTag({ content: axe.source });
    const violations = await page.evaluate(async () =>
      (await window.axe.run('section[aria-labelledby=breakdown]')).violations.map(({ id }) => id));
    assert.deepEqual(violations, []);
    await visit(page, root + '/executions/seo-migration-launch');
    await expect(page.getByRole('region', { name: 'Execution breakdown' }).getByRole('button', { name: 'Show share of root' })).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Execution breakdown' }).locator('summary').first()).toContainText('Unavailable');
    await visit(page, root + '/executions/seo-verified-stream-1');
    await expect(page.getByRole('region', { name: 'Execution breakdown' })).toContainText('historical window');
    assert.deepEqual(errors, []);
  }
});

test('execution breakdown keeps published evidence accessible without JavaScript', async (t) => {
  const newPage = await exportBrowser(t);
  const page = await newPage(375, 'light', false);
  const response = await page.goto('http://factory-preview.test' + root + '/executions/factory-evolution-hook-verification');
  assert.equal(response.status(), 200);
  const breakdown = page.getByRole('region', { name: 'Execution breakdown' });
  await expect(breakdown.getByText(/Published owner subtotal 676,914 tokens/)).toBeVisible();
  await expect(breakdown.locator('[data-interactive-breakdown]')).toBeHidden();
  const evidence = breakdown.getByRole('link', { name: 'Read the published stream and request tables' });
  await expect(evidence).toHaveAttribute('href', '#participants');
  await expect(page.locator('#participants')).toBeVisible();
});

test('prompt catalogue filters exact entries and preserves an explicit empty state', async (t) => {
  const newPage = await exportBrowser(t);
  const page = await newPage(375, 'dark');
  await visit(page, root + '/analytics');
  const catalogue = page.getByRole('group', { name: 'Filter published prompts' });
  await catalogue.getByRole('searchbox', { name: 'Execution' }).fill('SEO migration');
  await expect(page.getByRole('link', { name: /migration.*launch|launch.*migration/i }).first()).toBeVisible();
  await catalogue.getByRole('searchbox', { name: 'Execution' }).fill('does-not-exist');
  await expect(page.getByText('No published prompts match the filters.')).toBeVisible();
  await catalogue.getByRole('searchbox', { name: 'Execution' }).fill('');
  await catalogue.getByLabel('Cutoff from (UTC)').fill('2099-01-01');
  await expect(page.getByText('No published prompts match the filters.')).toBeVisible();
  await catalogue.getByLabel('Cutoff from (UTC)').fill('');
  await expect(page.getByRole('link', { name: /Automatic hook verification/ }).first()).toBeVisible();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
});

test('catalogue controls meet boundary contrast and retain keyboard focus in both themes', async (t) => {
  const newPage = await exportBrowser(t);
  for (const width of [320, 375, 768, 1440]) for (const theme of ['light', 'dark']) {
    const page = await newPage(width, theme);
    await visit(page, root + '/analytics');
    const catalogue = page.getByRole('group', { name: 'Filter published prompts' });
    const controls = catalogue.locator('input, select');
    const measurements = await controls.evaluateAll(elements => {
      const channels = color => color.match(/[\d.]+/g).map(Number);
      function luminance(rgb) {
        return rgb.map(value => value / 255)
          .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
          .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
      }
      return elements.map(element => {
        const style = getComputedStyle(element);
        const fill = channels(style.backgroundColor);
        // The surrounding page gradient uses the base and alternate surface tokens.
        const alternate = style.getPropertyValue('--site-page-background-alt').trim()
          .slice(1).match(/[\da-f]{2}/gi).map(value => Number.parseInt(value, 16));
        const [red, green, blue, alpha = 1] = channels(style.borderTopColor);
        const border = luminance([red, green, blue].map((channel, index) => channel * alpha + fill[index] * (1 - alpha)));
        const backgrounds = [fill, alternate].map(luminance);
        return backgrounds.map(color => (Math.max(color, border) + 0.05) / (Math.min(color, border) + 0.05));
      });
    });
    assert.equal(measurements.length, 5);
    for (const ratios of measurements) assert(ratios.every(ratio => ratio >= 3), String(ratios));
    const search = catalogue.getByRole('searchbox', { name: 'Execution' });
    await search.focus();
    await expect(search).toHaveCSS('outline-width', '2px');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await page.close();
  }
});

test('capability histories preserve unknown measurements and filter published execution links by UTC cutoff', async (t) => {
  const newPage = await exportBrowser(t);
  for (const [width, theme] of [[375, 'light'], [768, 'dark'], [1440, 'light']]) {
    const page = await newPage(width, theme);
    await visit(page, root + '/tools/shell');
    const history = page.getByRole('region', { name: 'Published capability history' });
    const filter = history.getByRole('group', { name: 'Filter capability history' });
    const link = history.getByRole('link', { name: 'Automatic hook verification' }).first();
    await expect(link).toHaveAttribute('href', root + '/executions/factory-evolution-hook-verification#breakdown');
    await expect(history.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Automatic hook verification' }) }).first()).toContainText('Not measured');
    await expect(history.getByText('10 of 112 known outcomes')).toBeVisible();
    await filter.getByLabel('Cutoff from (UTC)').fill('2099-01-01');
    await expect(history.getByRole('status')).toContainText('No published execution evidence');
    await expect(link).toHaveCount(0);
    await filter.getByLabel('Cutoff from (UTC)').fill('2026-12-05');
    await filter.getByLabel('Cutoff through (UTC)').fill('2026-12-05');
    await expect(link).toBeVisible();
    await link.focus();
    await link.press('Enter');
    await expect(page.locator('#breakdown')).toBeVisible();
    await visit(page, root + '/agents/design-style-reviewer');
    await expect(page.getByRole('region', { name: 'Published capability history' })).toContainText('No published breakdown identifies');
    await visit(page, root + '/skills/software-factory');
    await expect(page.getByRole('region', { name: 'Published capability history' })).toContainText('no separate measure');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await page.close();
  }
});

test('efficiency evidence keeps shared investment, quality and missing comparisons distinct', async (t) => {
  const newPage = await exportBrowser(t);
  for (const [width, theme] of [[375, 'light'], [768, 'dark'], [1440, 'light']]) {
    const page = await newPage(width, theme);
    await visit(page, root + '/improvements');
    const evidence = page.getByRole('region', { name: 'Self-improvement efficiency' });
    await expect(evidence).toContainText('2,792,706 reconciled tokens');
    await expect(evidence).toContainText('2,671,104 cached and 101,901 uncached input tokens');
    await expect(evidence).toContainText('97.5/100');
    await expect(evidence).toContainText('This is shared preflight investment, not the cost of any individual improvement.');
    const caseLink = evidence.getByRole('link', { name: 'Read the measured feature case study' });
    const savings = evidence.locator('p').filter({ has: page.getByRole('link', { name: 'Read the measured feature case study' }) });
    await expect(savings).toContainText('Savings and break-even have not been established.');
    assert.deepEqual(await computed(caseLink, ['font-size', 'line-height']), await computed(savings, ['font-size', 'line-height']));
    await expect(evidence).toContainText('Comparable usage per accepted task remains unavailable.');
    await expect(evidence.locator('svg, canvas')).toHaveCount(0);
    const changes = evidence.getByRole('link', { name: 'Browse engineering changes' });
    await expect(changes).toHaveAttribute('href', '#engineering-changes');
    await changes.focus();
    await changes.press('Enter');
    await expect(page).toHaveURL(/improvements#engineering-changes$/);
    const conditions = evidence.locator('summary');
    await conditions.focus();
    await expect(conditions).toHaveCSS('outline-width', '2px');
    await conditions.press('Enter');
    await expect(evidence.getByText(/I include failed attempts/)).toBeVisible();
    await visit(page, root + '/improvements/prove-capture-in-the-actual-checkout');
    await expect(page.getByRole('heading', { name: 'What I can reuse' })).toBeVisible();
    await expect(page.getByText(/capability registry version 1.1.0/)).toBeVisible();
    await page.getByRole('link', { name: /See the comparison criteria/ }).press('Enter');
    await expect(page).toHaveURL(/improvements#efficiency$/);
    await visit(page, root + '/analytics');
    await expect(page.getByRole('link', { name: 'Read the comparison criteria and published limits' }))
      .toHaveAttribute('href', root + '/improvements#efficiency');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await page.close();
  }
  const withoutJavaScript = await newPage(375, 'light', false);
  const response = await withoutJavaScript.goto('http://factory-preview.test' + root + '/improvements#efficiency');
  assert.equal(response.status(), 200);
  const evidence = withoutJavaScript.getByRole('region', { name: 'Self-improvement efficiency' });
  await evidence.locator('summary').click();
  await expect(evidence.getByText(/I include failed attempts/)).toBeVisible();
  await expect(evidence.getByRole('link', { name: 'Read the measured feature case study' })).toBeVisible();
});

test('recovered history preserves stable panel width, keyboard controls and a readable exact-value alternative', async (t) => {
  const newPage = await exportBrowser(t, referenceArchive());
  for (const width of [375, 390, 768, 1024, 1440]) {
    const page = await newPage(width, width === 390 || width === 1024 ? 'dark' : 'light');
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await visit(page, root + '/analytics');
    const nav = page.getByRole('navigation', { name: 'Software Factory', exact: true });
    for (const link of await nav.getByRole('link').all()) {
      const box = await link.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width);
    }
    const archive = page.getByRole('region', { name: 'The measured archive' });
    const metricValue = archive.getByText(primaryTotal, { exact: true });
    await expect(metricValue).toBeVisible();
    assert.equal(await metricValue.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getClientRects().length;
    }), 1);
    const chart = page.getByRole('region', { name: 'Historical consumption' }).locator('[data-archive-trend]');
    await expect(chart.getByRole('status')).toContainText(`${primaryTotal} observed tokens`);
    await expect(chart.getByRole('status')).toContainText(archiveWeekCoverage);
    const initialWidth = (await chart.boundingBox()).width;
    const scope = chart.getByLabel('Scope');
    const period = chart.getByLabel('Group by');
    const measure = chart.getByLabel('Measure');
    await scope.focus();
    await page.keyboard.press('Tab');
    await expect(period).toBeFocused();
    assert.notEqual(await period.evaluate((element) => getComputedStyle(element).outlineStyle), 'none');
    await scope.selectOption('delegate');
    await period.selectOption('day');
    await measure.selectOption('count');
    await chart.getByLabel('Cumulative').check();
    await chart.getByText('Exact values and coverage').click();
    await expect(chart.getByRole('table')).toBeVisible();
    assert.ok(await chart.getByRole('row').count() > 3);
    await measure.selectOption('tokens');
    await expect(chart.getByRole('status')).toContainText('observed tokens');
    await scope.selectOption('root:gpt-6.2-sol');
    await expect(chart.getByText('Cumulative Observed tokens · Primary · gpt-6.2-sol')).toBeVisible();
    const workflows = page.getByRole('region', { name: 'Consumption by workflow' });
    await workflows.getByText('Compare measured workflows').click();
    await expect(workflows.getByRole('table', { name: 'Primary usage by workflow, ordered by observed tokens' })).toBeVisible();
    await chart.getByLabel('From (UTC)').fill('2027-01-01');
    await chart.getByLabel('Through (UTC)').fill('2026-01-01');
    await expect(chart.getByRole('status')).toHaveText('No measured values for these filters.');
    await expect(chart.getByRole('table')).toHaveCount(0);
    assert.equal((await chart.boundingBox()).width, initialWidth);
    assert.deepEqual(errors, [], 'Archive chart hydrates without locale-dependent text changes');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await page.close();
  }
});

test('O03–O12/O17: public analytics renders independent datasets through the existing routes', async (t) => {
  const assets = publicAnalyticsFixture();
  const newPage = await exportBrowser(t, assets);
  for (const width of [375, 768, 1440]) {
    for (const theme of ['light', 'dark']) {
      const page = await newPage(width, theme);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const visitUnclipped = async (route) => {
        await visit(page, route);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, route);
      };
      const screenshotFolder = process.env.FACTORY_ANALYTICS_SCREENSHOTS;
      const capture = async (section) => {
        for (const disclosure of await page.locator('main details').all()) {
          if (await disclosure.locator(':scope > summary').textContent() === 'Exact values and coverage') {
            await disclosure.evaluate(node => { node.open = true; });
          }
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, section);
        await page.addScriptTag({ content: axe.source });
        const violations = await page.evaluate(async () =>
          (await window.axe.run('main')).violations);
        assert.deepEqual(violations.map(({ id }) => id), [], section + ' at ' + width + ' ' + theme);
        if (screenshotFolder) await page.screenshot({ path: path.join(screenshotFolder, section + '-' + width + '-' + theme + '.png'), fullPage: true });
      };
      await visitUnclipped(root);
      const average = page.getByRole('region', { name: 'Average tokens per measured prompt', exact: true });
      await expect(average.getByText('3 of 4 tracked prompts', { exact: false }).first()).toBeVisible();
      await expect(page.getByRole('link', { name: 'Engineering quality reviewer', exact: true }).first()).toBeVisible();
      await expect(page.getByText('80 unallocated tokens', { exact: false }).first()).toBeVisible();
      await capture('overview');
      await visitUnclipped(root + '/analytics');
      const history = page.getByRole('region', { name: 'Historical consumption', exact: true });
      const model = history.getByLabel('Model');
      await expect(model).toBeVisible();
      const chart = history.getByRole('figure').filter({ visible: true });
      await expect(chart.getByText('Mean tokens by week', { exact: true })).toBeVisible();
      const plotBefore = await chart.evaluate(node => node.getBoundingClientRect().top - node.parentElement.getBoundingClientRect().top);
      await model.selectOption('codex:example-b');
      await expect(history.getByText('1 of 1 measured', { exact: false }).first()).toBeVisible();
      const cost = history.getByRole('combobox', { name: 'Measure', exact: true });
      await cost.selectOption('estimatedCost');
      await expect(history.getByText('No measured values', { exact: false }).first()).toBeVisible();
      const plotAfter = await chart.evaluate(node => node.getBoundingClientRect().top - node.parentElement.getBoundingClientRect().top);
      assert.ok(Math.abs(plotBefore - plotAfter) <= 2, 'Stable plot position at ' + width + ' ' + theme + ': ' + plotBefore + ' / ' + plotAfter);
      await model.selectOption('codex:example-a');
      await expect(history.getByText('0.3 USD in the latest measured period', { exact: false }).first()).toBeVisible();
      await expect(page.getByText('There is insufficient reviewed execution evidence', { exact: false })).toBeVisible();
      await capture('analytics');
      await page.getByRole('link', { name: 'Fixture launch prompt', exact: true }).click();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      await expect(page.getByText('Original first-run prompt', { exact: true })).toBeVisible();
      assert.equal(await page.locator('pre').filter({ hasText: '<literal>' }).first().textContent(), originalPrompt);
      await expect(page.getByRole('heading', { name: 'Direct orchestration' })).toBeVisible();
      await expect(page.getByText('Published workflow snapshot through', { exact: false })).toBeVisible();
      await expect(page.getByText('Historical rate card', { exact: false }).first()).toBeVisible();
      const direct = page.getByRole('region', { name: 'Direct orchestration' });
      await expect(direct.getByText('Software Factory')).toBeVisible();
      const delegates = page.getByRole('region', { name: 'Delegated agents' });
      await expect(delegates.getByText('80 exclusive tokens', { exact: false })).toBeVisible();
      await expect(delegates.getByText('40 exclusive tokens', { exact: false })).toBeVisible();
      const skillSummary = page.getByRole('region', { name: 'Skill summary' });
      await expect(skillSummary.getByText('3 invocations', { exact: false })).toBeVisible();
      const toolSummary = page.getByRole('region', { name: 'Tool summary' });
      await expect(toolSummary.getByText('2 invocations', { exact: false })).toBeVisible();
      const reconciliation = page.getByRole('region', { name: 'Token and cost reconciliation' });
      await expect(reconciliation.getByText('300 observed tokens', { exact: false })).toBeVisible();
      await expect(reconciliation.getByText('220 exclusively attributed tokens', { exact: false })).toBeVisible();
      await expect(reconciliation.getByText('80 unallocated tokens', { exact: false })).toBeVisible();
      await expect(reconciliation.getByText('0.22 USD', { exact: true })).toBeVisible();
      await expect(reconciliation.getByText('0.08 USD', { exact: true })).toBeVisible();
      await capture('prompt');
      for (const [kind, slug] of [['agents', 'engineering-quality-reviewer'], ['skills', 'software-factory'], ['tools', 'shell']]) {
        await visitUnclipped(root + '/' + kind);
        // Directory cards stay lean: invocations and measured tokens only. The detail page holds the rest.
        await expect(page.getByText((kind === 'skills' ? '3' : '2') + ' invocations', { exact: false }).first()).toBeVisible();
        await expect(page.getByText('Configured, with no recorded invocations in this period.', { exact: false }).first()).toBeVisible();
        for (const detail of [/distinct prompt/, /UTC coverage/, /Estimated cost/, /unavailable/i, /Version \d/])
          await expect(page.locator('main').getByText(detail)).toHaveCount(0);
        await capture(kind + '-catalogue');
        await visitUnclipped(root + '/' + kind + '/' + slug);
        const recorded = page.getByRole('region', { name: 'Recorded activity' });
        await expect(recorded.locator('div').filter({ has: page.getByText('Distinct prompts', { exact: true }) }).locator('dd')).toHaveText('1');
        if (kind === 'agents') await expect(recorded.locator('div').filter({ has: page.getByText('Estimated cost', { exact: true }) }).locator('dd')).toHaveText('0.12 USD');
        await expect(page.getByRole('heading', { name: 'Activity over time' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Consumption over time' })).toBeVisible();
        await expect(page.getByText('Cost unavailable', { exact: false }).first()).toBeVisible();
        const links = kind === 'agents' ? ['skills/software-factory', 'tools/shell']
          : kind === 'skills' ? ['agents/engineering-quality-reviewer', 'tools/shell']
          : ['agents/engineering-quality-reviewer', 'skills/software-factory'];
        for (const link of links) await expect(page.locator('main a[href="' + root + '/' + link + '"]').first()).toBeVisible();
        await capture(kind + '-detail');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      }
      assert.deepEqual(errors, []);
    }
  }
});

test('O20: an unavailable content-addressed asset retains a readable public route', async (t) => {
  const assets = publicAnalyticsFixture();
  const manifest = JSON.parse(assets.get('/factory-analytics/manifest.json'));
  assets.delete('/factory-analytics/' + manifest.datasets['analytics/historical-consumption.json'].file);
  const newPage = await exportBrowser(t, assets);
  const page = await newPage(375, 'light');
  await visit(page, root + '/analytics');
  const history = page.getByRole('region', { name: 'Historical consumption', exact: true });
  await expect(history.getByText(/historical consumption data unavailable/i)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Published prompt telemetry' })).toBeVisible();
});

test('O09/O20: a missing capability cost asset does not remove the independent activity dataset', async (t) => {
  const assets = publicAnalyticsFixture();
  const manifest = JSON.parse(assets.get('/factory-analytics/manifest.json'));
  const logical = 'agents/engineering-quality-reviewer/cost.json';
  assets.delete('/factory-analytics/' + manifest.datasets[logical].file);
  const newPage = await exportBrowser(t, assets);
  const page = await newPage(768, 'dark');
  await visit(page, root + '/agents/engineering-quality-reviewer');
  const cost = page.getByRole('region', { name: 'Consumption over time' });
  await expect(cost.getByText(/consumption over time data unavailable/i)).toBeVisible();
  const activity = page.getByRole('region', { name: 'Activity over time' });
  await expect(activity.getByText('2 invocations', { exact: false }).first()).toBeVisible();
});

test('O17: exact analytics values keep headers and UTC dates intact in a local scroll region', async (t) => {
  const newPage = await exportBrowser(t, publicAnalyticsFixture());
  for (const width of [320, 375]) for (const theme of ['light', 'dark']) {
    const page = await newPage(width, theme);
    await visit(page, root);
    const average = page.getByRole('region', { name: 'Average tokens per measured prompt' });
    await average.getByText('Exact values and coverage', { exact: true }).click();
    const table = average.getByRole('region', { name: 'Mean tokens exact values' });
    const metrics = await table.evaluate(node => ({
      scroll: node.scrollWidth - node.clientWidth,
      pageOverflow: document.documentElement.scrollWidth - innerWidth,
      headerWrap: getComputedStyle(node.querySelector('thead th')).whiteSpace,
      dateWrap: getComputedStyle(node.querySelector('tbody time')).whiteSpace,
    }));
    assert.ok(metrics.scroll > 0);
    assert.equal(metrics.pageOverflow, 0);
    assert.equal(metrics.headerWrap, 'nowrap');
    assert.equal(metrics.dateWrap, 'nowrap');
    await table.focus();
    await expect(table).toBeFocused();
  }
});

// Every page that reads the static analytics snapshot, checked against the committed real snapshot.
const snapshotRoutes = [root, root + '/analytics', root + '/executions/factory-evolution-hook-verification',
  root + '/agents', root + '/agents/evidence-scout', root + '/skills', root + '/skills/software-factory',
  root + '/tools', root + '/tools/shell'];

test('O03: the approved Overview reconciles mean, observed total and coverage', async (t) => {
  const directory = path.join(dist, 'factory-analytics');
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
  const file = manifest.datasets['overview/average-tokens.json'].file;
  const { payload } = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8'));
  const format = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
  const newPage = await exportBrowser(t);
  const page = await newPage(768, 'light');
  await visit(page, root);
  const average = page.getByRole('region', { name: 'Average tokens per measured prompt', exact: true });
  const measured = format.format(payload.totalMeasuredPromptCount);
  const tracked = format.format(payload.totalTrackedPromptCount);
  await expect(average.getByText(`${measured} of ${tracked} tracked prompts have measured tokens.`)).toBeVisible();
  const group = average.getByRole('group', { name: 'Filter the chart' }).getByRole('combobox', { name: 'Group by' });
  await expect(group).toHaveValue('week');
  await average.getByText('Exact values and coverage', { exact: true }).click();
  for (const period of ['day', 'week', 'month']) {
    await group.selectOption(period);
    const bucket = payload.periods[period].find(row =>
      row.tokenSum > 0 && row.measuredPromptCount > 0 && row.measuredPromptCount < row.trackedPromptCount);
    assert.ok(bucket, period + ' has a partially measured cohort');
    const row = average.getByRole('row', { name: new RegExp('^' + bucket.bucketStartUtc.slice(0, 10)) });
    await expect(row).toBeVisible();
    assert.deepEqual(await row.getByRole('cell').allTextContents(), [
      format.format(bucket.tokenSum / bucket.measuredPromptCount) + ' tokens',
      format.format(bucket.tokenSum) + ' tokens',
      format.format(bucket.measuredPromptCount),
      format.format(bucket.trackedPromptCount),
    ]);
  }
});

test('R03: generated relationship links remain reciprocal on the static routes', async (t) => {
  const target = relationshipFixture(t);
  const manifest = fs.readFileSync(path.join(target, 'manifest.json'), 'utf8');
  const assets = new Map([['/factory-analytics/manifest.json', manifest]]);
  for (const { file } of Object.values(JSON.parse(manifest).datasets)) {
    assets.set('/factory-analytics/' + file, fs.readFileSync(path.join(target, file), 'utf8'));
  }
  const newPage = await exportBrowser(t, assets);
  const page = await newPage(375, 'dark');
  await visit(page, root + '/agents/engineering-quality-reviewer');
  const skills = page.getByRole('region', { name: 'Observed skills' });
  await expect(skills.getByText(/Direct invocation from this capability/)).toBeVisible();
  await skills.getByRole('link', { name: 'Software Factory' }).click();
  const agents = page.getByRole('region', { name: 'Observed agents' });
  await expect(agents.getByText(/Direct invocation to this capability/)).toBeVisible();
  await expect(agents.getByRole('link', { name: 'Engineering quality reviewer' })).toHaveAttribute('href', root + '/agents/engineering-quality-reviewer');
  const tools = page.getByRole('region', { name: 'Observed tools' });
  await expect(tools.getByText(/4 invocations.*2 distinct prompts.*Co-occurrence/)).toBeVisible();
  await tools.getByRole('link', { name: 'Shell' }).click();
  await expect(page.getByRole('region', { name: 'Observed agents' }).getByText(/Delegated invocation to this capability/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Observed skills' }).getByRole('link', { name: 'Software Factory' })).toBeVisible();
});

test('R02: actual Analytics filters classified cohorts and separates observed differences from recurring savings', async (t) => {
  const newPage = await exportBrowser(t);
  const page = await newPage(768, 'light');
  await visit(page, root + '/analytics');
  const classification = page.getByRole('region', { name: 'Prompt classification', exact: true });
  await classification.getByRole('combobox', { name: 'Dimension' }).selectOption('domain');
  await classification.getByRole('combobox', { name: 'Cohort' }).selectOption({ label: 'Factory' });
  await expect(classification.getByText(/Domain: Factory · .* tracked prompts · .* measured/)).toBeVisible();
  await expect(classification.getByRole('figure', { name: 'Mean tokens by week' })).toBeVisible();
  await classification.getByRole('combobox', { name: 'Dimension' }).selectOption('model');
  await classification.getByRole('combobox', { name: 'Cohort' }).selectOption({ label: 'Gpt-6-luna (Codex)' });
  await expect(classification.getByText(/Model: Gpt-6-luna \(Codex\)/)).toBeVisible();
  await classification.getByRole('combobox', { name: 'Cohort' }).selectOption({ label: 'Unknown' });
  await classification.getByRole('combobox', { name: 'Group by' }).selectOption('month');
  await classification.getByText('Exact values and coverage', { exact: true }).click();
  await expect(classification.getByRole('row', { name: /^2026-12-01 to 2027-01-01 \(partial period\)/ })).toBeVisible();
  // The coverage note repeats the release's published snapshot cutoff, so the check follows each release.
  const cutoff = await page.getByRole('region', { name: 'The measured archive', exact: true }).locator('time[datetime]').first().getAttribute('datetime');
  const cutoffLabel = cutoff.replace('T', ' ').replace(/\.\d+Z$|Z$/, ' UTC');
  await expect(classification.getByText(`Snapshot cutoff ${cutoffLabel}.`)).toBeVisible();
  const matched = page.getByRole('region', { name: 'Matched execution evidence', exact: true });
  await expect(matched.getByText('793 tokens per accepted execution', { exact: true })).toBeVisible();
  await expect(matched.getByText(/Recurring savings, individual effects and expenditure remain unavailable/)).toBeVisible();
  const versions = page.getByRole('region', { name: 'Version and improvement comparisons', exact: true });
  await expect(versions.getByRole('link', { name: 'Verify capture in the active checkout' })).toBeVisible();
  await expect(versions.getByText('Not established', { exact: true }).first()).toBeVisible();
});

test('R05: actual empty plots, learning cards and overflowing tables retain their visual cues', async (t) => {
  const newPage = await exportBrowser(t);
  const screenshots = process.env.FACTORY_REMEDIATION_SCREENSHOTS;
  for (const width of [375, 768, 1440]) for (const theme of ['light', 'dark']) {
    const page = await newPage(width, theme);
    const capture = async (name, target) => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      if (screenshots) await target.screenshot({ path: path.join(screenshots, name + '-' + width + '-' + theme + '.png') });
    };
    const checkTable = async (section, name) => {
      const table = section.getByRole('region', { name, exact: true });
      const overflows = await table.evaluate(node => node.scrollWidth > node.clientWidth);
      const hint = section.getByText('Scroll horizontally to see more columns.', { exact: true });
      if (overflows) {
        await expect(hint.first()).toBeVisible({ timeout: 1500 });
        await expect(table).toHaveAccessibleDescription('Scroll horizontally to see more columns.');
        await table.focus();
        await table.evaluate(node => {
          node.addEventListener('scrollend', () => { node.dataset.testScrollSettled = 'yes'; }, { once: true });
        });
        await page.keyboard.press('ArrowRight');
        await expect(table).toHaveAttribute('data-test-scroll-settled', 'yes');
        await expect.poll(() => table.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
        await table.evaluate(node => { node.scrollTo({ left: 0, behavior: 'instant' }); node.blur(); });
        await expect.poll(() => table.evaluate(node => node.scrollLeft)).toBe(0);
      } else {
        await expect(table).not.toHaveAccessibleDescription('Scroll horizontally to see more columns.');
      }
    };

    await visit(page, root + '/analytics');
    const history = page.getByRole('region', { name: 'Historical consumption', exact: true });
    const plot = history.getByRole('figure');
    await expect(plot.getByText('Mean tokens by week')).toBeVisible();
    const original = await plot.boundingBox();
    await history.getByRole('combobox', { name: 'Measure' }).selectOption('estimatedCost');
    await expect(plot.getByText('No measured values for these filters.')).toBeVisible({ timeout: 1500 });
    const filtered = await plot.boundingBox();
    assert.ok(Math.abs(filtered.height - original.height) <= 2);
    await capture('empty-plot', history);
    const activity = page.getByRole('region', { name: 'Capability activity', exact: true });
    await checkTable(activity, 'Recorded tool items by category');
    await capture('capability-table', activity);

    await visit(page, root + '/executions/factory-evolution-hook-verification');
    const streams = page.getByRole('region', { name: 'Execution streams', exact: true });
    await checkTable(streams, 'Owner prompt attribution');
    await checkTable(streams, 'Scrollable request charges');
    const attribution = streams.getByRole('region', { name: 'Owner prompt attribution' });
    await capture('execution-table', attribution.locator('..'));
    if (width === 375 && theme === 'dark') {
      await streams.getByRole('link', { name: 'Shell invocations' }).focus();
      await page.keyboard.press('Tab');
      await expect(attribution).toBeFocused();
      assert.equal(await attribution.evaluate(node => getComputedStyle(node.parentElement).overflow), 'visible');
      await expect(attribution).toHaveCSS('outline-width', '2px');
      await capture('execution-keyboard-focus', streams);
    }

    await visit(page, root + '/learning');
    const cards = page.locator('main ul').filter({ has: page.getByRole('link', { name: /^Read article:/ }) });
    const headings = cards.getByRole('heading', { level: 2 });
    assert.ok(await headings.count() >= 2);
    if (width > 768) {
      const boxes = await Promise.all((await headings.all()).slice(0, 2).map(heading => heading.boundingBox()));
      assert.ok(Math.abs(boxes[0].y - boxes[1].y) <= 1, 'Learning headings share the same first row');
    }
    await cards.locator('img').evaluateAll(async images => {
      images.forEach(image => { image.loading = 'eager'; });
      await Promise.all(images.map(image => image.decode()));
    });
    await capture('learning', cards);
    await page.addScriptTag({ content: axe.source });
    assert.deepEqual(await page.evaluate(async () => (await window.axe.run('main')).violations.map(({ id }) => id)), []);
    await page.close();
  }
});

test('the approved static snapshot renders every analytics page without overflow, errors or axe violations',
  { skip: !approvedSnapshot && 'No approved snapshot in the export' }, async (t) => {
    const newPage = await exportBrowser(t);
    const fetched = new Map();
    for (const width of [375, 768, 1440]) for (const theme of ['light', 'dark']) {
      const page = await newPage(width, theme);
      const errors = [];
      const failed = [];
      page.on('pageerror', (error) => errors.push(error.message));
      for (const route of snapshotRoutes) {
        const responses = [];
        const listener = (response) => {
          if (!new URL(response.url()).pathname.startsWith('/factory-analytics/')) return;
          responses.push(response.url());
          if (response.status() !== 200) failed.push(route + ' ' + new URL(response.url()).pathname + ' ' + response.status());
        };
        page.on('response', listener);
        await visit(page, route);
        await page.waitForLoadState('networkidle');
        page.off('response', listener);
        fetched.set(route, Math.max(fetched.get(route) ?? 0, responses.length));
        const label = route + ' ' + width + ' ' + theme;
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, label);
        if (route === root + '/analytics') {
          // The model filter changes the cohort without resizing the plot.
          const model = page.getByRole('region', { name: 'Historical consumption' }).locator('select').first();
          const plot = model.locator('xpath=ancestor::*[.//*[@role="status"] and .//*[local-name()="svg"]][1]').locator('svg').first();
          const sizes = new Set();
          const cohorts = new Set();
          for (const value of await model.locator('option').evaluateAll((options) => options.map((option) => option.value))) {
            await model.selectOption(value);
            const box = await plot.boundingBox();
            sizes.add(Math.round(box.width) + 'x' + Math.round(box.height));
            cohorts.add(await model.locator('xpath=ancestor::*[.//*[@role="status"]][1]').getByRole('status').first().innerText());
          }
          assert.equal(sizes.size, 1, label + ' plot size across models');
          assert.ok(cohorts.size > 1, label + ' model filter changes the cohort');
        }
        await page.addScriptTag({ content: axe.source });
        // Acceptance requires zero violations at every impact level, not only serious ones.
        const violations = await page.evaluate(async () => (await window.axe.run('main')).violations);
        assert.deepEqual(violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(({ target }) => target) })), [], label);
      }
      assert.deepEqual(errors, []);
      assert.deepEqual(failed, []);
      await page.close();
    }
    for (const route of snapshotRoutes) assert.ok(fetched.get(route) > 0, route + ' reads the snapshot');
  });
