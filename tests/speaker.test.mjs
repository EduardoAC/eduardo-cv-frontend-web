import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { getResourceAvailability, isIndexableTalk } from '../lib/speaker/resources.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = (filename) => JSON.parse(readFileSync(join(root, filename), 'utf8'));
const appearances = readJson('content/speaker/appearances.json');
const baseline = readJson('tests/fixtures/speaker-inventory.json');
const exportDir = join(root, 'dist');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const asset = (publicPath) => readFileSync(join(exportDir, publicPath));
const page = (route) => asset(route + '.html').toString();
const pathname = (url) => new URL(url, 'https://speaker.test').pathname;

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

test('delivers every talk and its available resources through the static export', () => {
  const catalogue = page('/speaker').split('</main>')[0];
  const sitemap = asset('/sitemap.xml').toString();
  const entries = new Map(Array.from(sitemap.matchAll(/<url>[\s\S]*?<\/url>/g), ([entry]) => [
    pathname(entry.match(/<loc>(.*?)<\/loc>/)[1]), entry,
  ]));
  for (const talk of appearances) {
    const route = '/speaker/' + talk.slug;
    const html = page(route);
    const main = html.split('</main>')[0];
    const visible = new RegExp(`data-appearance-id="${talk.id}"`);
    assert.match(catalogue, visible, `Talk is absent from the archive: ${talk.id}`);
    assert(html.match(/rel="canonical" href="([^"]+)"/).some((url) => url.endsWith(route + '"')));
    const breadcrumb = JSON.parse(main.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(breadcrumb['@type'], 'BreadcrumbList');
    assert.deepEqual(breadcrumb.itemListElement.map(({ item }) => pathname(item)), ['/', '/speaker', route]);
    assert.equal(entries.has(route), isIndexableTalk(talk));
    assert.equal(/name="robots" content="noindex/.test(html), !isIndexableTalk(talk));

    const { video, slides, pending } = getResourceAvailability(talk);
    assert.equal(main.includes('Video available'), !!video);
    assert.equal(main.includes('Slides available'), !!slides);
    assert.equal(main.includes('Recording coming soon'), pending);
    assert.equal(main.includes('href="#recording"'), !!video);
    assert.equal(main.includes('href="#slides"'), !!slides);
    assert.doesNotMatch(main, /<iframe|"@type":"VideoObject"/);
    if (talk.sourceUrl) assert(main.includes(talk.sourceUrl.replaceAll('&', '&amp;')));

    for (const slide of slides?.slides ?? []) {
      assert(entries.get(route).includes(slide.preview.src));
      assert.equal(asset(slide.preview.src).subarray(8, 12).toString(), 'WEBP');
      if (slide.preview.width > 768) {
        assert.equal(asset(slide.preview.src.replace(/\.webp$/, '-768w.webp')).subarray(8, 12).toString(), 'WEBP');
      }
      if (slide.download) assert.equal(asset(slide.download.src).byteLength, slide.download.bytes);
    }
    if (slides) {
      assert(main.includes(`src="${slides.slides[0].preview.src}"`));
      assert(main.includes(`href="${slides.slides[0].download.src}"`));
    }
  }
});
