import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium } from '@playwright/test';

// The Speaking and Factory suites run axe on their own pages. This covers one page of every other
// template, including articles with code blocks, which scroll sideways on phones.
const dist = fileURLToPath(new URL('../dist', import.meta.url));
const axe = fileURLToPath(import.meta.resolve('axe-core/axe.min.js'));
const routes = [
  '/', '/about', '/blog', '/blog/analysing-slowness-pre-commit-setup', '/blog/tag/aws',
  '/blog/author/eduardo-aparicio-cardenes', '/mentoring', '/projects', '/projects/prerender-spa-without-nuxt-nextjs',
  '/projects/how-do-i-build-it', '/resume', '/profile/v2/frontend', '/forum',
];
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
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

test('every page template has no detected WCAG A/AA issues on a phone in both themes', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme, serviceWorkers: 'block' });
    await context.route('**/*', (r) => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    const page = await context.newPage();
    for (const route of routes) {
      await page.goto(origin + route);
      await page.addScriptTag({ path: axe });
      const failures = await page.evaluate(async () => {
        const result = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'] } });
        return result.violations.map(({ id, nodes }) => [id, nodes.slice(0, 3).map(({ target }) => target.join(' '))]);
      });
      assert.deepEqual(failures, [], `${route} in ${theme}`);
    }
    await context.close();
  }
});
