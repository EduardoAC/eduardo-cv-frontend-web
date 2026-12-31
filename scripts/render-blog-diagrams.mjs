#!/usr/bin/env node
// Renders every Mermaid diagram in the blog and factory articles to an SVG file in
// content/diagrams/, so articles ship static SVG instead of the Mermaid runtime.
//
// Run after a build whenever a diagram's source or the diagram palette changes, then build
// again. The build's export check fails while a diagram has no SVG.
//   npm run build && npm run blog:diagrams
//
// The build's manifest step lists the diagrams (generated/blog-diagrams.json). This script
// renders each one in Chromium against the exported site, so text is measured with the
// site's own Inter webfont and colours come from the site's theme tokens. Light and dark
// renders share one geometry; colours that differ become CSS variables, which the SVG's
// own style switches with the site theme.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('@playwright/test');
const { diagramDirectory, diagramFile, diagramListPath } = require('./lib/mermaid-diagrams.js');

const exportRoot = path.resolve(process.argv[2] ?? 'dist');
const mermaidBundle = require.resolve('mermaid/dist/mermaid.min.js');

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

if (!fs.existsSync(diagramListPath)) fail(`Missing ${diagramListPath}. Run npm run build first.`);
if (!fs.existsSync(path.join(exportRoot, 'blog.html'))) fail(`Missing ${exportRoot}/blog.html. Run npm run build first.`);

const diagrams = JSON.parse(fs.readFileSync(diagramListPath, 'utf8'));
const keys = Object.keys(diagrams);

const contentTypes = { '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = http.createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const candidates = [pathname, `${pathname}.html`, path.join(pathname, 'index.html')].map((part) =>
    path.join(exportRoot, path.normalize(part)),
  );
  const file = candidates.find((candidate) => candidate.startsWith(exportRoot) && fs.statSync(candidate, { throwIfNoEntry: false })?.isFile());

  if (!file) {
    response.writeHead(404).end();
    return;
  }

  response.writeHead(200, { 'content-type': contentTypes[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(response);
});

const renderTheme = async (browser, origin, colorScheme) => {
  const context = await browser.newContext({ colorScheme, viewport: { width: 1280, height: 900 } });
  // Only the exported site is needed: analytics and monitoring stay out of the render.
  await context.route((url) => url.origin !== origin, (route) => route.abort());
  const page = await context.newPage();
  await page.goto(`${origin}/blog`, { waitUntil: 'load' });
  await page.addScriptTag({ path: mermaidBundle });

  const rendered = await page.evaluate(
    async ({ diagrams: entries }) => {
      await document.fonts.load('16px Inter');
      await document.fonts.ready;

      const content = document.createElement('div');
      content.className = 'snap-markdown-content';
      content.innerHTML = '<figure class="snap-mermaid"><div class="snap-mermaid-rendered"></div></figure>';
      document.querySelector('main')?.append(content);

      const themeStyle = getComputedStyle(content.firstElementChild);
      const readThemeColor = (property, fallback) => themeStyle.getPropertyValue(property).trim() || fallback;
      const diagramBackground = readThemeColor('--snap-mermaid-background', readThemeColor('--color-surface-elevated', '#ffffff'));
      const lineColor = readThemeColor('--snap-mermaid-line', readThemeColor('--color-text-secondary', '#334155'));
      const nodeBackground = readThemeColor('--snap-mermaid-node-background', readThemeColor('--color-surface', '#ffffff'));
      const nodeTextColor = readThemeColor('--snap-mermaid-node-text', readThemeColor('--color-text-primary', '#111827'));
      const nodeBorderColor = readThemeColor('--snap-mermaid-node-border', readThemeColor('--color-border-strong', lineColor));

      window.mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'base',
        // Mermaid 12 made the shadowed "neo" look the default; the articles use the flat look.
        look: 'classic',
        htmlLabels: false,
        flowchart: {
          curve: 'linear',
          padding: 8,
          diagramPadding: 12,
          nodeSpacing: 44,
          rankSpacing: 28,
          useMaxWidth: false,
          wrappingWidth: 220,
        },
        themeVariables: {
          background: diagramBackground,
          edgeLabelBackground: diagramBackground,
          fontFamily: 'Inter, Arial, sans-serif',
          lineColor,
          mainBkg: nodeBackground,
          nodeBorder: nodeBorderColor,
          nodeTextColor,
          primaryBorderColor: nodeBorderColor,
          primaryColor: nodeBackground,
          primaryTextColor: nodeTextColor,
          secondaryColor: nodeBackground,
          secondaryTextColor: nodeTextColor,
          tertiaryColor: diagramBackground,
          tertiaryTextColor: nodeTextColor,
          textColor: nodeTextColor,
          titleColor: nodeTextColor,
        },
      });

      // Mermaid ships every flowchart rule with each diagram. Keep only the rules that match an
      // element of this diagram, in their original text. Pseudo-classes are ignored when
      // matching, so state rules such as :hover stay, and a selector that cannot be tested stays.
      const matchesElement = (selector) => {
        const testable = selector.replace(/::?[a-zA-Z-]+(\([^)]*\))?/g, '').trim();
        if (!testable) return true;
        try {
          return document.querySelector(testable) !== null;
        } catch {
          return true;
        }
      };
      const topLevelBlocks = (css) => {
        const blocks = [];
        let depth = 0;
        let start = 0;
        for (let index = 0; index < css.length; index += 1) {
          if (css[index] === '{') depth += 1;
          if (css[index] === '}' && --depth === 0) {
            blocks.push(css.slice(start, index + 1));
            start = index + 1;
          }
        }
        return blocks;
      };
      const pruneStyle = (svg) => {
        const holder = document.createElement('div');
        holder.innerHTML = svg;
        document.body.append(holder);
        const style = holder.querySelector('svg > style');
        const blocks = topLevelBlocks(style.textContent);
        const kept = blocks.filter((block) => {
          const prelude = block.slice(0, block.indexOf('{')).trim();
          return prelude.startsWith('@') || prelude.split(',').some(matchesElement);
        });
        const keptRules = kept.filter((block) => !block.startsWith('@keyframes')).join('');
        const used = kept.filter((block) => {
          const name = block.match(/^@keyframes\s+([\w-]+)/)?.[1];
          return !name || new RegExp(`\\b${name}\\b`).test(keptRules);
        });
        holder.remove();
        return svg.replace(/<style>[\s\S]*?<\/style>/, `<style>${used.join('')}</style>`);
      };

      const output = {};
      for (const [key, { source }] of entries) {
        const { svg } = await window.mermaid.render(`snap-mermaid-${key}`, source);
        output[key] = pruneStyle(svg);
      }
      return output;
    },
    { diagrams: Object.entries(diagrams) },
  );

  await context.close();
  return rendered;
};

const colourPattern = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g;

// Light and dark renders differ only in colours. Each colour pair that differs becomes a
// custom property; the SVG's style sets it per theme, using the site's theme selectors.
const mergeThemes = (key, light, dark) => {
  const lightParts = light.split(colourPattern);
  const darkParts = dark.split(colourPattern);
  const lightColours = light.match(colourPattern) ?? [];
  const darkColours = dark.match(colourPattern) ?? [];

  if (lightParts.length !== darkParts.length || lightParts.some((part, index) => part !== darkParts[index])) {
    throw new Error(`Diagram ${key} has a different structure in light and dark themes.`);
  }

  const variables = new Map();
  let merged = lightParts[0];
  lightColours.forEach((colour, index) => {
    if (colour === darkColours[index]) {
      merged += colour;
    } else {
      const pair = `${colour}|${darkColours[index]}`;
      if (!variables.has(pair)) variables.set(pair, `--mermaid-${variables.size}`);
      merged += `var(${variables.get(pair)})`;
    }
    merged += lightParts[index + 1];
  });

  // CSS variables only work in style, so theme-dependent presentation attributes move there.
  merged = merged.replace(/<([a-zA-Z]+)([^>]*?)\s(fill|stroke|stop-color|color)="(var\([^)]+\))"([^>]*)>/g, (tag, name, before, attribute, value, after) => {
    if (/\sstyle="/.test(before + after)) throw new Error(`Diagram ${key} has a themed ${attribute} on a styled <${name}>.`);
    return `<${name}${before} style="${attribute}:${value}"${after}>`;
  });
  if (/="var\(/.test(merged.replace(/style="[^"]*"/g, ''))) throw new Error(`Diagram ${key} has a themed attribute CSS cannot set.`);

  if (variables.size === 0) return merged;

  const id = `#snap-mermaid-${key}`;
  const declarations = (pick) => [...variables].map(([pair, name]) => `${name}:${pair.split('|')[pick]}`).join(';');
  const themeStyle =
    `${id}{${declarations(0)}}` +
    `:root.dark-theme ${id},:root[data-theme="dark"] ${id}{${declarations(1)}}` +
    `@media (prefers-color-scheme:dark){:root:not([data-theme="light"]):not(.light-theme) ${id}{${declarations(1)}}}`;

  if (!merged.includes('</style>')) throw new Error(`Diagram ${key} has no style element.`);
  return merged.replace('</style>', `${themeStyle}</style>`);
};

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();

try {
  const light = await renderTheme(browser, origin, 'light');
  const dark = await renderTheme(browser, origin, 'dark');
  fs.mkdirSync(diagramDirectory, { recursive: true });

  let written = 0;
  for (const key of keys) {
    const svg = `${mergeThemes(key, light[key], dark[key])}\n`;
    const file = diagramFile(key);
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== svg) {
      fs.writeFileSync(file, svg);
      written += 1;
    }
  }

  const unused = fs.readdirSync(diagramDirectory).filter((file) => file.endsWith('.svg') && !keys.includes(file.slice(0, -4)));
  unused.forEach((file) => fs.rmSync(path.join(diagramDirectory, file)));

  console.log(`Rendered ${keys.length} diagrams: ${written} updated, ${unused.length} unused removed.`);
  if (written || unused.length) console.log('Run npm run build again to inline them.');
} finally {
  await browser.close();
  server.close();
}
