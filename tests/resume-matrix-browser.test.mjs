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
const axe = fileURLToPath(import.meta.resolve('axe-core/axe.min.js'));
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

// CI runners have no GPU, and Chromium no longer falls back to software WebGL on its own. SwiftShader gives
// every machine the same WebGL, so the city's canvas is tested everywhere; the no-WebGL test patches it out.
const WEBGL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

async function openPage(t, origin, options = {}) {
  const browser = await chromium.launch({ args: WEBGL_ARGS });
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

test('the open city has no detected WCAG A/AA issues on a phone in both themes', async (t) => {
  const origin = await preview(t);
  for (const colorScheme of ['light', 'dark']) {
    const { page } = await openPage(t, origin, { viewport: { width: 390, height: 844 }, colorScheme, reducedMotion: 'reduce' });
    await page.goto(origin + '/resume?explore=thematrix');
    await page.getByRole('dialog', { name: 'Resume city' }).waitFor();
    const input = page.getByRole('textbox', { name: /Command/ });
    await input.fill('2016');
    await input.press('Enter');
    await page.addScriptTag({ path: axe });
    const failures = await page.evaluate(async () => {
      const result = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'] } });
      return result.violations.map(({ id, nodes }) => [id, nodes.slice(0, 3).map(({ target }) => target.join(' '))]);
    });
    assert.deepEqual(failures, [], colorScheme);

    // On a phone the terminal, its commands and the exit stay on screen, with nothing wider than it.
    const layout = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      const inside = (selector) => {
        const rect = document.querySelector(selector).getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth;
      };
      return { fits: dialog.scrollWidth <= dialog.clientWidth, input: inside('#matrix-command'), exit: inside('[role="dialog"] header button'), chips: inside('[aria-label="Suggested commands"]') };
    });
    assert.deepEqual(layout, { fits: true, input: true, exit: true, chips: true }, colorScheme);

    // Linux renders monospace wider than macOS; a wider font must scroll the chips, not the dialog.
    await page.addStyleTag({ content: '[role="dialog"], [role="dialog"] * { font-family: "Courier New", monospace !important; letter-spacing: 0.12em !important; }' });
    const wide = await page.evaluate(async () => {
      // The substitute font loads after the style applies; measure once it has and layout has settled.
      await document.fonts.ready;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const dialog = document.querySelector('[role="dialog"]');
      return dialog.scrollWidth <= dialog.clientWidth;
    });
    assert.equal(wide, true, `${colorScheme}: a wider monospace font still fits the phone`);
  }
});

test('without WebGL the terminal still works and says why the city is dark', async (t) => {
  const origin = await preview(t);
  const { page } = await openPage(t, origin, { reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return /webgl/.test(type) ? null : original.call(this, type, ...rest);
    };
  });
  await page.goto(origin + '/resume?explore=thematrix');
  await page.getByRole('dialog', { name: 'Resume city' }).waitFor();
  const log = () => page.evaluate(() => [...document.querySelectorAll('[role="dialog"] pre')].map((node) => node.textContent).join('\n'));
  assert.match(await log(), /No WebGL here/);
  const input = page.getByRole('textbox', { name: /Command/ });
  await input.fill('ocado');
  await input.press('Enter');
  assert.match(await log(), /ACCESS GRANTED: OCADO/);
  assert.deepEqual(errors, []);
});

test('leaving the city returns the reader to where they were on the page', async (t) => {
  const origin = await preview(t);
  const { page } = await openPage(t, origin);
  await page.goto(origin + '/resume', { waitUntil: 'networkidle' });
  const button = page.getByRole('button', { name: 'Enter the matrix' });
  await button.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  const before = await page.evaluate(() => window.scrollY);
  await button.click();
  const dialog = page.getByRole('dialog', { name: 'Resume city' });
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await page.waitForFunction(() => !document.querySelector('[data-sandfall]'));
  assert.equal(await page.evaluate(() => window.scrollY), before);
});

// Regressions from the independent review, 1 January 2027.
test('Escape still leaves after a chip replaces itself or the city is clicked', async (t) => {
  const origin = await preview(t);
  const { page } = await openPage(t, origin, { reducedMotion: 'reduce' });
  const dialog = page.getByRole('dialog', { name: 'Resume city' });
  for (const action of ['chip', 'canvas']) {
    await page.goto(origin + '/resume?explore=thematrix');
    await dialog.waitFor();
    if (action === 'chip') await page.getByRole('button', { name: 'ls' }).click();
    else await dialog.locator('canvas').click({ position: { x: 20, y: 120 } });
    // A replaced chip hands focus back to the input; a click on the city never takes it away.
    await page.waitForFunction(() => document.querySelector('[role="dialog"]').contains(document.activeElement));
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
  }
});

test('a double press adds one history entry, so one Escape leaves', async (t) => {
  const origin = await preview(t);
  const { page } = await openPage(t, origin, { reducedMotion: 'reduce' });
  await page.goto(origin + '/resume', { waitUntil: 'networkidle' });
  const button = page.getByRole('button', { name: 'Enter the matrix' });
  const entries = await page.evaluate(() => history.length);
  await button.dblclick();
  const dialog = page.getByRole('dialog', { name: 'Resume city' });
  await dialog.waitFor();
  assert.equal(await page.evaluate(() => history.length), entries + 1);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(new URL(page.url()).searchParams.has('explore'), false);
});

test('Forward into the city plays the fall again rather than the waiting screen', async (t) => {
  const origin = await preview(t);
  const { page } = await openPage(t, origin);
  await enter(page, origin);
  const dialog = page.getByRole('dialog', { name: 'Resume city' });
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await page.waitForFunction(() => !document.querySelector('[data-sandfall]'));
  await page.goForward();
  await page.waitForSelector('[data-sandfall]', { state: 'attached' });
  assert.equal(await page.locator('[class*="matrix_loading"]').count(), 0, 'the fall is not covered');
  await dialog.waitFor();
});

// Review regression, 1 January 2027: towers stepped aside for reading must not catch taps.
test('tapping the face being read on a phone picks that building, not the hidden one in front', async (t) => {
  const origin = await preview(t);
  const { page } = await openPage(t, origin, { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await page.goto(origin + '/resume?explore=thematrix');
  const dialog = page.getByRole('dialog', { name: 'Resume city' });
  await dialog.waitFor();
  const input = page.getByRole('textbox', { name: /Command/ });
  await input.fill('beacon');
  await input.press('Enter');
  const echoes = () => page.evaluate(() => [...document.querySelectorAll('[role="dialog"] pre')].map((node) => node.textContent).join('\n'));
  await page.waitForTimeout(300);
  // The face fills the width above the terminal; tap its middle.
  await dialog.locator('canvas').click({ position: { x: 195, y: 300 } });
  await page.waitForTimeout(300);
  const printed = await echoes();
  assert.doesNotMatch(printed, /ACCESS GRANTED: SUPER/);
  assert.equal(printed.match(/ACCESS GRANTED: BEACON/g)?.length, 2, 'the tap reads Beacon again');
});
