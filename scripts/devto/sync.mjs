#!/usr/bin/env node
// Keeps DEV (dev.to) cross-posts in step with the blog's published posts: sets each
// matched article's cover to its post's image, publishes it if it is a draft, and fixes
// the front matter lines DEV needs for that. Posts that are not on DEV are listed only.
//
// Usage: API_KEY=... node scripts/devto/sync.mjs [--dry-run]
// .github/workflows/devto-sync.yml runs it after each successful main deploy and writes
// its report to the run summary. Reads the posts from the checkout, never the live site,
// whose edge cache can still serve the previous build.
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { coverMatches, matchArticles, planChange, readPosts } from './core.mjs';

const API = 'https://dev.to/api';
const DELAY_MS = 1500;
const SITE_URL = (process.env.SITE_URL ?? 'https://eduardoac.dev').replace(/\/$/, '');
const POSTS_DIRECTORY = fileURLToPath(new URL('../../content/posts/', import.meta.url));
const dryRun = process.argv.includes('--dry-run');

if (!process.env.API_KEY) {
  console.error('API_KEY is not set. In GitHub Actions it comes from the DEV_API_KEY secret.');
  process.exit(2);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const headers = (json) => ({
  'api-key': process.env.API_KEY,
  Accept: 'application/vnd.forem.api-v1+json',
  ...(json ? { 'Content-Type': 'application/json' } : {}),
});

// One DEV request. On HTTP 429 it honours Retry-After and retries once.
const request = async (method, url, body) => {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(url, {
      method,
      headers: headers(body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    if (response.status === 429 && attempt === 0) {
      const seconds = Number(response.headers.get('retry-after'));
      const waitMs = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 30_000;
      console.log(`  HTTP 429: waiting ${waitMs / 1000}s (Retry-After), then retrying once`);
      await sleep(waitMs);
      continue;
    }
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { status: response.status, ok: response.ok, data, text };
  }
};

const errorMessage = (result) =>
  String((result.data && (result.data.error || result.data.errors || result.data.message)) || result.text.slice(0, 300));

const fetchAll = async (kind) => {
  const articles = [];
  for (let page = 1; ; page += 1) {
    const result = await request('GET', `${API}/articles/me/${kind}?per_page=1000&page=${page}`);
    if (!result.ok || !Array.isArray(result.data)) {
      throw new Error(`GET ${kind} page ${page}: HTTP ${result.status}: ${errorMessage(result)}`);
    }
    if (!result.data.length) return articles;
    articles.push(...result.data);
    await sleep(DELAY_MS);
  }
};

// A cover must be public before DEV is pointed at it.
const imageProblem = async (url) => {
  try {
    const response = await fetch(url, { method: 'HEAD', redirect: 'follow' });
    const type = response.headers.get('content-type') ?? '';
    if (response.status !== 200) return `cover returned HTTP ${response.status}`;
    if (!type.startsWith('image/')) return `cover is served as ${type || 'no content type'}`;
    return null;
  } catch (error) {
    return `cover could not be fetched: ${error.message}`;
  }
};

const posts = readPosts(POSTS_DIRECTORY, SITE_URL);
const articles = [...(await fetchAll('unpublished')), ...(await fetchAll('published'))];
const { matches, ambiguous, missing } = matchArticles(posts, articles);
console.log(`${posts.length} posts, ${articles.length} DEV articles, ${matches.length} matched${dryRun ? ' (dry run)' : ''}`);

const report = { updated: [], inStep: 0, failed: [], skipped: [] };
let sent = false;
for (const { post, article } of matches) {
  const plan = planChange(post, article);
  if (!plan) {
    report.inStep += 1;
    continue;
  }
  if (plan.skip) {
    report.skipped.push({ article, reason: plan.skip });
    continue;
  }
  if (plan.update.main_image) {
    const problem = await imageProblem(plan.update.main_image);
    if (problem) {
      report.skipped.push({ article, reason: problem });
      continue;
    }
  }
  const changes = plan.changes.join(', ');
  if (dryRun) {
    console.log(`WOULD UPDATE ${article.id} (${changes}) ${article.title}`);
    report.updated.push({ article, changes, url: article.url });
    continue;
  }
  if (sent) await sleep(DELAY_MS);
  sent = true;
  const result = await request('PUT', `${API}/articles/${article.id}`, { article: plan.update });
  if (!result.ok) {
    report.failed.push({ article, reason: `HTTP ${result.status}: ${errorMessage(result)}` });
    console.log(`FAIL ${article.id} HTTP ${result.status} ${article.title}`);
    continue;
  }
  const updated = result.data ?? {};
  const problems = [
    plan.update.main_image && !coverMatches(updated.cover_image, plan.update.main_image) && 'cover did not change',
    plan.update.published && !(updated.published === true || updated.published_at) && 'still a draft',
    updated.title !== article.title && 'title changed',
  ].filter(Boolean);
  if (problems.length) {
    report.failed.push({ article, reason: `HTTP ${result.status}, but ${problems.join('; ')}` });
    console.log(`FAIL ${article.id} ${problems.join('; ')} ${article.title}`);
    continue;
  }
  report.updated.push({ article, changes, url: updated.url ?? article.url });
  console.log(`OK   ${article.id} (${changes}) ${updated.url ?? ''}`);
}

const escape = (text) => String(text).replace(/\|/g, '\\|');
const link = (title, url) => (url ? `[${escape(title)}](${url})` : escape(title));
const table = (heading, rows, columns, cells) =>
  rows.length
    ? [`### ${heading} (${rows.length})`, '', `| ${columns.join(' | ')} |`, `| ${columns.map(() => '---').join(' | ')} |`, ...rows.map((row) => `| ${cells(row).join(' | ')} |`), '']
    : [];
const summary = [
  `## DEV sync${dryRun ? ' (dry run: nothing was sent)' : ''}`,
  '',
  `${posts.length} posts, ${articles.length} DEV articles, ${matches.length} matched, ${report.inStep} already in step.`,
  '',
  ...table(dryRun ? 'Would update' : 'Updated', report.updated, ['DEV id', 'Article', 'Changes'], ({ article, changes, url }) => [article.id, link(article.title, url), changes]),
  ...table('Failed', report.failed, ['DEV id', 'Article', 'Error'], ({ article, reason }) => [article.id, escape(article.title), escape(reason)]),
  ...table('Skipped', report.skipped, ['DEV id', 'Article', 'Reason'], ({ article, reason }) => [article.id, escape(article.title), escape(reason)]),
  ...table('More than one DEV article matches', ambiguous, ['Post', 'DEV ids'], ({ post, ids }) => [escape(post.title), ids.join(', ')]),
  ...table('Not on DEV yet', missing, ['Post', 'Canonical URL'], (post) => [escape(post.title), post.canonicalUrl]),
].join('\n');

console.log(`\n${summary}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
process.exitCode = report.failed.length ? 1 : 0;
