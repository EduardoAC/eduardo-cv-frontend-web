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

async function openPage(t, origin) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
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
