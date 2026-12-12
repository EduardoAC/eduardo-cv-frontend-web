import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { DomUtils } from 'htmlparser2';
import exportedHtml from '../scripts/lib/exported-html.js';
import { getLatestRecordedTalks, getResourceAvailability, getTalkCover, isIndexableTalk } from '../lib/speaker/resources.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = (filename) => JSON.parse(readFileSync(join(root, filename), 'utf8'));
const appearances = readJson('content/speaker/appearances.json');
const baseline = readJson('tests/fixtures/speaker-inventory.json');
const retirements = readJson('content/speaker/url-migrations.json');
const exportDir = join(root, 'dist');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const asset = (publicPath) => readFileSync(join(exportDir, publicPath));
const page = (route) => asset(route + '.html').toString();
const pathname = (url) => new URL(url, 'https://speaker.test').pathname;

const ref = process.env.SPEAKER_BASE_REF ?? (existsSync(join(root, '.git')) ? 'HEAD' : undefined);
test('retains public talk routes and media from the comparison ref', { skip: !ref }, (t) => {
  assert(!ref.startsWith('-'), 'Use a Git ref for SPEAKER_BASE_REF');
  const cataloguePath = 'content/speaker/appearances.json';
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const commit = git('rev-parse', '--verify', `${ref}^{commit}`);
  if (!git('ls-tree', commit, '--', cataloguePath)) return t.skip('The comparison ref predates the speaker catalogue');
  const previous = JSON.parse(git('show', `${commit}:${cataloguePath}`));
  const redirects = asset('/_redirects').toString().split('\n').map((line) => line.trim().split(/\s+/));
  const redirectsPermanently = (source, destination) => redirects.some(([from, to, status]) =>
    from === source && to === destination && ['301', '308'].includes(status));
  const keepPublicAsset = (old, current) => {
    if (!old) return;
    assert(current?.src, `Lost asset ${old.src}`);
    if (old.src !== current.src) {
      assert(redirectsPermanently(old.src, current.src),
        `Missing permanent redirect from ${old.src} to ${current.src}`);
    }
  };
  for (const old of previous) {
    const current = appearances.find(({ id }) => id === old.id);
    assert(current, `Removed talk: ${old.id}`);
    if (current.slug !== old.slug) {
      const retired = retirements.some(({ id, retiredDetailSlug }) => id === old.id && retiredDetailSlug === old.slug);
      for (const suffix of ['', '/']) {
        if (retired) {
          assert(!redirects.some(([from]) => from === '/speaker/' + old.slug + suffix),
            `Retired detail must have no new redirect: ${old.slug}${suffix}`);
          assert(!existsSync(join(exportDir, 'speaker', old.slug + '.html')), `Retired detail was exported: ${old.slug}`);
          continue;
        }
        assert(redirectsPermanently('/speaker/' + old.slug + suffix, '/speaker/' + current.slug),
          `Missing permanent redirect for the previous talk route: ${old.slug}${suffix}`);
      }
    }
    if (old.sourceUrl) assert(current.sourceUrl, `Lost the source for ${old.id}`);
    if (old.recording?.watchUrl) assert(current.recording?.watchUrl, `Lost the recording for ${old.id}`);
    if (old.recording?.thumbnail && !old.deck) assert(getTalkCover(current), `Lost recording artwork for ${old.id}`);
    if (!old.deck) continue;
    assert.equal(current.deck?.id, old.deck.id, `Missing deck: ${old.id}`);
    if (old.deck.sourceFiles) {
      assert.equal(current.deck.sourceFolder, old.deck.sourceFolder, `Changed source folder for ${old.id}`);
      assert.deepEqual(current.deck.sourceFiles, old.deck.sourceFiles, `Changed source images for ${old.id}`);
    }
    for (const [index, slide] of old.deck.slides.entries()) {
      const replacement = current.deck.slides.find(({ id }) => id === slide.id);
      assert(replacement, `Removed slide ${slide.id} from ${old.id}`);
      assert.equal(replacement.number, slide.number ?? index + 1, `Changed source page for ${old.id}/${slide.id}`);
      keepPublicAsset(slide.preview, replacement.preview);
      keepPublicAsset(slide.download, replacement.download);
    }
    keepPublicAsset(old.deck.pdf, current.deck.pdf);
  }
});

test('the previous CityJS April URL points to the canonical talk', () => {
  const previousRoute = '/speaker/cityjs-jsmonthly-april-2025';
  const canonicalRoute = '/speaker/contract-first-development-with-openapi-and-orval';
  const redirects = asset('/_redirects').toString().split(/\r?\n/);
  assert(redirects.includes(`${previousRoute} ${canonicalRoute} 301`));
  assert(redirects.includes(`${previousRoute}/ ${canonicalRoute} 301`));
  assert(!existsSync(join(exportDir, previousRoute + '.html')));
  const sitemap = asset('/sitemap.xml').toString();
  assert(!sitemap.includes(previousRoute));
  assert(sitemap.includes(canonicalRoute));
});

test('the public export excludes private presentation material', () => {
  for (const id of ['react-native-london-may-2025', 'halfstack-london-2025']) {
    const { deck } = appearances.find((appearance) => appearance.id === id);
    assert.equal(deck.pdf, undefined);
  }
  for (const filename of ['makers-do-not-need-guidelines.pdf', 'Shift left in API client generation.pdf',
    'Shift left in API client generation-1.pdf', 'genx-api-halfstack-london-2025-script-recovery.md']) {
    assert(!existsSync(join(exportDir, filename)), filename);
  }
});

test('the public slides directory contains only selected catalogue assets', () => {
  const expected = new Set();
  for (const { deck } of appearances) {
    if (!deck) continue;
    if (deck.pdf) expected.add(deck.pdf.src);
    for (const { preview, download } of deck.slides) {
      expected.add(preview.src);
      if (preview.width > 768) expected.add(preview.src.replace(/\.webp$/, '-768w.webp'));
      if (download) expected.add(download.src);
    }
  }
  const published = new Set(readdirSync(join(exportDir, 'slides'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => '/' + relative(exportDir, join(entry.parentPath, entry.name)).split(sep).join('/')));
  assert.deepEqual([...published].sort(), [...expected].sort());
});

test('keeps every protected talk, recording, slide and original source export', () => {
  for (const expected of baseline.appearances) {
    const talk = appearances.find(({ id }) => id === expected.id);
    assert(talk, `Missing talk: ${expected.id}`);
    assert.equal(talk.slug, expected.slug);
    for (const [field, value] of Object.entries(expected.metadata)) {
      assert.equal(talk[field] ?? null, value, `Changed ${field} in ${expected.id}`);
    }
    if (expected.recording) assert.equal(talk.recording?.watchUrl, expected.recording);
    if (expected.deckId) {
      assert.equal(talk.deck?.id, expected.deckId, `Missing deck: ${expected.id}`);
      const slideIds = new Set(talk.deck.slides.map(({ id }) => id));
      for (const id of expected.slides) assert(slideIds.has(id), `Missing slide ${id} in ${expected.id}`);
    }
  }
  const legacySources = new Set(baseline.sources.map(({ folder }) => basename(folder)));
  for (const { deck } of appearances) {
    if (!deck?.sourceFolder || legacySources.has(deck.sourceFolder)) continue;
    assert.equal(deck.sourceFiles?.length, deck.slides.length, `Missing source checksums for ${deck.sourceFolder}`);
  }
  for (const { folder, count, sha256 } of baseline.sources) {
    const dir = join(root, folder);
    const files = readdirSync(dir).filter((name) => /\.(?:png|jpe?g)$/i.test(name))
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    assert.equal(files.length, count);
    assert.equal(hash(files.map((name) => hash(readFileSync(join(dir, name)))).join('')), sha256);
  }
});

test('resolves all five availability states from content', () => {
  const deck = appearances.find((talk) => talk.deck).deck;
  const video = { status: 'available', watchUrl: 'https://example.com/recording' };
  const pending = { status: 'pending', confirmation: 'Test fixture for a confirmed recording' };
  assert.deepEqual(getResourceAvailability({ recording: video, deck }), { video, slides: deck, pending: false });
  assert.deepEqual(getResourceAvailability({ deck }), { video: undefined, slides: deck, pending: false });
  assert.deepEqual(getResourceAvailability({ recording: video }), { video, slides: undefined, pending: false });
  assert.deepEqual(getResourceAvailability({}), { video: undefined, slides: undefined, pending: false });
  assert.deepEqual(getResourceAvailability({ recording: pending }), { video: undefined, slides: undefined, pending: true });
  assert.equal(isIndexableTalk({}), false);
  assert.equal(isIndexableTalk({ recording: pending }), false);
  assert.equal(isIndexableTalk({ deck }), true);
  assert.equal(isIndexableTalk({ recording: video }), true);
});

test('selects up to three recent dated video appearances apart from the lead', () => {
  const recording = { status: 'available', watchUrl: 'https://example.test/video' };
  const older = { id: 'older', date: '2025-02-05', recording };
  const current = { id: 'current', date: '2026-11-04', recording };
  const sameMonth = { id: 'month', date: '2026-11', recording };
  const podcast = { id: 'podcast', date: '2026-09-04', format: 'podcast', recording };
  const featured = { id: 'featured', date: '2027-01-03', recording };
  const excluded = [
    featured,
    { id: 'pending', date: '2027-01-02', recording: { status: 'pending', confirmation: 'Awaiting publisher' } },
    { id: 'slides-only', date: '2027-01-01', deck: {} },
    { id: 'demonstration', date: '2026-12-02', format: 'demonstration', recording },
    { id: 'undated', recording },
  ];
  const options = Object.freeze([older, sameMonth, ...excluded, podcast, current]);

  assert.deepEqual(getLatestRecordedTalks(options, featured.id), [current, sameMonth, podcast]);
  assert.deepEqual(getLatestRecordedTalks([older, current, featured], featured.id), [current, older]);
  assert.deepEqual(getLatestRecordedTalks(excluded, featured.id), []);
});

test('delivers every talk and its available resources through the static export', () => {
  const catalogue = page('/speaker').split('</main>')[0];
  const discovery = JSON.parse(catalogue.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const listedRoutes = new Set(discovery.mainEntity.itemListElement.map(({ url }) => pathname(url)));
  const sitemap = asset('/sitemap.xml').toString();
  const entries = new Map(Array.from(sitemap.matchAll(/<url>[\s\S]*?<\/url>/g), ([entry]) => [
    pathname(entry.match(/<loc>(.*?)<\/loc>/)[1]), entry,
  ]));
  for (const talk of appearances) {
    const route = '/speaker/' + talk.slug;
    const html = page(route);
    const main = html.split('</main>')[0];
    const visible = new RegExp(`data-appearance-id="${talk.id}"`);
    assert.equal(visible.test(catalogue), talk.format !== 'demonstration', `Unexpected archive inclusion for ${talk.id}`);
    assert.equal(listedRoutes.has(route), talk.format !== 'demonstration', `Unexpected structured collection inclusion for ${talk.id}`);
    assert(html.match(/rel="canonical" href="([^"]+)"/).some((url) => url.endsWith(route + '"')));
    const breadcrumb = JSON.parse(main.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(breadcrumb['@type'], 'BreadcrumbList');
    assert.deepEqual(breadcrumb.itemListElement.map(({ item }) => pathname(item)), ['/', '/speaker', route]);
    assert.equal(entries.has(route), isIndexableTalk(talk));
    assert.equal(/name="robots" content="noindex/.test(html), !isIndexableTalk(talk));

    const { video, slides, pending } = getResourceAvailability(talk);
    assert.equal(main.includes('Recording coming soon'), pending);
    assert.equal(main.includes('href="#recording"'), !!video);
    assert.equal(main.includes('href="#slides"'), !!slides);
    assert.doesNotMatch(main, /<iframe|"@type":"VideoObject"/);
    if (video) assert(main.includes(`href="${video.watchUrl.replaceAll('&', '&amp;')}"`));
    if (talk.sourceUrl) assert(main.includes(talk.sourceUrl.replaceAll('&', '&amp;')));
    const resources = [...talk.detail?.resources ?? [],
      ...talk.detail?.sectionGroup?.sections.flatMap((section) => section.resources ?? []) ?? []];
    for (const resource of resources) {
      const target = appearances.find(({ id }) => id === resource.appearanceId);
      const href = resource.href ?? '/speaker/' + target.slug;
      assert(main.includes(`href="${href.replaceAll('&', '&amp;')}"`), `Missing talk resource: ${href}`);
    }

    const slideText = main.match(/<details[^>]*id="slide-notes"[^>]*>([\s\S]*?)<\/details>/)?.[1];
    for (const slide of slides?.slides ?? []) {
      assert(slideText?.includes(`id="slide-${slide.id}"`), `Missing server-rendered text alternative for ${slide.id}`);
      assert(slideText.includes(`href="${slide.preview.src}"`));
      assert(entries.get(route).includes(slide.preview.src));
      assert.equal(asset(slide.preview.src).subarray(8, 12).toString(), 'WEBP');
      if (slide.preview.width > 768) {
        assert.equal(asset(slide.preview.src.replace(/\.webp$/, '-768w.webp')).subarray(8, 12).toString(), 'WEBP');
      }
      if (slide.download) assert.equal(asset(slide.download.src).byteLength, slide.download.bytes);
    }
    if (slides) {
      assert(main.includes(`src="${slides.slides[0].preview.src}"`));
      if (slides.slides[0].download) assert(main.includes(`href="${slides.slides[0].download.src}"`));
      if (slides.pdf) {
        const pdf = asset(slides.pdf.src);
        assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
        assert.equal(pdf.byteLength, slides.pdf.bytes);
        assert(main.includes(`href="${slides.pdf.src}"`));
      }
    }
  }
});

test('articles link back to appearances for both plain slugs and labelled references', () => {
  const site = exportedHtml.resolveExport(exportDir, 'https://eduardoac.dev');
  for (const { slug, detail } of appearances) {
    for (const article of detail?.relatedArticles ?? []) {
      const articleSlug = typeof article === 'string' ? article : article.slug;
      const postRoute = `/blog/${articleSlug}`;
      const talkRoute = `/speaker/${slug}`;
      const post = site.page(postRoute);
      const articleContent = post?.withTag('article')[0];
      const anchors = articleContent ? DomUtils.findAll((node) => node.name === 'a' && node.attribs.href === talkRoute, articleContent.children) : [];
      assert.equal(anchors.length, 1, `${postRoute} should link once to ${talkRoute}`);
    }
  }
});

test('Mentorship at Scale keeps its canonical identity, authentic poster, takeaways and mentoring return path', () => {
  const site = exportedHtml.resolveExport(exportDir, 'https://eduardoac.dev');
  const talk = appearances.find(({ id }) => id === 'mentorship-at-scale');
  const page = site.page('/speaker/software-engineering-mentorship-career-progression-and-burnout');
  assert.equal(talk.title, 'Mentorship at Scale with Eduardo Aparicio Cardenes');
  assert.equal(talk.date, '2025-08-24');
  assert.equal(talk.recording.youtubeId, 'e67nrLKoP-k');
  assert.equal(page.withTag('h1')[0] && DomUtils.textContent(page.withTag('h1')[0]), talk.title);
  assert.equal(page.withTag('iframe').length, 0, 'The player stays idle until activated');
  const recording = page.elements.find(node => node.attribs?.id === 'recording');
  const poster = recording && DomUtils.findOne(node => node.name === 'img', recording.children);
  const posterVariants = readJson('generated/site-image-manifest.json')[talk.recording.thumbnail.src].variants.map(({ src }) => src);
  const renderedPosterVariants = poster?.attribs.srcset.split(', ').map(candidate => candidate.split(' ')[0]) ?? [];
  assert(renderedPosterVariants.length >= 4);
  assert(renderedPosterVariants.every(src => posterVariants.includes(src)), 'Rendered candidates come from the registered source variants');
  const takeaways = page.elements.find(node => node.attribs?.['aria-labelledby'] === 'talk-takeaways');
  assert.equal(DomUtils.textContent(DomUtils.findOne(node => node.name === 'h2', takeaways.children)), 'What we explore in this conversation');
  assert.equal(DomUtils.findAll(node => node.name === 'li', takeaways.children).length, 6);
  const mentoringPath = page.elements.find(node => node.attribs?.['aria-labelledby'] === 'mentor-next-step');
  const mentorLink = mentoringPath && DomUtils.findOne(node => node.name === 'a' && node.attribs.href === '/mentoring', mentoringPath.children);
  assert.equal(DomUtils.textContent(mentorLink), 'Explore mentoring');
  assert(!page.elements.some(node => node.name === 'a' && /[?&]t=\d/.test(node.attribs.href ?? '')),
    'No unverified chapter links are published');
});
