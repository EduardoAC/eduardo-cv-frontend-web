import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from '@playwright/test';

// The Resume city experiment must cost nothing until a visitor asks for it: its transition and
// three.js chunks are requested only after the "Enter the matrix" click, never on load or hover.
const dist = fileURLToPath(new URL('../dist', import.meta.url));
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript' };
const lazyChunk = /\/_next\/static\/chunks\/resume-(matrix|sandfall)\.[^/]+\.js$/;
const THREE_MARKER = 'WebGLRenderer';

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

async function openPage(t, origin, options = {}) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', ...options });
  await context.route('**/*', (r) => (new URL(r.request().url()).origin === origin ? r.continue() : r.abort()));
  const page = await context.newPage();
  // Every script the page receives, with whether it carries three.js.
  const scripts = [];
  page.on('response', async (response) => {
    const url = response.url();
    if (!url.endsWith('.js')) return;
    const body = await response.text().catch(() => '');
    scripts.push({ url, three: body.includes(THREE_MARKER) });
  });
  return { page, scripts };
}

const lazyNames = (scripts) => [...new Set(scripts.map(({ url }) => url.match(lazyChunk)?.[1]).filter(Boolean))].sort();

test('the Resume city chunks load only after the Enter the matrix click', async (t) => {
  const origin = await preview(t);
  const { page, scripts } = await openPage(t, origin);
  await page.goto(origin + '/resume', { waitUntil: 'networkidle' });

  const button = page.getByRole('button', { name: 'Enter the matrix' });
  await button.hover();
  await button.focus();
  await page.waitForLoadState('networkidle');
  assert.deepEqual(lazyNames(scripts), [], 'no city chunk on load, hover or focus');
  assert.equal(scripts.some(({ three }) => three), false, 'no three.js on load, hover or focus');

  await button.click();
  await page.getByRole('dialog', { name: 'Resume city' }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('explore'), 'thematrix');
  assert.deepEqual(lazyNames(scripts), ['matrix', 'sandfall']);
  assert.equal(scripts.some(({ three }) => three), true, 'three.js arrives after the click');

  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Resume city' }).waitFor({ state: 'detached' });
  assert.equal(new URL(page.url()).searchParams.has('explore'), false);
  assert.equal(await button.evaluate((node) => node === document.activeElement), true, 'focus returns to the button');
});

test('Back leaves the Resume city, and a direct link opens it', async (t) => {
  const origin = await preview(t);
  const { page } = await openPage(t, origin);
  await page.goto(origin + '/resume');
  await page.getByRole('button', { name: 'Enter the matrix' }).click();
  const dialog = page.getByRole('dialog', { name: 'Resume city' });
  await dialog.waitFor();
  await page.goBack();
  await dialog.waitFor({ state: 'detached' });
  assert.equal(new URL(page.url()).pathname, '/resume');

  await page.goto(origin + '/resume?explore=thematrix');
  await dialog.waitFor();
  await page.getByRole('button', { name: 'Exit' }).click();
  await dialog.waitFor({ state: 'detached' });
  assert.equal(new URL(page.url()).searchParams.has('explore'), false);
});

// The page is copied into a stage that falls away; the real <main> is only hidden, never changed.
const stageState = (page) => page.evaluate(() => {
  const stage = document.querySelector('[data-sandfall]');
  return {
    stages: document.querySelectorAll('[data-sandfall]').length,
    grains: stage ? stage.querySelectorAll('span, img, svg, div').length : 0,
    text: stage?.textContent ?? '',
    mainVisibility: document.querySelector('main').style.visibility,
    overflow: document.documentElement.style.overflow,
  };
});

async function enter(page, origin) {
  await page.goto(origin + '/resume', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Enter the matrix' }).click();
  await page.waitForSelector('[data-sandfall]', { state: 'attached' });
}

test('the Resume falls into the city as grains and comes back intact', async (t) => {
  const origin = await preview(t);
  const { page } = await openPage(t, origin);
  await enter(page, origin);
  await page.waitForFunction(() => document.querySelector('[data-sandfall]')?.querySelectorAll('span').length > 0);
  const falling = await stageState(page);
  assert.ok(falling.grains > 20, `grains on the stage: ${falling.grains}`);
  assert.equal(falling.mainVisibility, 'hidden');
  assert.equal(falling.overflow, 'hidden');
  assert.doesNotMatch(falling.text, /opens in a new tab/, 'screen-reader-only text stays out of the grains');

  const dialog = page.getByRole('dialog', { name: 'Resume city' });
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await page.waitForFunction(() => !document.querySelector('[data-sandfall]'));
  assert.deepEqual(await stageState(page), { stages: 0, grains: 0, text: '', mainVisibility: '', overflow: '' });
});

test('Back during the fall puts the page back at once', async (t) => {
  const origin = await preview(t);
  const { page } = await openPage(t, origin);
  await enter(page, origin);
  await page.goBack();
  await page.waitForFunction(() => !document.querySelector('[data-sandfall]'));
  const state = await stageState(page);
  assert.equal(state.mainVisibility, '');
  assert.equal(state.overflow, '');
  assert.equal(await page.getByRole('dialog', { name: 'Resume city' }).count(), 0);
});

test('with reduced motion the page fades to black instead of falling', async (t) => {
  const origin = await preview(t);
  const { page } = await openPage(t, origin, { reducedMotion: 'reduce' });
  await enter(page, origin);
  assert.equal((await stageState(page)).grains, 0);
  const dialog = page.getByRole('dialog', { name: 'Resume city' });
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal((await stageState(page)).stages, 0);
});

test('the terminal flies to a company and prints its record', async (t) => {
  const origin = await preview(t);
  const { page } = await openPage(t, origin, { reducedMotion: 'reduce' });
  await page.goto(origin + '/resume?explore=thematrix');
  const dialog = page.getByRole('dialog', { name: 'Resume city' });
  await dialog.waitFor();
  const input = page.getByRole('textbox', { name: /Command/ });
  assert.equal(await input.evaluate((node) => node === document.activeElement), true, 'the terminal takes focus');
  assert.equal(await dialog.locator('canvas').count(), 1);
  await input.fill('zalando');
  await input.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('[role="dialog"] pre')].some((node) => node.textContent.includes('ACCESS GRANTED: ZALANDO')));
  await input.fill('exit');
  await input.press('Enter');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(new URL(page.url()).searchParams.has('explore'), false);
});
