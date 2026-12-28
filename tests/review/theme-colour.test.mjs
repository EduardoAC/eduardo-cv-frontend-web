import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from '@playwright/test';

// Renders each route in both themes and reports any element painted in a blue or teal hue. Hue is
// reserved for chart series, which use --color-data-* tokens; every UI state is neutral.
const baseUrl = process.env.THEME_REVIEW_BASE_URL;
const routes = [
  '/', '/about', '/blog', '/blog/page/2', '/blog/tag/aws', '/blog/author/eduardo-aparicio-cardenes',
  '/blog/frontend-infrastructure-at-scale-aws-s3-cloudfront-migration', '/speaker', '/mentoring', '/projects',
  '/projects/software-factory/analytics', '/projects/prerender-spa-without-nuxt-nextjs', '/resume', '/contact',
  '/forum', '/projects/how-do-i-build-it', '/frontend-profile', '/backend-profile',
];

function coolColours(page) {
  return page.evaluate(() => {
    const data = new Set(['--color-data-cached'].map(token => {
      const probe = document.createElement('span');
      probe.style.color = `var(${token})`;
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }));
    const cool = (value) => {
      const parts = value.match(/rgba?\(([^)]+)\)/)?.[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      if (!parts || (parts[3] ?? 1) < 0.05) return false;
      const [r, g, b] = parts.slice(0, 3).map(channel => channel / 255);
      const max = Math.max(r, g, b);
      const chroma = max - Math.min(r, g, b);
      if (chroma < 0.18) return false;
      const sector = max === r ? ((g - b) / chroma) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
      const hue = (sector * 60 + 360) % 360;
      return hue >= 170 && hue <= 260;
    };
    const found = [];
    for (const element of document.querySelectorAll('body *')) {
      const style = getComputedStyle(element);
      const painted = [
        ['color', style.color],
        ['background', style.backgroundColor],
        ...(parseFloat(style.borderTopWidth) ? [['border-top', style.borderTopColor]] : []),
        ...(parseFloat(style.borderLeftWidth) ? [['border-left', style.borderLeftColor]] : []),
        ...(style.outlineStyle !== 'none' ? [['outline', style.outlineColor]] : []),
        ['fill', style.fill],
        ['stroke', style.stroke],
        ...(style.backgroundImage.match(/rgba?\([^)]+\)/g) ?? []).map(value => ['background-image', value]),
      ];
      for (const [property, value] of painted) {
        if (value && !data.has(value) && cool(value)) {
          found.push(`${element.tagName.toLowerCase()}.${String(element.className).split(' ')[0]} ${property} ${value}`);
        }
      }
    }
    return [...new Set(found)];
  });
}

test('no route paints a UI element blue or teal in either theme', { skip: !baseUrl && 'Set THEME_REVIEW_BASE_URL to a served export.' }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const offenders = [];
    for (const route of routes) {
      await page.goto(new URL(route, baseUrl).href, { waitUntil: 'networkidle' });
      for (const theme of ['light', 'dark']) {
        await page.evaluate(value => document.documentElement.setAttribute('data-theme', value), theme);
        for (const hit of await coolColours(page)) offenders.push(`${route} ${theme}: ${hit}`);
      }
    }
    assert.deepEqual(offenders, [], 'Use neutral roles for UI states and --color-data-* for chart series');
  } finally {
    await browser.close();
  }
});
