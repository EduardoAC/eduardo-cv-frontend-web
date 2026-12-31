import { unified } from 'unified';
import rehypeParse from 'rehype-parse';
import rehypeStringify from 'rehype-stringify';
import { SKIP, visit } from 'unist-util-visit';
import type { Element, ElementContent, Root } from 'hast';
import { AUTHOR_NAME } from '../identity';
import { getAbsoluteSiteUrl } from './breadcrumbs';
import { BLOG_FEED_IMAGE_PATH, BLOG_FEED_IMAGE_SIZE, BLOG_FEED_PATH, BLOG_FEED_TITLE } from './feed';
import { formatBlogSeoDateTime } from './seo';

export const SITE_URL = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').replace(/\/$/, '');
const FEED_DESCRIPTION =
  'Articles on frontend architecture, testing strategy, web performance, developer experience and engineering leadership.';

export type FeedPost = {
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  tags?: string[];
  html: string; // rendered article body only, without site chrome
};

export type FeedHtmlOptions = {
  postUrl: string;
  postTitle: string;
  // Returns the site path of a diagram's raster copy, or undefined if none was generated.
  diagramImage?: (key: string) => string | undefined;
};

const URL_PROPS = ['href', 'src', 'poster'] as const;
const DROP = new Set(['script', 'style', 'button', 'noscript']);

const classes = (node: Element): string[] => {
  const value = node.properties.className;
  return Array.isArray(value) ? value.map(String) : [];
};

const text = (node: ElementContent): string =>
  node.type === 'text' ? node.value : node.type === 'element' ? node.children.map(text).join('') : '';

const firstElement = (node: Element, tagName: string): Element | undefined => {
  let found: Element | undefined;
  visit(node, 'element', (child: Element) => {
    if (found) return SKIP;
    if (child.tagName === tagName) found = child;
    return undefined;
  });
  return found;
};

// Mermaid writes a diagram's accTitle and accDescr into the SVG's <title> and <desc>.
const diagramAlt = (figure: Element, postTitle: string): string =>
  [firstElement(figure, 'desc'), firstElement(figure, 'title')]
    .map((node) => (node ? text(node).replace(/\s+/g, ' ').trim() : ''))
    .find(Boolean) ?? `Diagram from the article “${postTitle}”`;

const element = (tagName: string, properties: Element['properties'], children: ElementContent[] = []): Element => ({
  type: 'element',
  tagName,
  properties,
  children,
});

// Importers have no site CSS or scripts, so each site-only construct becomes plain HTML.
const replacement = (node: Element, options: FeedHtmlOptions): Element | null | undefined => {
  if (DROP.has(node.tagName) || node.properties.hidden !== undefined) return null;
  const nodeClasses = classes(node);
  // Themed images ship a light and a dark copy, and narrow images a wide and a phone copy;
  // CSS shows one. Keep the light and the wide copies.
  if (nodeClasses.includes('snap-blog-image-theme-dark') || nodeClasses.includes('snap-blog-image-layout-narrow')) return null;

  if (nodeClasses.includes('snap-code-header')) {
    // Gists label code with a file name, which is worth keeping; a bare language name is not.
    const label = node.children.map(text).join('').replace(/Copy$/, '').trim();
    return /\.\w+$/.test(label) ? element('p', {}, [element('code', {}, [{ type: 'text', value: label }])]) : null;
  }

  const diagramKey = node.properties.dataMermaidKey;
  if (node.tagName === 'figure' && typeof diagramKey === 'string') {
    const src = options.diagramImage?.(diagramKey);
    if (src) {
      return element('figure', {}, [element('img', { src, alt: diagramAlt(node, options.postTitle) })]);
    }
    return element('p', {}, [
      element('a', { href: options.postUrl }, [{ type: 'text', value: 'View this diagram in the original article.' }]),
    ]);
  }

  return undefined;
};

const toAbsolute = (value: string, base: string): string => {
  try {
    return new URL(value, base).href;
  } catch {
    return value;
  }
};

const cleanProperties = (node: Element, postUrl: string) => {
  for (const prop of URL_PROPS) {
    const value = node.properties[prop];
    // Resolving against the post URL also handles "#heading" and "../other-post".
    if (typeof value === 'string') node.properties[prop] = toAbsolute(value, postUrl);
  }
  // src is enough for importers, and srcset would still hold relative URLs.
  delete node.properties.srcSet;
  delete node.properties.sizes;
  delete node.properties.style;
  // Feed readers have their own keyboard handling; the site's focusable code blocks don't apply.
  delete node.properties.tabIndex;
  for (const prop of Object.keys(node.properties)) if (prop.startsWith('data')) delete node.properties[prop];
  // Only a code block's language class means anything outside the site.
  const language = node.tagName === 'code' ? classes(node).filter((name) => name.startsWith('language-')) : [];
  if (language.length) node.properties.className = language;
  else delete node.properties.className;
};

const feedTransform = (options: FeedHtmlOptions) => (tree: Root) => {
  visit(tree, 'element', (node: Element, index, parent) => {
    const next = replacement(node, options);
    if (next !== undefined && parent && index !== undefined) {
      if (next === null) {
        parent.children.splice(index, 1);
        return [SKIP, index];
      }
      parent.children[index] = next;
      cleanProperties(next, options.postUrl);
      for (const child of next.children) if (child.type === 'element') cleanProperties(child, options.postUrl);
      return SKIP;
    }

    if (node.tagName === 'pre') {
      // Syntax highlighting spans mean nothing without the site's CSS; keep their text.
      visit(node, 'element', (span: Element, spanIndex, spanParent) => {
        if (span.tagName !== 'span' || !spanParent || spanIndex === undefined) return undefined;
        spanParent.children.splice(spanIndex, 1, ...span.children);
        return spanIndex;
      });
    }

    cleanProperties(node, options.postUrl);
    return undefined;
  });
};

export const toFeedHtml = (html: string, options: FeedHtmlOptions): string =>
  unified()
    .use(rehypeParse, { fragment: true })
    .use(() => feedTransform(options))
    .use(rehypeStringify)
    .processSync(html)
    .toString();

// XML 1.0 forbids these control characters even when escaped.
const stripControls = (value: string) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
const escapeXml = (value: string) =>
  stripControls(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cdata = (value: string) => `<![CDATA[${stripControls(value).replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
const rssDate = (date: string) => new Date(formatBlogSeoDateTime(date)).toUTCString();

export const getPostUrl = (slug: string): string => getAbsoluteSiteUrl(`/blog/${slug}`, SITE_URL);

export const buildRss = (posts: FeedPost[], diagramImage?: FeedHtmlOptions['diagramImage']): string => {
  const sorted = [...posts].sort((a, b) => Date.parse(formatBlogSeoDateTime(b.publishedAt)) - Date.parse(formatBlogSeoDateTime(a.publishedAt)));
  const items = sorted.map((post) => {
    const url = getPostUrl(post.slug); // must equal the post's canonical URL
    const categories = (post.tags ?? []).map((tag) => `      <category>${escapeXml(tag)}</category>\n`).join('');
    const body = toFeedHtml(post.html, { postUrl: url, postTitle: post.title, diagramImage });
    return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(url)}</link>
      <guid isPermaLink="true">${escapeXml(url)}</guid>
      <dc:creator>${escapeXml(AUTHOR_NAME)}</dc:creator>
      <pubDate>${rssDate(post.publishedAt)}</pubDate>
      <description>${escapeXml(post.description)}</description>
${categories}      <content:encoded>${cdata(body)}</content:encoded>
    </item>`;
  });
  const updated = sorted[0] ? `\n    <lastBuildDate>${rssDate(sorted[0].publishedAt)}</lastBuildDate>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(BLOG_FEED_TITLE)}</title>
    <link>${SITE_URL}/blog</link>
    <description>${escapeXml(FEED_DESCRIPTION)}</description>
    <language>en-GB</language>
    <image>
      <url>${SITE_URL}${BLOG_FEED_IMAGE_PATH}</url>
      <title>${escapeXml(BLOG_FEED_TITLE)}</title>
      <link>${SITE_URL}/blog</link>
      <width>${BLOG_FEED_IMAGE_SIZE}</width>
      <height>${BLOG_FEED_IMAGE_SIZE}</height>
    </image>
    <atom:link href="${SITE_URL}${BLOG_FEED_PATH}" rel="self" type="application/rss+xml" />${updated}
${items.join('\n')}
  </channel>
</rss>
`;
};
