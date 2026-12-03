import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

import { chromium } from '@playwright/test';
const { values } = parseArgs({ options: { dist: { type: 'string', default: 'dist' } } });
const dist = resolve(values.dist);
const catalogue = JSON.parse(await readFile(new URL('../content/speaker/appearances.json', import.meta.url), 'utf8'));
const appearanceIds = [
  'aws-ug-uk-2026', 'halfstack-vienna-2026', 'react-alicante-2026', 'cityjs-london-2026',
  'jsmonthly-london-july-2026', 'mentorship-at-scale',
];
const routes = ['/speaker', ...appearanceIds.map((id) => {
  const appearance = catalogue.find((row) => row.id === id);
  assert(appearance, `Missing appearance ${id}`);
  return `/speaker/${appearance.slug}`;
})];
const viewport = { width: 390, height: 844 };
const sampleCount = 3;
const network = { offline: false, latency: 50, downloadThroughput: 1250000, uploadThroughput: 500000 };
const cpuRate = 2;
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml',
};
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(dist, `.${pathname}${extname(pathname) ? '' : '.html'}`);
    if (!file.startsWith(dist + sep)) return response.writeHead(404).end();
    const data = await readFile(file);
    response.setHeader('Content-Type', mime[extname(file)] ?? 'application/octet-stream');
    response.end(data);
  } catch {
    response.writeHead(404).end();
  }
});

async function sample(browser, origin, route) {
  const context = await browser.newContext({
    viewport, isMobile: true, hasTouch: true, colorScheme: 'light', serviceWorkers: 'block', reducedMotion: 'reduce',
  });
  try {
    const external = new Set();
    await context.route('**/*', (request) => {
      const url = new URL(request.request().url());
      if (url.origin === origin) return request.continue();
      external.add(url.hostname);
      return request.abort();
    });
    await context.addInitScript(() => {
      window.siteMeasurements = { lcpMs: null, cls: 0, longTaskMs: 0, interactionMs: null };
      const measurements = window.siteMeasurements;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) measurements.lcpMs = entry.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) measurements.cls += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) measurements.longTaskMs += entry.duration;
      }).observe({ type: 'longtask', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.interactionId) measurements.interactionMs = Math.max(measurements.interactionMs ?? 0, entry.duration);
        }
      }).observe({ type: 'event', durationThreshold: 16, buffered: true });
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', network);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });
    assert.equal((await page.goto(origin + route, { waitUntil: 'networkidle' })).status(), 200, route);
    const initial = await page.evaluate(() => {
      const resources = performance.getEntriesByType('resource');
      const bytes = (suffix) => resources.filter((entry) => suffix.test(new URL(entry.name).pathname))
        .reduce((sum, entry) => sum + entry.encodedBodySize, 0);
      return {
        ...window.siteMeasurements,
        jsBytes: bytes(/\.js$/), cssBytes: bytes(/\.css$/), imageBytes: bytes(/\.(?:webp|png|jpg|svg)$/),
        imageRequests: resources.filter(({ initiatorType }) => initiatorType === 'img').length,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    const initialExternalHosts = [...external];
    const action = route === '/speaker' ? page.getByLabel('Topic', { exact: true }) : page.getByRole('button', { name: 'Copy talk link' });
    assert.equal(await action.count(), 1, `Missing sample interaction for ${route}`);
    await action.focus();
    await action.press(route === '/speaker' ? 'ArrowDown' : 'Enter');
    await page.waitForTimeout(100);
    return {
      ...initial, initialExternalHosts, interactionMs: await page.evaluate(() => window.siteMeasurements.interactionMs),
      attemptedExternalHosts: [...external],
    };
  } finally {
    await context.close();
  }
}

try {
  await new Promise((ready, reject) => server.once('error', reject).listen(0, '127.0.0.1', ready));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    const samples = [];
    for (let run = 1; run <= sampleCount; run++) {
      for (const route of routes) samples.push({ route, run, ...await sample(browser, origin, route) });
    }
    console.log(JSON.stringify({ browser: browser.version(), viewport, sampleCount, network, cpuRate, samples }, null, 2));
  } finally {
    await browser.close();
  }
} finally {
  server.close();
}
