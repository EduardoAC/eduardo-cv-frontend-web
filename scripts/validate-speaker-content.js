const assert = require('node:assert/strict');
const { readFile, stat } = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const { assetDirectory, deckFilename, downloadFilename, isKey, isSlideNumber, previewFilename } = require('./lib/speaker-slide-images');
const appearances = require('../content/speaker/appearances.json');
const blog = require('../generated/blog-manifest.json');

const publicDir = path.join(__dirname, '../public');
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isLocalFile = (src) => typeof src === 'string' && /^\/[a-z0-9][a-z0-9/_.-]*$/.test(src) && !src.includes('..');

function validateKeys(items, label) {
  assert(items.every(isKey) && new Set(items).size === items.length, `Invalid or duplicate ${label}`);
}

function validateHttps(value, label) {
  const url = new URL(value);
  assert(url.protocol === 'https:' && url.hostname && !url.username && !url.password, `Invalid ${label}`);
}

function validateDate({ date, datePrecision }) {
  if (date === undefined) {
    assert(datePrecision === undefined, 'Date precision needs a date');
    return;
  }
  const month = datePrecision === 'month';
  assert(month ? /^\d{4}-\d{2}$/.test(date) : datePrecision === 'day' && /^\d{4}-\d{2}-\d{2}$/.test(date),
    'Date and date precision disagree');
  const full = month ? `${date}-01` : date;
  assert.equal(new Date(full).toISOString().slice(0, 10), full, 'Invalid calendar date');
}

async function validateImage(image) {
  assert(isLocalFile(image.src) && isText(image.alt), 'Image needs a local file and alt text');
  const { width, height, format } = await sharp(path.join(publicDir, image.src)).metadata();
  assert(['png', 'webp', 'jpeg'].includes(format), `Unsupported preview format: ${image.src}`);
  assert(width === image.width && height === image.height, `Incorrect dimensions: ${image.src}`);
}

async function validateAsset(asset, root, filename, format) {
  assert(isLocalFile(asset.src) && asset.src === root + filename &&
    asset.format === format, `Invalid ${format} asset: ${asset.src}`);
  const file = path.join(publicDir, asset.src);
  const metadata = await stat(file);
  assert(metadata.isFile() && metadata.size > 0 && metadata.size === asset.bytes, `Incorrect file size: ${asset.src}`);
  if (format === 'png') {
    assert.equal((await sharp(file).metadata()).format, 'png', `Invalid PNG: ${asset.src}`);
  } else {
    assert.equal((await readFile(file)).subarray(0, 5).toString(), '%PDF-', `Invalid PDF: ${asset.src}`);
  }
}

async function validateDeck(deck, { id: appearanceId, date }) {
  const root = `/${assetDirectory(deck, date)}/`;
  assert(isKey(deck.id) && isKey(deck.revision) && deck.appearanceId === appearanceId &&
    deck.exportStatus === 'approved-public', 'Deck requires a public revision for this appearance');
  assert(deck.slides.length > 0, 'A deck needs at least one published slide');
  validateKeys(deck.slides.map(({ id }) => id), 'slide IDs');
  const numbers = deck.slides.map(({ number }) => number);
  assert(numbers.every(isSlideNumber) && new Set(numbers).size === numbers.length, 'Invalid or duplicate source slide numbers');
  const assets = [...deck.slides.flatMap(({ download }) => download ?? []), ...(deck.pdf ? [deck.pdf] : [])];
  validateKeys(assets.map(({ id }) => id), 'asset IDs');
  for (const slide of deck.slides) {
    assert(isText(slide.title) && isText(slide.caption) && slide.preview.src === root + previewFilename(slide),
      'Slide needs a title, context and revision-specific preview');
    await validateImage(slide.preview);
    if (slide.preview.width > 768) {
      const small = path.join(publicDir, slide.preview.src.replace(/\.webp$/, '-768w.webp'));
      assert.equal((await sharp(small).metadata()).width, 768, `Invalid mobile preview: ${slide.preview.src}`);
    }
    if (slide.download) await validateAsset(slide.download, root, downloadFilename(deck, date, slide), 'png');
  }
  if (deck.pdf) await validateAsset(deck.pdf, root, deckFilename(deck, date), 'pdf');
}

async function validateAppearance(appearance) {
  const { status, title, event, location, premise, sourceUrl, familyKey, cover, recording, deck, detail, slug } = appearance;
  assert(!['index', 'index.html'].includes(slug), 'Route collides with the speaker index');
  assert((status === 'delivered' || (status === 'presentation' && deck)) &&
    isText(title) && isKey(familyKey), 'Expected a delivered appearance or a sourced presentation deck');
  assert([event, location, premise].every((value) => value === undefined || isText(value)), 'Invalid presentation metadata');
  validateDate(appearance);
  if (sourceUrl) validateHttps(sourceUrl, 'appearance source');
  if (cover) await validateImage(cover);
  if (recording?.status === 'available') {
    validateHttps(recording.watchUrl, 'watch URL');
    if (recording.youtubeId) assert(/^[a-zA-Z0-9_-]{11}$/.test(recording.youtubeId), 'Invalid YouTube ID');
    if (recording.thumbnail) {
      assert(isText(recording.thumbnail.credit), 'Recording image needs a credit');
      await validateImage(recording.thumbnail);
    }
  } else if (recording) {
    assert(recording.status === 'pending' && isText(recording.confirmation) && !recording.watchUrl &&
      !recording.youtubeId && !recording.thumbnail, 'A pending recording requires documented confirmation');
  }
  if (deck) await validateDeck(deck, appearance);
  if (detail) {
    assert(detail.background.length > 0 && detail.background.every(isText), 'Detail needs background');
    assert(!detail.takeaways || detail.takeaways.every(isText), 'Invalid takeaway');
    for (const related of detail.relatedArticles ?? []) {
      assert(blog.some((post) => post.slug === related), `Unknown related article: ${related}`);
    }
  }
}

async function main() {
  validateKeys(appearances.map(({ id }) => id), 'appearance IDs');
  validateKeys(appearances.map(({ slug }) => slug), 'appearance routes');
  const decks = appearances.flatMap(({ deck, date }) => deck ? [assetDirectory(deck, date)] : []);
  assert(new Set(decks).size === decks.length, 'Duplicate speaker asset directories');
  for (const appearance of appearances) {
    try {
      await validateAppearance(appearance);
    } catch (error) {
      throw new Error(`${appearance.slug}: ${error.message}`, { cause: error });
    }
  }
  console.log(`Validated ${appearances.length} speaker appearances and ${decks.length} slide decks.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
