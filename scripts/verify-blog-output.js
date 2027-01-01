#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { readHtml } = require('./lib/exported-html');

const {
  blogConfig,
  collectNextStaticAssetsFromHtml,
  DIST_DIR,
  formatBytes,
  getExpectedBlogRoutes,
  getTextExcerptFromHtml,
  loadManifest,
  loadPostArtifacts,
  normalizeBaseUrl,
  normalizeWhitespace,
  parseSitemapUrls,
  routeFromDistHtmlPath,
  routeToAbsoluteUrl,
  routeToExportHtmlPath,
  SITEMAP_PATH,
  stripHtml,
  walkFiles,
} = require('./lib/blog-maintenance');

const errors = [];
const warnings = [];

const addError = (message) => {
  errors.push(message);
  console.error(`ERROR ${message}`);
};

const addWarning = (message) => {
  warnings.push(message);
  console.warn(`WARN  ${message}`);
};

const FEED_ROUTE = '/blog/rss.xml';
const FEED_ALIASES = ['/rss.xml', '/feed', '/feed/', '/feed.xml'];
const FEED_AUTHOR = 'Eduardo Aparicio Cardenes';

const validateCanonical = (routePath, html, baseUrl) => {
  const expectedCanonical = routeToAbsoluteUrl(routePath, baseUrl);
  const canonicals = readHtml(html).canonical;
  if (canonicals.length !== 1 || canonicals[0] !== expectedCanonical) {
    addError(`${routePath}: expected one canonical ${expectedCanonical}, received ${canonicals.join(', ') || 'none'}.`);
  }
};

const validateHtmlBudget = (routePath, htmlFilePath, warningBytes) => {
  const size = fs.statSync(htmlFilePath).size;

  if (size > warningBytes) {
    addWarning(`${routePath}: exported HTML is ${formatBytes(size)}, above the warning threshold of ${formatBytes(warningBytes)}.`);
  }
};

// Approximate transfer size: scripts and stylesheets gzipped, fonts and other files as stored. Raw sizes counted
// code that ships compressed, so every route sat over a raw budget and the warning stopped telling anything.
const assetTransferBytes = new Map();
const getAssetTransferBytes = (assetPath) => {
  if (!assetTransferBytes.has(assetPath)) {
    const absoluteAssetPath = path.join(DIST_DIR, assetPath.replace(/^\//, ''));
    const bytes = !fs.existsSync(absoluteAssetPath)
      ? 0
      : /\.(?:css|js)$/.test(assetPath)
        ? zlib.gzipSync(fs.readFileSync(absoluteAssetPath)).length
        : fs.statSync(absoluteAssetPath).size;
    assetTransferBytes.set(assetPath, bytes);
  }

  return assetTransferBytes.get(assetPath);
};

const getPageAssetBytes = (html) =>
  collectNextStaticAssetsFromHtml(html).reduce((totalSize, assetPath) => totalSize + getAssetTransferBytes(assetPath), 0);

const validateExportedArticle = (post, articleHtml, baseUrl, postArtifactsBySlug) => {
  const routePath = `/blog/${post.slug}`;
  const renderedText = normalizeWhitespace(stripHtml(articleHtml));
  const expectedExcerpt = getTextExcerptFromHtml(postArtifactsBySlug[post.slug]?.html ?? '', 160);

  if (!expectedExcerpt || !renderedText.includes(expectedExcerpt)) {
    addError(`${routePath}: exported HTML is missing the pre-rendered article body excerpt.`);
  }

  if (post.image) {
    const heroImageMatch = articleHtml.match(/<img[^>]*fetchpriority="high"[^>]*>/i);

    if (!heroImageMatch) {
      addError(`${routePath}: missing eager hero image in exported HTML.`);
    } else {
      const heroTag = heroImageMatch[0];

      if (!/width="\d+"/i.test(heroTag) || !/height="\d+"/i.test(heroTag)) {
        addError(`${routePath}: hero image is missing intrinsic width/height in exported HTML.`);
      }
    }
  }

  // Count markup only: the escaped copy in the RSC payload never matches an unescaped quote.
  const diagramCount = (articleHtml.match(/data-mermaid-key="[0-9a-f]+"/g) ?? []).length;
  const renderedDiagramCount = (articleHtml.match(/<div class="snap-mermaid-rendered"><svg/g) ?? []).length;

  if (articleHtml.includes('class="snap-gist-placeholder"')) {
    addError(`${routePath}: a GitHub Gist has no snapshot and renders as a link only. Run npm run blog:gists.`);
  }

  if (renderedDiagramCount < diagramCount) {
    addError(`${routePath}: ${diagramCount - renderedDiagramCount} Mermaid diagram(s) have no pre-rendered SVG. Run npm run blog:diagrams after a build.`);
  }

  // Screen readers and the feed's diagram images read accTitle and accDescr (lib/blog/rss.ts).
  const undescribed = (articleHtml.match(/<div class="snap-mermaid-rendered"><svg[\s\S]*?<\/svg>/g) ?? []).filter(
    (svg) => !/<title\b[^>]*>[^<]*\S/.test(svg) || !/<desc\b[^>]*>[^<]*\S/.test(svg),
  ).length;
  if (undescribed) {
    addError(`${routePath}: ${undescribed} Mermaid diagram(s) lack accTitle or accDescr. Add both to the diagram source.`);
  }

  validateCanonical(routePath, articleHtml, baseUrl);
  if (!readHtml(articleHtml).withTag('link').some(({ attribs }) => attribs.rel === 'alternate' && attribs.type === 'application/rss+xml' && attribs.href === FEED_ROUTE)) {
    addError(`${routePath}: missing the blog feed link in <head>.`);
  }
  validateHtmlBudget(routePath, routeToExportHtmlPath(routePath), blogConfig.performanceBudgets.articleHtmlWarningBytes);
};

// Importers such as DEV and Medium read this feed, so every link must be the post's
// canonical URL and the body must work without the site's CSS, scripts or theme.
const validateFeed = (manifest, baseUrl) => {
  const feedPath = path.join(DIST_DIR, FEED_ROUTE);
  if (!fs.existsSync(feedPath)) {
    addError(`Missing exported feed: ${FEED_ROUTE}.`);
    return;
  }
  // Temporary, so these addresses can later point at a site-wide feed (lib/blog/feed.ts).
  const redirectsPath = path.join(DIST_DIR, '_redirects');
  const redirectRules = fs.existsSync(redirectsPath) ? fs.readFileSync(redirectsPath, 'utf8').split('\n').map((line) => line.trim()) : [];
  for (const alias of FEED_ALIASES) {
    const rule = redirectRules.find((line) => line.split(/\s+/)[0] === alias);
    if (rule !== `${alias} ${FEED_ROUTE} 302`) addError(`_redirects: expected "${alias} ${FEED_ROUTE} 302", received ${rule ?? 'none'}.`);
  }
  const feed = fs.readFileSync(feedPath, 'utf8');
  const imageUrl = feed.match(/<image>\s*<url>(.*?)<\/url>/)?.[1];
  if (!imageUrl?.startsWith(`${baseUrl}/`) || !fs.existsSync(path.join(DIST_DIR, imageUrl.slice(baseUrl.length)))) {
    addError(`${FEED_ROUTE}: the channel image ${imageUrl ?? '(none)'} is missing from the export.`);
  }
  const items = feed.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  const links = items.map((item) => item.match(/<link>(.*?)<\/link>/)?.[1]);
  const expected = manifest.map((post) => routeToAbsoluteUrl(`/blog/${post.slug}`, baseUrl));
  for (const url of expected) if (!links.includes(url)) addError(`${FEED_ROUTE}: missing ${url}.`);
  for (const url of links) if (!expected.includes(url)) addError(`${FEED_ROUTE}: unexpected item ${url ?? '(no link)'}.`);

  for (const item of items) {
    const link = item.match(/<link>(.*?)<\/link>/)?.[1] ?? '(no link)';
    if (item.match(/<guid[^>]*>(.*?)<\/guid>/)?.[1] !== link) addError(`${FEED_ROUTE}: ${link} has a guid that differs from its link.`);
    if (/Invalid Date/.test(item)) addError(`${FEED_ROUTE}: ${link} has an invalid date.`);
    if (!item.includes(`<dc:creator>${FEED_AUTHOR}</dc:creator>`)) addError(`${FEED_ROUTE}: ${link} does not name its author.`);
    const body = (item.match(/<content:encoded><!\[CDATA\[([\s\S]*)\]\]><\/content:encoded>/)?.[1] ?? '').replaceAll(']]]]><![CDATA[>', ']]>');
    if (!body.trim()) addError(`${FEED_ROUTE}: ${link} has an empty body.`);
    for (const [, name, value] of body.matchAll(/<[a-z][^>]*?\s(href|src|poster)="([^"]*)"/gi)) {
      if (!/^(?:https?:|mailto:|tel:|data:)/.test(value)) addError(`${FEED_ROUTE}: ${link} has a relative ${name} "${value}".`);
    }
    if (/<(?:svg|button|script|style)\b|<[a-z][^>]*\s(?:hidden\b|class="snap-)/i.test(body)) addError(`${FEED_ROUTE}: ${link} keeps site-only markup.`);
  }
  console.log(`Feed: ${items.length} item(s) for ${manifest.length} post(s).`);
};

const main = () => {
  console.log('Blog export verification');

  let manifest;
  let postArtifactsBySlug;

  try {
    manifest = loadManifest();
    postArtifactsBySlug = loadPostArtifacts();
  } catch (error) {
    addError(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }

  if (!fs.existsSync(DIST_DIR)) {
    addError(`Missing export directory: ${DIST_DIR}`);
    process.exit(1);
  }

  if (!fs.existsSync(SITEMAP_PATH)) {
    addError(`Missing generated sitemap: ${SITEMAP_PATH}`);
    process.exit(1);
  }

  const baseUrl = normalizeBaseUrl();
  const expectedRoutes = getExpectedBlogRoutes(manifest);
  const expectedBlogRouteSet = new Set(expectedRoutes.allRoutes);

  for (const routePath of expectedRoutes.archiveRoutes) {
    const htmlPath = routeToExportHtmlPath(routePath);

    if (!fs.existsSync(htmlPath)) {
      addError(`${routePath}: missing exported archive HTML file.`);
      continue;
    }

    const archiveHtml = fs.readFileSync(htmlPath, 'utf8');
    validateCanonical(routePath, archiveHtml, baseUrl);
    validateHtmlBudget(routePath, htmlPath, blogConfig.performanceBudgets.archiveHtmlWarningBytes);
  }

  for (const routePath of expectedRoutes.topicRoutes) {
    const htmlPath = routeToExportHtmlPath(routePath);

    if (!fs.existsSync(htmlPath)) {
      addError(`${routePath}: missing exported topic hub HTML file.`);
      continue;
    }

    const topicHtml = fs.readFileSync(htmlPath, 'utf8');
    validateCanonical(routePath, topicHtml, baseUrl);
    validateHtmlBudget(routePath, htmlPath, blogConfig.performanceBudgets.archiveHtmlWarningBytes);
  }

  for (const routePath of expectedRoutes.tagRoutes) {
    const htmlPath = routeToExportHtmlPath(routePath);

    if (!fs.existsSync(htmlPath)) {
      addError(`${routePath}: missing exported tag archive HTML file.`);
      continue;
    }

    const tagArchiveHtml = fs.readFileSync(htmlPath, 'utf8');
    validateCanonical(routePath, tagArchiveHtml, baseUrl);
    validateHtmlBudget(routePath, htmlPath, blogConfig.performanceBudgets.archiveHtmlWarningBytes);
  }

  const actualTagRouteFiles = walkFiles(
    path.join(DIST_DIR, 'blog/tag'),
    (filePath) => filePath.endsWith('.html'),
  );
  const actualTagRoutes = new Set(actualTagRouteFiles.map(routeFromDistHtmlPath));
  const actualTopicRouteFiles = walkFiles(
    path.join(DIST_DIR, 'blog/topics'),
    (filePath) => filePath.endsWith('.html'),
  );
  const actualTopicRoutes = new Set(actualTopicRouteFiles.map(routeFromDistHtmlPath));

  for (const routePath of expectedRoutes.topicRoutes) {
    if (!actualTopicRoutes.has(routePath)) {
      addError(`${routePath}: topic hub route was not exported.`);
    }
  }

  for (const routePath of actualTopicRoutes) {
    if (!expectedRoutes.topicRoutes.includes(routePath)) {
      addError(`${routePath}: exported topic hub route is not part of the configured topic set.`);
    }
  }

  for (const routePath of expectedRoutes.tagRoutes) {
    if (!actualTagRoutes.has(routePath)) {
      addError(`${routePath}: qualifying tag archive route was not exported.`);
    }
  }

  for (const routePath of actualTagRoutes) {
    if (!expectedRoutes.tagRoutes.includes(routePath)) {
      addError(`${routePath}: exported tag archive route is not part of the qualifying tag set.`);
    }
  }

  for (const post of manifest) {
    const routePath = `/blog/${post.slug}`;
    const htmlPath = routeToExportHtmlPath(routePath);

    if (!fs.existsSync(htmlPath)) {
      addError(`${routePath}: missing exported article HTML file.`);
      continue;
    }

    const articleHtml = fs.readFileSync(htmlPath, 'utf8');
    validateExportedArticle(post, articleHtml, baseUrl, postArtifactsBySlug);
  }

  validateFeed(manifest, baseUrl);

  const sitemapUrls = parseSitemapUrls(fs.readFileSync(SITEMAP_PATH, 'utf8'));
  const expectedSitemapUrls = new Set(
    expectedRoutes.allRoutes.map((routePath) => routeToAbsoluteUrl(routePath, baseUrl)),
  );

  for (const expectedUrl of expectedSitemapUrls) {
    if (!sitemapUrls.has(expectedUrl)) {
      addError(`Sitemap is missing ${expectedUrl}.`);
    }
  }

  for (const sitemapUrl of sitemapUrls) {
    if (sitemapUrl.startsWith(`${baseUrl}/blog`) && !expectedSitemapUrls.has(sitemapUrl)) {
      addError(`Sitemap includes an unexpected blog URL: ${sitemapUrl}.`);
    }
  }

  let largestAssetBudget = { routePath: '', bytes: 0 };

  for (const routePath of expectedRoutes.allRoutes) {
    const htmlPath = routeToExportHtmlPath(routePath);

    if (!fs.existsSync(htmlPath)) {
      continue;
    }

    const assetBytes = getPageAssetBytes(fs.readFileSync(htmlPath, 'utf8'));

    if (assetBytes > largestAssetBudget.bytes) {
      largestAssetBudget = {
        routePath,
        bytes: assetBytes,
      };
    }

    if (assetBytes > blogConfig.performanceBudgets.pageAssetTransferWarningBytes) {
      addWarning(
        `${routePath}: referenced blog route assets transfer about ${formatBytes(assetBytes)} compressed, above the warning threshold of ${formatBytes(blogConfig.performanceBudgets.pageAssetTransferWarningBytes)}.`,
      );
    }
  }

  if (largestAssetBudget.routePath) {
    console.log(
      `Largest referenced blog route asset transfer (compressed): ${largestAssetBudget.routePath} -> ${formatBytes(largestAssetBudget.bytes)}.`,
    );
  }

  const summary = `Verification finished with ${errors.length} error(s) and ${warnings.length} warning(s).`;

  if (errors.length > 0) {
    console.error(summary);
    process.exit(1);
  }

  console.log(summary);
};

main();
