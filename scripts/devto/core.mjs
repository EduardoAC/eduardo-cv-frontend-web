// Pure logic for keeping DEV (dev.to) cross-posts in step with the blog: which DEV article
// belongs to which post, and what must change on it. scripts/devto/sync.mjs does the I/O.
//
// The sync owns three things on a matched article: its cover, its published state and the
// front matter lines DEV needs to accept them. It never creates, unpublishes or deletes an
// article, and it never touches the title or body text.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';

const absolute = (value, siteUrl) => new URL(value, `${siteUrl}/`).href;
const sameUrl = (a, b) => Boolean(a && b) && a.trim().replace(/\/+$/, '') === b.trim().replace(/\/+$/, '');
const sameTitle = (a, b) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

// Every Markdown file in content/posts is published on /blog and in the feed, at
// /blog/<slug>, with its front matter image as the cover (lib/blog/markdown.ts).
export function readPosts(postsDirectory, siteUrl) {
  return readdirSync(postsDirectory)
    .filter((file) => file.endsWith('.md') && !file.startsWith('.'))
    .sort()
    .map((file) => {
      const { data } = matter(readFileSync(join(postsDirectory, file), 'utf8'));
      const slug = file.replace(/\.md$/, '');
      return {
        slug,
        title: typeof data.title === 'string' ? data.title : '',
        canonicalUrl: absolute(`/blog/${slug}`, siteUrl),
        cover: typeof data.image === 'string' && data.image.trim() ? absolute(data.image.trim(), siteUrl) : null,
      };
    });
}

// Strict matching: the canonical URL first, then the exact title, and only for a DEV
// article that has no canonical URL. A partial word once matched the wrong article.
export function matchArticles(posts, articles) {
  const matches = [];
  const ambiguous = [];
  const missing = [];
  for (const post of posts) {
    let found = articles.filter((article) => sameUrl(article.canonical_url, post.canonicalUrl));
    if (!found.length) found = articles.filter((article) => !article.canonical_url && sameTitle(article.title, post.title));
    if (found.length === 1) matches.push({ post, article: found[0] });
    else if (found.length > 1) ambiguous.push({ post, ids: found.map((article) => article.id) });
    else missing.push(post);
  }
  const claimed = new Map();
  for (const { post, article } of matches) claimed.set(article.id, [...(claimed.get(article.id) ?? []), post.slug]);
  const shared = [...claimed].filter(([, slugs]) => slugs.length > 1);
  if (shared.length) {
    const ids = new Set(shared.map(([id]) => id));
    for (const { post, article } of matches.filter((match) => ids.has(match.article.id))) {
      ambiguous.push({ post, ids: [article.id] });
    }
    return { matches: matches.filter((match) => !ids.has(match.article.id)), ambiguous, missing };
  }
  return { matches, ambiguous, missing };
}

const KNOWN_KEYS = ['title', 'description', 'published', 'tags', 'canonical_url', 'cover_image', 'main_image', 'series', 'date', 'published_at'];
const QUOTED_KEYS = new Set(['title', 'description', 'series']);
const URL_KEYS = new Set(['canonical_url', 'cover_image', 'main_image']);
// A plain YAML scalar cannot hold ": " or " #", or start with an indicator character.
const needsQuotes = (value) => /: | #|:$/.test(value) || /^[[\]{}#&*!|>'"%@`,?:-]/.test(value);
const isQuoted = (value) => /^(["']).*\1$/.test(value);

// DEV reads the front matter at the top of body_markdown before the API fields, so
// `published: false` there keeps an article a draft whatever the request says, and a
// cover_image line overrides main_image. Returns the body with only the lines that must
// change rewritten, the fixes made, or an error when the block cannot be repaired safely.
export function fixFrontMatter(body, { publish, cover }) {
  if (typeof body !== 'string' || !body.startsWith('---\n')) return { body, fixes: [] };
  const lines = body.split('\n');
  const end = lines.indexOf('---', 1);
  if (end === -1) return { body, fixes: [], error: 'front matter has no closing ---' };

  const fixes = [];
  // A URL wrapped onto the next line leaves a line with no key, which DEV rejects with
  // "could not find expected ':'". Join it back onto its key's line.
  const unwrapped = [];
  for (const line of lines.slice(1, end)) {
    const previous = unwrapped.at(-1);
    const previousKey = previous?.match(/^([a-z_]+):/)?.[1];
    if (URL_KEYS.has(previousKey) && line.trim() && !/^[a-z_]+:/.test(line) && !/^(\s|- )/.test(line)) {
      fixes.push(`join the wrapped ${previousKey}`);
      unwrapped[unwrapped.length - 1] = `${previous.trimEnd()}${line.trim()}`;
    } else unwrapped.push(line);
  }

  const front = unwrapped.map((line) => {
    const glued = line.match(/^([a-z_]+):(\S.*)$/);
    if (glued && KNOWN_KEYS.includes(glued[1])) {
      fixes.push(`add a space after ${glued[1]}:`);
      line = `${glued[1]}: ${glued[2]}`;
    }
    const entry = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!entry) return line;
    const [, key, rawValue] = entry;
    const value = rawValue.trim();
    if (QUOTED_KEYS.has(key) && value && !isQuoted(value) && needsQuotes(value)) {
      fixes.push(`quote ${key}`);
      return `${key}: ${JSON.stringify(value)}`;
    }
    if (key === 'published' && publish && value !== 'true') {
      fixes.push('published: true');
      return 'published: true';
    }
    if (key === 'cover_image' && cover && value !== cover) {
      fixes.push('cover_image: feed cover');
      return `cover_image: ${cover}`;
    }
    return line;
  });

  try {
    matter.engines.yaml.parse(front.join('\n'));
  } catch (error) {
    return { body, fixes: [], error: `front matter does not parse after fixes: ${error.message.split('\n')[0]}` };
  }
  if (!fixes.length) return { body, fixes };
  return { body: ['---', ...front, ...lines.slice(end)].join('\n'), fixes };
}

// DEV returns the cover through its image proxy, with the source URL encoded in the path.
export const coverMatches = (current, wanted) =>
  Boolean(current && wanted) && (current === wanted || decodeURIComponent(current).endsWith(`/${wanted}`));

// What must change on one matched article, or null when it is already in step.
export function planChange(post, article) {
  if (!post.cover) return { skip: 'the post has no cover image' };
  const fixed = fixFrontMatter(article.body_markdown, { publish: true, cover: post.cover });
  if (fixed.error) return { skip: fixed.error };
  const update = {};
  const changes = [];
  if (!coverMatches(article.cover_image, post.cover)) {
    update.main_image = post.cover;
    changes.push('cover');
  }
  if (!article.published) {
    update.published = true;
    changes.push('publish');
  }
  if (fixed.fixes.length) {
    update.body_markdown = fixed.body;
    changes.push(...fixed.fixes);
  }
  return changes.length ? { update, changes } : null;
}
