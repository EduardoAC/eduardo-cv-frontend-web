#!/usr/bin/env node

// Fails the export when an <img> offers several widths that all resolve to one
// local file over the size limit. That happens when a next/image source is
// missing from the site image manifest: the loader then returns the original
// file for every width, and phones download the desktop image.

const fs = require('fs');
const path = require('path');
const { readHtml } = require('./lib/exported-html');

const DIST_DIR = path.join(process.cwd(), 'dist');
const SKIPPED_DIRECTORIES = new Set(['_next', 'generated', 'images', 'slides', 'assets', 'factory-analytics']);
const SIZE_LIMIT_BYTES = 20 * 1024;

const listHtmlFiles = (directory) => fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const entryPath = path.join(directory, entry.name);
  if (entry.isDirectory()) return SKIPPED_DIRECTORIES.has(entry.name) ? [] : listHtmlFiles(entryPath);
  return entry.name.endsWith('.html') ? [entryPath] : [];
});

const parseSrcset = (srcset) => srcset.split(',').map((candidate) => candidate.trim().split(/\s+/)).filter(([url]) => url);

const findUnresizedImages = (distDirectory) => {
  const offenders = new Map();

  for (const file of listHtmlFiles(distDirectory)) {
    const { withTag } = readHtml(fs.readFileSync(file, 'utf8'));

    for (const { attribs } of withTag('img')) {
      const candidates = parseSrcset(attribs.srcset ?? '');
      const urls = new Set(candidates.map(([url]) => url));
      const widths = candidates.filter(([, descriptor]) => /^\d+w$/.test(descriptor ?? ''));
      if (urls.size !== 1 || widths.length < 2) continue;

      const [url] = urls;
      if (!url.startsWith('/') || url.startsWith('/generated/')) continue;

      const assetPath = path.join(distDirectory, decodeURI(url.split('?')[0]));
      const size = fs.statSync(assetPath, { throwIfNoEntry: false })?.size ?? 0;
      if (size <= SIZE_LIMIT_BYTES) continue;

      const offender = offenders.get(url) ?? { size, pages: new Set() };
      offender.pages.add(path.relative(distDirectory, file));
      offenders.set(url, offender);
    }
  }

  return offenders;
};

const main = () => {
  if (!fs.existsSync(DIST_DIR)) {
    console.error(`Missing export at ${DIST_DIR}. Run npm run build first.`);
    process.exit(1);
  }

  const offenders = findUnresizedImages(DIST_DIR);

  for (const [url, { size, pages }] of offenders) {
    const [firstPage] = pages;
    console.error(`ERROR ${url} (${Math.round(size / 1024)} KB) is served at every srcset width on ${pages.size} page(s), such as ${firstPage}. Add it to scripts/lib/site-image-config.js.`);
  }

  if (offenders.size > 0) process.exit(1);
  console.log(`Image srcsets: every local image over ${SIZE_LIMIT_BYTES / 1024} KB has size variants.`);
};

main();
