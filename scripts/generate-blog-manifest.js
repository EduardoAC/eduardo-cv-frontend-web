const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const Prism = require('prismjs');
const { resolveFactoryArticleEvidence } = require('./lib/factory-article-evidence');
const { diagramKey, diagramListPath, readDiagram } = require('./lib/mermaid-diagrams');
const { gistReferencePattern, readGist } = require('./lib/gists');
const { writeFeedDiagrams } = require('./lib/feed-diagrams');
const { writeFeedImage } = require('./lib/feed-image');
const topicsConfig = require('../lib/blog/topics.json');
const {
  buildResponsiveContext,
  getLocalImageMetadata,
  isLocalImagePath,
} = require('./lib/image-pipeline');
const { getThemedDarkSource, isThemedImageAlt } = require('./lib/themed-images');
const { getNarrowSource, isNarrowImageAlt } = require('./lib/narrow-images');

require('prismjs/components/prism-markup');
require('prismjs/components/prism-clike');
require('prismjs/components/prism-javascript');
require('prismjs/components/prism-typescript');
require('prismjs/components/prism-css');
require('prismjs/components/prism-scss');
require('prismjs/components/prism-json');
require('prismjs/components/prism-bash');
require('prismjs/components/prism-yaml');
require('prismjs/components/prism-sql');
require('prismjs/components/prism-nginx');
require('prismjs/components/prism-docker');
require('prismjs/components/prism-toml');
require('prismjs/components/prism-jsx');
require('prismjs/components/prism-tsx');
require('prismjs/components/prism-markdown');

const postsDirectory = path.join(process.cwd(), 'content/posts');
const generatedDirectory = path.join(process.cwd(), 'generated');
const publicDirectory = path.join(process.cwd(), 'public');
const manifestPath = path.join(generatedDirectory, 'blog-manifest.json');
const postsArtifactPath = path.join(generatedDirectory, 'blog-posts.json');
const learningDirectory = path.resolve('content/factory/articles');
const learningArtifactPath = path.join(generatedDirectory, 'factory-learning.json');
const imageOutputDirectory = path.join(publicDirectory, 'generated', 'blog-images');
const wordsPerMinute = 200;

// The largest widths serve 2x screens; getVariantWidths stops at the source width.
// Hero and card sizes follow the measured slots: the article hero is the
// viewport less its padding up to 1168px, and a Blog archive card up to 1115px.
// The 640, 960 and 1080 widths serve common phones at 1.75x to 3x without the
// next size up.
const IMAGE_CONTEXTS = {
  card: {
    widths: [480, 640, 768, 960, 1200, 1600, 2200],
    sizes: '(min-width: 1232px) 1115px, (min-width: 600px) calc(100vw - 100px), calc(100vw - 80px)',
  },
  hero: {
    widths: [480, 640, 768, 1080, 1200, 1536, 2200],
    sizes: '(min-width: 1232px) 1168px, (min-width: 768px) calc(100vw - 64px), calc(100vw - 36px)',
  },
  related: {
    widths: [320, 480, 640],
    sizes: '(min-width: 1200px) 360px, (min-width: 768px) 50vw, 100vw',
  },
  inline: {
    widths: [720, 1200],
    sizes: '(min-width: 1400px) 1200px, (min-width: 1024px) 960px, 100vw',
  },
};

const responsiveImageCache = new Map();
const diagramSources = new Map();
const knownTopicSlugs = new Set((topicsConfig.topics ?? []).map((topic) => topic.slug));

const calculateReadingTime = (content) => {
  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(wordCount / wordsPerMinute));
};

const normalizeDate = (date) => {
  if (date instanceof Date) {
    return date.toISOString();
  }

  return typeof date === 'string' ? date : String(date ?? '');
};

const sortPostsByDate = (a, b) => (a.date < b.date ? 1 : -1);

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const escapeAttribute = (value) => escapeHtml(value).replace(/`/g, '&#96;');

const stripHtml = (value) => String(value ?? '').replace(/<[^>]+>/g, '');

const normaliseHorizontalRules = (content) => content.replace(/^([ \t]*\*[ \t]*){3,}$/gm, '---');

// Gist code can contain blank lines, which would end a Markdown HTML block, so the
// reference becomes a one-line slot that renderGists fills after parsing.
const preprocessMarkdown = (content) =>
  normaliseHorizontalRules(content).replace(
    gistReferencePattern,
    (_, owner, gistId) => `<div data-gist-slot="${gistId}" data-gist-owner="${escapeAttribute(owner ?? '')}"></div>`,
  );

const slugify = (value) =>
  String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

const createSlugger = () => {
  const counts = new Map();

  return (value) => {
    const baseSlug = slugify(value) || 'section';
    const count = counts.get(baseSlug) ?? 0;
    counts.set(baseSlug, count + 1);

    return count === 0 ? baseSlug : `${baseSlug}-${count}`;
  };
};

const normaliseLanguage = (language) => {
  const normalized = String(language ?? '')
    .trim()
    .toLowerCase();

  const aliases = {
    js: 'javascript',
    ts: 'typescript',
    html: 'markup',
    xml: 'markup',
    shell: 'bash',
    sh: 'bash',
    yml: 'yaml',
    dockerfile: 'docker',
  };

  const prismLanguage = aliases[normalized] ?? normalized;

  // The label shows the language as people write it, since the site sets no label in all caps.
  const names = {
    bash: 'Bash',
    css: 'CSS',
    dockerfile: 'Dockerfile',
    html: 'HTML',
    javascript: 'JavaScript',
    js: 'JavaScript',
    json: 'JSON',
    nginx: 'Nginx',
    sh: 'Shell',
    shell: 'Shell',
    sql: 'SQL',
    text: 'Text',
    toml: 'TOML',
    ts: 'TypeScript',
    typescript: 'TypeScript',
    vue: 'Vue',
    xml: 'XML',
    yaml: 'YAML',
    yml: 'YAML',
  };

  return {
    prismLanguage: Prism.languages[prismLanguage] ? prismLanguage : 'text',
    label: names[normalized || 'text'] ?? normalized,
  };
};

const renderCodeBlock = ({ text, lang, displayLabel, context }) => {
  const { prismLanguage, label } = normaliseLanguage(lang);
  const header = `<div class="snap-code-header"><span class="snap-code-lang">${escapeHtml(displayLabel ?? label)}</span><button class="snap-code-copy" type="button">Copy</button></div>`;

  try {
    const highlighted = Prism.languages[prismLanguage]
      ? Prism.highlight(text, Prism.languages[prismLanguage], prismLanguage)
      : escapeHtml(text);

    return `<div class="snap-code-block">${header}<pre tabindex="0"><code class="language-${escapeAttribute(prismLanguage)}">${highlighted}</code></pre></div>`;
  } catch (error) {
    console.warn(`Failed to highlight ${context} code block (${label}):`, error);
    return `<div class="snap-code-block">${header}<pre tabindex="0"><code class="language-text">${escapeHtml(text)}</code></pre></div>`;
  }
};

// Gists are inlined from the snapshots in content/gists, highlighted like any code block,
// with the Gist link kept below the code.
const gistLanguages = { md: 'markdown', vue: 'markup' };
const renderGists = (html, slug) =>
  html.replace(/<div data-gist-slot="([0-9a-f]+)" data-gist-owner="([^"]*)"><\/div>/g, (_, gistId, owner) => {
    const gist = readGist(gistId);
    const href = gist?.url ?? `https://gist.github.com/${owner ? `${owner}/` : ''}${gistId}`;
    const link = `<a class="snap-link" href="${escapeAttribute(href)}" target="_blank" rel="noopener noreferrer">View code example on GitHub Gist</a>`;

    if (!gist) {
      console.warn(`Missing Gist snapshot ${gistId} in ${slug}. Run npm run blog:gists.`);
      return `<div class="snap-gist-placeholder" data-gist-id="${gistId}">${link}</div>`;
    }

    const blocks = gist.files
      .map((file) =>
        renderCodeBlock({
          text: file.content.replace(/\n+$/, ''),
          lang: gistLanguages[file.filename.split('.').pop()] ?? file.filename.split('.').pop(),
          displayLabel: file.filename,
          context: slug,
        }),
      )
      .join('');

    return `<div class="snap-gist" data-gist-id="${gistId}">${blocks}<p class="snap-gist-source">${link}</p></div>`;
  });

const getImageClassInfo = (altText) => {
  const matches = String(altText ?? '').match(/\b(image-(?:small|medium|large|center|left|right))\b/g) ?? [];
  const cleanAltText = String(altText ?? '').replace(/\b(image-(?:small|medium|large|center|left|right|themed|narrow))\b/g, '').replace(/\s+/g, ' ').trim();

  return {
    cleanAltText,
    themed: isThemedImageAlt(altText),
    narrow: isNarrowImageAlt(altText),
    className: ['snap-blog-image', ...matches.map((match) => `snap-blog-${match}`)].join(' ').trim(),
    sizeHint: matches.find((match) => match === 'image-small' || match === 'image-medium' || match === 'image-large'),
  };
};

// Matches the 52rem cap on .snap-blog-themed-image.
const THEMED_IMAGE_SIZES = '(min-width: 1024px) 832px, 100vw';
// Matches the 28rem cap on the phone variant of .snap-blog-narrow-image.
const NARROW_IMAGE_SIZES = 'min(100vw, 448px)';
// Matches the 60rem cap on .snap-blog-narrow-image, which holds its wide variant.
const WIDE_LAYOUT_SIZES = '(min-width: 1024px) 960px, 100vw';
// Two arrows pointing out to opposite corners.
const EXPAND_ICON =
  '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-6.5 6.5M10 20H4v-6M4 20l6.5-6.5"/></svg>';

const getInlineSizes = (sizeHint, fallbackSizes) => {
  if (sizeHint === 'image-small') {
    return '(min-width: 1024px) 180px, 50vw';
  }

  if (sizeHint === 'image-medium') {
    return '(min-width: 1024px) 540px, 100vw';
  }

  if (sizeHint === 'image-large') {
    return '(min-width: 1024px) 960px, 100vw';
  }

  return fallbackSizes;
};

const ensureResponsiveImageAsset = async (sourcePath, contextNames) => {
  if (!isLocalImagePath(sourcePath)) {
    return null;
  }

  const metadata = await getLocalImageMetadata(sourcePath);

  if (!metadata) {
    return null;
  }

  let asset = responsiveImageCache.get(sourcePath);

  if (!asset) {
    asset = {
      source: sourcePath,
      width: metadata.width,
      height: metadata.height,
      format: metadata.format,
      contexts: {},
    };
    responsiveImageCache.set(sourcePath, asset);
  }

  for (const contextName of contextNames) {
    if (!asset.contexts[contextName]) {
      const contextConfig = IMAGE_CONTEXTS[contextName];

      if (!contextConfig) {
        continue;
      }

      asset.contexts[contextName] = await buildResponsiveContext({
        sourcePath,
        widths: contextConfig.widths,
        sizes: contextConfig.sizes,
        outputSubdirectory: path.join('generated', 'blog-images'),
        variantName: contextName,
      });
    }
  }

  return asset;
};

const extractMarkdownImageReferences = (content) => {
  const matches = content.matchAll(/!\[([^\]]*)]\(([^)\s]+)(?:\s+"[^"]*")?\)/g);
  const sources = Array.from(matches, ([, altText, source]) =>
    [
      source,
      ...(isThemedImageAlt(altText) ? [getThemedDarkSource(source)] : []),
      ...(isNarrowImageAlt(altText) ? [getNarrowSource(source)] : []),
    ],
  ).flat();

  return Array.from(new Set(sources.filter(Boolean)));
};

const transformCalloutBlockquotes = (html) =>
  html.replace(
    /<blockquote class="snap-blockquote">\s*<p><strong>(Note|Warning|Tip):<\/strong>\s*([\s\S]*?)<\/blockquote>/gi,
    (_, label, body) => {
      const calloutType = String(label).toLowerCase();
      const icon = calloutType === 'warning' ? '⚠️' : '💡';
      const content = String(body).trim();

      return `<div class="snap-callout snap-callout-${calloutType}"><div class="snap-callout-header"><span class="snap-callout-icon">${icon}</span><span class="snap-callout-title">${escapeHtml(label)}</span></div><div class="snap-callout-content">${content}</div></div>`;
    },
  );

const transformMediaGalleryTables = (html) =>
  html.replace(
    /<table>\s*<thead>\s*<tr>([\s\S]*?)<\/tr>\s*<\/thead>\s*<tbody>\s*<tr>([\s\S]*?)<\/tr>\s*<\/tbody>\s*<\/table>/gi,
    (match, headerRow, bodyRow) => {
      const images = Array.from(
        String(headerRow).matchAll(/<th[^>]*>\s*(<img\b[\s\S]*?\/?>)\s*<\/th>/gi),
        (imageMatch) => imageMatch[1].trim(),
      );

      if (images.length < 2) {
        return match;
      }

      const captions = Array.from(
        String(bodyRow).matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi),
        (captionMatch) => captionMatch[1].trim(),
      );

      if (captions.length !== images.length) {
        return match;
      }

      const items = images
        .map((imageHtml, index) => {
          const captionHtml = captions[index];
          const caption = captionHtml ? `<figcaption>${captionHtml}</figcaption>` : '';

          return `<figure class="snap-media-gallery-item">${imageHtml}${caption}</figure>`;
        })
        .join('');

      return `<div class="snap-media-gallery" data-media-gallery="true">${items}</div>`;
    },
  );

const renderMarkdownToHtml = async ({ slug, title, rawContent, inlineAssetMap, marked, factoryArticle }) => {
  const toc = [];
  const inlineImages = [];
  const createHeadingSlug = createSlugger();
  const renderer = new marked.Renderer();

  renderer.hr = () => '<hr class="snap-hr" />';

  renderer.heading = function ({ depth, text, tokens }) {
    const headingHtml = factoryArticle ? this.parser.parseInline(tokens) : text;
    const textContent = stripHtml(text).trim();
    const headingId = createHeadingSlug(textContent);
    const aliases = slug === 'building-the-software-factory-with-the-software-factory' && factoryArticle ? {
      'what-changed': 'before-after',
      'how-much-i-measured': 'investment',
      'what-the-factory-can-reuse': 'changes',
    } : {};
    const id = aliases[headingId] ?? headingId;

    if (depth >= 2 && depth <= 6) {
      toc.push({
        id,
        text: textContent,
        level: depth,
      });
    }

    return `<h${depth} id="${escapeAttribute(id)}">${headingHtml}</h${depth}>`;
  };

  const diagramUses = new Map();

  renderer.code = ({ text, lang }) => {
    const languageLabel = String(lang ?? '').trim().toLowerCase().split(/\s+/)[0];

    if (languageLabel === 'mermaid') {
      const key = diagramKey(text);
      const svg = readDiagram(key);
      diagramSources.set(key, { source: text, slugs: [...new Set([...(diagramSources.get(key)?.slugs ?? []), slug])] });

      if (!svg) {
        console.warn(`Missing pre-rendered Mermaid diagram ${key} in ${slug}. Run npm run blog:diagrams after a build.`);
        return `<figure class="snap-mermaid" data-mermaid-diagram data-mermaid-key="${key}"><pre class="snap-mermaid-source"><code>${escapeHtml(text)}</code></pre></figure>`;
      }

      // A second copy of one diagram in the same article needs its own element ids.
      const use = diagramUses.get(key) ?? 0;
      diagramUses.set(key, use + 1);
      const inlineSvg = use === 0 ? svg : svg.replaceAll(`snap-mermaid-${key}`, `snap-mermaid-${key}-${use}`);

      return `<figure class="snap-mermaid" data-mermaid-diagram data-mermaid-key="${key}"><pre class="snap-mermaid-source" hidden><code>${escapeHtml(text)}</code></pre><div class="snap-mermaid-rendered">${inlineSvg}</div></figure>`;
    }

    return renderCodeBlock({ text, lang, context: slug });
  };

  renderer.link = function ({ href, title: linkTitle, text, tokens }) {
    const linkText = factoryArticle ? this.parser.parseInline(tokens) : text;
    const resolvedHref = String(href ?? '').trim() || '#';
    if (factoryArticle && !/^(?:https:\/\/|\/(?!\/)|#)/i.test(resolvedHref)) {
      throw new Error(`Unsupported link in ${slug}: ${resolvedHref}`);
    }
    const isExternal = /^https?:\/\//i.test(resolvedHref);
    const titleAttribute = linkTitle ? ` title="${escapeAttribute(linkTitle)}"` : '';
    const externalAttributes = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';

    return `<a href="${escapeAttribute(resolvedHref)}"${titleAttribute}${externalAttributes} class="snap-link">${linkText}</a>`;
  };

  renderer.blockquote = function ({ tokens }) {
    // Every article parses the quote's Markdown, so links and emphasis render and callouts are detected.
    const quote = this.parser.parse(tokens);
    return `<blockquote class="snap-blockquote">${quote}</blockquote>`;
  };

  renderer.image = ({ href, title: imageTitle, text }) => {
    const source = String(href ?? '').trim();
    if (factoryArticle && !inlineAssetMap.has(source)) throw new Error(`Unregistered local image in ${slug}: ${source}`);
    const { cleanAltText, className, sizeHint, themed, narrow } = getImageClassInfo(text);
    const titleAttribute = imageTitle ? ` title="${escapeAttribute(imageTitle)}"` : '';

    const renderImage = (imageSource, imageClassName, theme) => {
      // `theme` names the variant: light or dark for themed images, wide or narrow for phone layouts.
      const localAsset = inlineAssetMap.get(imageSource) ?? null;
      const inlineContext = localAsset?.contexts.inline ?? null;
      const themeVariant = theme === 'light' || theme === 'dark';
      const fallbackSizes = themeVariant ? THEMED_IMAGE_SIZES : inlineContext?.sizes ?? IMAGE_CONTEXTS.inline.sizes;
      const layoutSizes = { narrow: NARROW_IMAGE_SIZES, wide: WIDE_LAYOUT_SIZES }[theme];
      const sizes = layoutSizes ?? getInlineSizes(sizeHint, fallbackSizes);

      inlineImages.push({
        source: imageSource,
        alt: cleanAltText,
        title: imageTitle ?? undefined,
        className: imageClassName,
        ...(themeVariant ? { theme } : {}),
        ...(theme === 'wide' || theme === 'narrow' ? { layout: theme } : {}),
        width: localAsset?.width,
        height: localAsset?.height,
        format: localAsset?.format,
        contexts: localAsset?.contexts ?? undefined,
      });

      if (!inlineContext) {
        return `<img src="${escapeAttribute(imageSource)}" alt="${escapeAttribute(cleanAltText)}"${titleAttribute} loading="lazy" decoding="async" class="${escapeAttribute(imageClassName)}" />`;
      }

      return `<img src="${escapeAttribute(inlineContext.src)}" alt="${escapeAttribute(cleanAltText)}"${titleAttribute} loading="lazy" decoding="async" class="${escapeAttribute(imageClassName)}" width="${inlineContext.width}" height="${inlineContext.height}" srcset="${escapeAttribute(inlineContext.srcSet)}" sizes="${escapeAttribute(sizes)}" />`;
    };

    if (themed && narrow) {
      throw new Error(`Image in ${slug} cannot be both themed and narrow: ${source}`);
    }

    // CSS shows the phone layout below 640px and the wide one above; display:none
    // keeps the lazy inactive variant unloaded and out of the accessibility tree.
    if (narrow) {
      const narrowSource = getNarrowSource(source);
      if (!inlineAssetMap.has(source) || !inlineAssetMap.has(narrowSource)) {
        throw new Error(`Narrow image in ${slug} needs local wide and narrow variants: ${source}, ${narrowSource}`);
      }

      // The wide variant is capped below its source size, so the corner icon opens the full source in a dialog.
      const wideAsset = inlineAssetMap.get(source);
      const expand = `<button type="button" class="snap-blog-image-expand" aria-label="Expand figure" data-expand-src="${escapeAttribute(source)}" data-expand-width="${wideAsset.width}" data-expand-height="${wideAsset.height}">${EXPAND_ICON}</button>`;

      return `<span class="snap-blog-narrow-image">${renderImage(source, `${className} snap-blog-image-layout-wide`, 'wide')}${renderImage(narrowSource, `${className} snap-blog-image-layout-narrow`, 'narrow')}${expand}</span>`;
    }

    if (!themed) {
      return renderImage(source, className, undefined);
    }

    // CSS shows one variant for the resolved theme; display:none keeps the lazy
    // inactive variant unloaded and out of the accessibility tree.
    const darkSource = getThemedDarkSource(source);
    if (!inlineAssetMap.has(source) || !inlineAssetMap.has(darkSource)) {
      throw new Error(`Themed image in ${slug} needs local light and dark variants: ${source}, ${darkSource}`);
    }

    return `<span class="snap-blog-themed-image">${renderImage(source, `${className} snap-blog-image-theme-light`, 'light')}${renderImage(darkSource, `${className} snap-blog-image-theme-dark`, 'dark')}</span>`;
  };

  if (factoryArticle) {
    renderer.html = ({ text }) => escapeHtml(text);
  }
  const renderTable = renderer.table;
  renderer.table = function (token) {
    let table = renderTable.call(this, token);
    if (factoryArticle) {
      table = table
        .replaceAll('<th>', '<th scope="col">')
        .replace(/(<tr>\s*)<td>([\s\S]*?)<\/td>/g, '$1<th scope="row">$2</th>');
    } else {
      const gallery = transformMediaGalleryTables(table);
      if (gallery !== table) return gallery;
    }
    const label = token.header.map(({ text }) => stripHtml(text).replace(/\*\*/g, '')).join(', ');
    return `<div class="snap-markdown-table-scroll" role="region" aria-label="${escapeAttribute(label)}" tabindex="0">${table}</div>`;
  };
  const html = await marked.parse(factoryArticle ? rawContent : preprocessMarkdown(rawContent), {
    renderer,
    gfm: true,
    breaks: true,
  });

  return {
    html: transformCalloutBlockquotes(renderGists(html, slug)),
    toc,
    inlineImages,
    slug,
    title,
  };
};

const buildTagFrequencyMap = (posts) => {
  const tagFrequency = new Map();

  for (const post of posts) {
    for (const tag of post.tags ?? []) {
      tagFrequency.set(tag, (tagFrequency.get(tag) ?? 0) + 1);
    }
  }

  return tagFrequency;
};

const getSharedTagScore = (currentPost, candidatePost, tagFrequency) =>
  currentPost.tags.reduce((score, tag) => {
    if (!candidatePost.tags.includes(tag)) {
      return score;
    }

    return score + 1 / (tagFrequency.get(tag) ?? 1);
  }, 0);

const sortRelatedPosts = (a, b) => {
  if (a.sameTopic !== b.sameTopic) {
    return Number(b.sameTopic) - Number(a.sameTopic);
  }

  if (a.sameSeries !== b.sameSeries) {
    return Number(b.sameSeries) - Number(a.sameSeries);
  }

  if (b.sharedTagScore !== a.sharedTagScore) {
    return b.sharedTagScore - a.sharedTagScore;
  }

  return a.date < b.date ? 1 : -1;
};

const buildRelatedSlugs = (posts, currentPost, tagFrequency, limit = 3) => {
  const rankedPosts = posts
    .filter((post) => post.slug !== currentPost.slug)
    .map((post) => ({
      ...post,
      sameTopic: Boolean(currentPost.topicSlug) && currentPost.topicSlug === post.topicSlug,
      sameSeries: Boolean(currentPost.series) && currentPost.series === post.series,
      sharedTagScore: getSharedTagScore(currentPost, post, tagFrequency),
    }))
    .sort(sortRelatedPosts);
  const matchingPosts = rankedPosts.filter((post) => post.sameTopic || post.sameSeries || post.sharedTagScore > 0);
  const selectedPosts = [];
  const selectedSlugs = new Set();

  for (const post of [...matchingPosts, ...rankedPosts]) {
    if (selectedSlugs.has(post.slug)) {
      continue;
    }

    selectedPosts.push(post);
    selectedSlugs.add(post.slug);

    if (selectedPosts.length === limit) {
      break;
    }
  }

  return selectedPosts.map(({ slug }) => slug);
};

const createPostRecord = async ({ fileName, marked, directory = postsDirectory }) => {
  const slug = fileName.replace(/\.md$/, '');
  const fullPath = path.join(directory, fileName);
  const fileContents = fs.readFileSync(fullPath, 'utf8');
  const { data, content: rawContent } = matter(fileContents);
  const factoryArticle = directory === learningDirectory;
  const content = factoryArticle ? resolveFactoryArticleEvidence(rawContent) : rawContent;
  const coverImagePath = typeof data.image === 'string' ? data.image : undefined;
  const readingTime = calculateReadingTime(content);
  const inlineImageSources = extractMarkdownImageReferences(content).filter(isLocalImagePath);
  const coverImage = coverImagePath ? await ensureResponsiveImageAsset(coverImagePath, ['card', 'hero', 'related']) : null;
  const inlineAssetEntries = await Promise.all(
    inlineImageSources.map(async (imagePath) => [imagePath, await ensureResponsiveImageAsset(imagePath, ['inline'])]),
  );
  const inlineAssetMap = new Map(inlineAssetEntries.filter((entry) => entry[1]));
  if (factoryArticle && (!coverImage || !data.imageAlt || !data.title || !data.description || !data.author)) {
    throw new Error(`Missing Software Factory article metadata or cover: ${fileName}`);
  }
  const renderedContent = await renderMarkdownToHtml({
    slug,
    title: typeof data.title === 'string' ? data.title : '',
    rawContent: content,
    inlineAssetMap,
    marked,
    factoryArticle,
  });

  return {
    slug,
    title: typeof data.title === 'string' ? data.title : '',
    seoTitle: typeof data.seoTitle === 'string' ? data.seoTitle.trim() : undefined,
    description: typeof data.description === 'string' ? data.description : '',
    summary: typeof data.summary === 'string' ? data.summary : typeof data.description === 'string' ? data.description : '',
    date: normalizeDate(data.date),
    author: typeof data.author === 'string' ? data.author : '',
    tags: Array.isArray(data.tags) ? data.tags : [],
    topic: typeof data.topic === 'string' ? data.topic : '',
    topicSlug: typeof data.topicSlug === 'string' && knownTopicSlugs.has(data.topicSlug) ? data.topicSlug : '',
    series: typeof data.series === 'string' ? data.series : undefined,
    seriesOrder: Number.isInteger(data.seriesOrder) ? data.seriesOrder : undefined,
    contentType: typeof data.contentType === 'string' ? data.contentType : 'article',
    featured: typeof data.featured === 'boolean' ? data.featured : false,
    image: coverImagePath,
    imageAlt: typeof data.imageAlt === 'string' ? data.imageAlt : '',
    imageWidth: coverImage?.width,
    imageHeight: coverImage?.height,
    coverImage: coverImage ?? undefined,
    readingTime,
    html: renderedContent.html,
    toc: renderedContent.toc,
    inlineImages: renderedContent.inlineImages,
    relatedSlugs: [],
  };
};

const generateArtifacts = async () => {
  const { marked } = await import('marked');
  const fileNames = fs
    .readdirSync(postsDirectory)
    .filter((fileName) => fileName.endsWith('.md') && !fileName.startsWith('.'));

  const posts = await Promise.all(fileNames.map((fileName) => createPostRecord({ fileName, marked })));

  const learningFiles = fs.readdirSync(learningDirectory).filter((file) => file.endsWith('.md'));
  const learning = await Promise.all(learningFiles.map((fileName) =>
    createPostRecord({ fileName, marked, directory: learningDirectory })));
  learning.sort((left, right) => right.date.localeCompare(left.date) || left.slug.localeCompare(right.slug));

  posts.sort(sortPostsByDate);
  const tagFrequency = buildTagFrequencyMap(posts);

  const postsBySlug = Object.fromEntries(posts.map((post) => [post.slug, post]));

  for (const post of posts) {
    const relatedSlugs = buildRelatedSlugs(posts, post, tagFrequency, 3);
    post.relatedSlugs = relatedSlugs;
  }

  const manifest = posts.map((post) => ({
    slug: post.slug,
    title: post.title,
    seoTitle: post.seoTitle,
    description: post.description,
    summary: post.summary,
    date: post.date,
    author: post.author,
    tags: post.tags,
    topic: post.topic,
    topicSlug: post.topicSlug,
    series: post.series,
    seriesOrder: post.seriesOrder,
    contentType: post.contentType,
    featured: post.featured,
    image: post.image,
    imageAlt: post.imageAlt,
    imageWidth: post.imageWidth,
    imageHeight: post.imageHeight,
    coverImage: post.coverImage,
    readingTime: post.readingTime,
    relatedSlugs: post.relatedSlugs,
  }));

  fs.mkdirSync(generatedDirectory, { recursive: true });
  fs.mkdirSync(imageOutputDirectory, { recursive: true });
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  fs.writeFileSync(postsArtifactPath, `${JSON.stringify(postsBySlug, null, 2)}\n`);

  fs.writeFileSync(learningArtifactPath, `${JSON.stringify(learning, null, 2)}\n`);
  fs.writeFileSync(
    diagramListPath,
    `${JSON.stringify(Object.fromEntries([...diagramSources].sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`,
  );

  await writeFeedDiagrams(
    [...diagramSources].filter(([, { slugs }]) => slugs.some((slug) => postsBySlug[slug])).map(([key]) => key),
  );
  await writeFeedImage();

  console.log(`Generated blog manifest for ${posts.length} posts at ${manifestPath}`);
  console.log(`Generated blog post artifacts at ${postsArtifactPath}`);
};

generateArtifacts().catch((error) => {
  console.error('Failed to generate blog manifest:', error);
  process.exit(1);
});
