const assert = require('node:assert/strict');
const { readFile, realpath, stat } = require('node:fs/promises');
const path = require('node:path');
const { isDeepStrictEqual, parseArgs } = require('node:util');
const sharp = require('sharp');
const { assetDirectory, deckFilename, downloadFilename, isDetailSlug, isKey, previewFilename, smallPreviewPath } = require('./lib/speaker-slide-images');

const publicDir = path.join(__dirname, '../public');
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isTextList = (value) => Array.isArray(value) && value.every(isText);
const isLocalFile = (src) => typeof src === 'string' && /^\/[a-z0-9][a-z0-9/_.-]*$/.test(src) && !src.includes('..') && !/(?:^|\/)\.(?:\/|$)|\/\//.test(src);

async function locateMedia(src, roots) {
  for (const root of roots) {
    const file = path.join(root, src);
    try {
      if ((await stat(file)).isFile()) {
        assert((await realpath(file)).startsWith((await realpath(root)) + path.sep), `Media escapes its asset directory: ${src}`);
        return file;
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  throw new Error(`Missing media: ${src}`);
}

function validateKeys(items, label, valid = isKey) {
  const seen = new Set();
  for (const key of items) {
    assert(valid(key) && !seen.has(key), `Invalid or duplicate ${label}: ${key}`);
    seen.add(key);
  }
}

function validateHttps(value, label) {
  assert(isText(value), `Invalid ${label}`);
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

async function validateImage(image, roots) {
  assert(isRecord(image) && (image.credit === undefined || isText(image.credit)), 'Image credit must be nonempty text when supplied');
  assert(isLocalFile(image.src) && isText(image.alt), 'Image needs a local file and alt text');
  const { width, height, format } = await sharp(await locateMedia(image.src, roots)).metadata();
  assert(['png', 'webp', 'jpeg'].includes(format), `Unsupported preview format: ${image.src}`);
  assert(width === image.width && height === image.height, `Incorrect dimensions: ${image.src}`);
}

async function validateAsset(asset, root, filename, format, roots) {
  assert(isLocalFile(asset.src) && asset.src === root + filename &&
    asset.format === format, `Invalid ${format} asset: ${asset.src}`);
  const file = await locateMedia(asset.src, roots);
  const metadata = await stat(file);
  assert(metadata.isFile() && metadata.size > 0 && metadata.size === asset.bytes, `Incorrect file size: ${asset.src}`);
  if (format === 'png') {
    assert.equal((await sharp(file).metadata()).format, 'png', `Invalid PNG: ${asset.src}`);
  } else {
    assert.equal((await readFile(file)).subarray(0, 5).toString(), '%PDF-', `Invalid PDF: ${asset.src}`);
  }
}

async function validateDeck(deck, { id: appearanceId, date }, roots) {
  const root = `/${assetDirectory(deck, date)}/`;
  assert(isKey(deck.id) && isKey(deck.revision) && deck.appearanceId === appearanceId &&
    deck.exportStatus === 'approved-public' && (deck.sourceFolder === undefined || isKey(deck.sourceFolder)),
    'Deck requires a public revision for this appearance');
  assert(deck.credit === undefined || isText(deck.credit), 'Deck credit must be nonempty text');
  assert(Array.isArray(deck.slides) && deck.slides.length > 0, 'A deck needs at least one published slide');
  if (deck.sourceFiles !== undefined) {
    assert(deck.sourceFolder && Array.isArray(deck.sourceFiles) && deck.sourceFiles.length === deck.slides.length &&
      deck.sourceFiles.every((file) => isRecord(file) && isText(file.filename) && /^[^.][^/\\]*\.(png|jpe?g)$/i.test(file.filename) &&
        typeof file.sha256 === 'string' && /^[a-f0-9]{64}$/.test(file.sha256)),
    'Invalid source file inventory');
  }
  validateKeys(deck.slides.map(({ id }) => id), 'slide IDs');
  assert(deck.slides.every(({ number }, index) => number === index + 1), 'Slide numbers must follow source order');
  const assets = [...deck.slides.flatMap(({ download }) => download ?? []), ...(deck.pdf ? [deck.pdf] : [])];
  validateKeys(assets.map(({ id }) => id), 'asset IDs');
  for (const slide of deck.slides) {
    assert(isText(slide.title) && isText(slide.caption) && slide.preview.src === root + previewFilename(slide, deck),
      'Slide needs a title, context and revision-specific preview');
    assert(slide.notes === undefined || isText(slide.notes), 'Slide notes must be nonempty text');
    await validateImage(slide.preview, roots);
    if (slide.preview.width > 768) {
      const small = await locateMedia(smallPreviewPath(slide.preview.src), roots);
      assert.equal((await sharp(small).metadata()).width, 768, `Invalid mobile preview: ${slide.preview.src}`);
    }
    if (slide.download) await validateAsset(slide.download, root, downloadFilename(deck, date, slide), 'png', roots);
  }
  if (deck.pdf) await validateAsset(deck.pdf, root, deckFilename(deck, date), 'pdf', roots);
}

function validateResources(resources, appearanceId, appearanceIds) {
  assert(resources === undefined || Array.isArray(resources), 'Talk resources must be a list');
  const destinations = new Set();
  for (const resource of resources ?? []) {
    assert(isRecord(resource) && isText(resource.title), 'Talk resources need a title');
    const { href, appearanceId: targetId } = resource;
    if (targetId !== undefined) {
      assert(href === undefined && targetId !== appearanceId && appearanceIds.has(targetId), `Invalid related appearance: ${targetId}`);
    } else {
      assert(isText(href), 'Talk resources need a URL or an appearance ID');
      if (!/^\/(?!\/)[^\s\\]*$/.test(href)) validateHttps(href, 'talk resource URL');
    }
    const destination = targetId === undefined ? href : `appearance:${targetId}`;
    assert(!destinations.has(destination), 'Duplicate talk resource destination');
    destinations.add(destination);
  }
}

async function validateAppearance(appearance, { roots, articleSlugs, appearanceIds, before }) {
  const { status, format, title, shortTitle, seo, event, location, premise, sourceUrl, familyKey, workKey, cover, recording, deck, detail, slug } = appearance;
  assert(!['index', 'index.html'].includes(slug), 'Route collides with the speaker index');
  assert((status === 'delivered' || (status === 'presentation' && deck) ||
    (status === 'published' && format === 'podcast' && sourceUrl && recording?.status === 'available') ||
    status === 'upcoming') &&
    isText(title) && isKey(familyKey), 'Expected a delivered appearance or a sourced presentation deck');
  // An accepted talk that has not happened yet: an official listing and a day, and nothing from the delivery.
  assert(status !== 'upcoming' || (format && format !== 'podcast' && format !== 'demonstration' && sourceUrl &&
    appearance.datePrecision === 'day' && !deck && !recording),
    'An upcoming talk needs a talk format, its event listing and day, and no slides or recording until it is delivered');
  assert(format === undefined || ['conference', 'meetup', 'podcast', 'demonstration'].includes(format), 'Invalid appearance format');
  assert(format !== 'podcast' || status === 'published', 'Podcast releases require published status');
  assert(workKey === undefined || isKey(workKey), 'Invalid work identifier');
  assert([shortTitle, event, location, premise].every((value) => value === undefined || isText(value)), 'Invalid presentation metadata');
  if (seo !== undefined) {
    assert(isRecord(seo) && [seo.title, seo.description, seo.subject].every(isText) &&
      !seo.title.includes(' | Eduardo Aparicio Cardenes'), 'SEO needs a title without the author suffix, a description and a subject');
  }
  validateDate(appearance);
  if (sourceUrl !== undefined) validateHttps(sourceUrl, 'appearance source');
  if (cover !== undefined && !isDeepStrictEqual(cover, before?.cover)) await validateImage(cover, roots);
  if (recording !== undefined) assert(isRecord(recording), 'Recording must be an object');
  if (before?.recording?.status === 'available') {
    assert(recording?.status === 'available', 'Keep the existing available recording when updating a talk');
  }
  if (recording?.status === 'available') {
    validateHttps(recording.watchUrl, 'watch URL');
    if (recording.youtubeId !== undefined) {
      assert(isText(recording.youtubeId) && /^[a-zA-Z0-9_-]{11}$/.test(recording.youtubeId), 'Invalid YouTube ID');
    }
    if (recording.thumbnail !== undefined) {
      assert(isRecord(recording.thumbnail) && isText(recording.thumbnail.credit), 'Recording image needs a credit');
      if (!isDeepStrictEqual(recording.thumbnail, before?.recording?.thumbnail)) await validateImage(recording.thumbnail, roots);
    }
  } else if (recording) {
    assert(recording.status === 'pending' && isText(recording.confirmation) && !recording.watchUrl &&
      !recording.youtubeId && !recording.thumbnail, 'A pending recording requires documented confirmation');
  }
  if (deck && !isDeepStrictEqual(deck, before?.deck)) await validateDeck(deck, appearance, roots);
  if (detail !== undefined) {
    assert(isRecord(detail) && isTextList(detail.background) && detail.background.length > 0, 'Detail needs background');
    assert(detail.takeaways === undefined || isTextList(detail.takeaways), 'Invalid takeaways');
    assert(detail.takeawaysTitle === undefined || isText(detail.takeawaysTitle), 'Invalid takeaways title');
    assert(detail.takeawaysTitle === undefined || detail.takeaways?.length, 'A takeaways title needs takeaways');
    if (detail.playbook !== undefined) {
      const { title, steps } = detail.playbook ?? {};
      assert(isText(title) && isTextList(steps) && steps.length > 0, 'An ordered playbook needs a title and steps');
    }
    assert(detail.conclusion === undefined || isText(detail.conclusion), 'Conclusion must be nonempty text');
    assert(detail.relatedArticles === undefined || Array.isArray(detail.relatedArticles), 'Invalid related articles');
    const relatedSlugs = new Set();
    for (const related of detail.relatedArticles ?? []) {
      assert(isText(related) || (isRecord(related) && isText(related.slug) && isText(related.title)), 'Invalid related article or label');
      const slug = typeof related === 'string' ? related : related.slug;
      assert(articleSlugs.has(slug), `Unknown related article: ${slug}`);
      assert(!relatedSlugs.has(slug), `Duplicate related article: ${slug}`);
      relatedSlugs.add(slug);
    }
    const hasParagraphs = (value) => isText(value) || (isTextList(value) && value.length > 0);
    assert(detail.introduction === undefined || hasParagraphs(detail.introduction), 'Invalid detail introduction');
    if (detail.sectionGroup !== undefined) {
      const { title, sections } = detail.sectionGroup ?? {};
      assert((title === undefined || isText(title)) && Array.isArray(sections) && sections.length > 0, 'Detail section group needs sections and an optional title');
      const titles = new Set();
      for (const section of sections) {
        assert(isRecord(section) && isText(section.title) && hasParagraphs(section.body) && !titles.has(section.title),
          'Each detail section needs a unique title and text');
        titles.add(section.title);
        validateResources(section.resources, appearance.id, appearanceIds);
      }
    }
    validateResources(detail.resources, appearance.id, appearanceIds);
  }
}

function validateCatalogueKeys(appearances) {
  validateKeys(appearances.map(({ id }) => id), 'appearance IDs');
  validateKeys(appearances.map(({ slug }) => slug), 'appearance routes', isDetailSlug);
  const decks = appearances.flatMap(({ deck, date }) => deck ? [assetDirectory(deck, date)] : []);
  const seen = new Set();
  for (const directory of decks) {
    assert(!seen.has(directory), `Duplicate speaker asset directories: ${directory}`);
    seen.add(directory);
  }
  return decks.length;
}

function validateEditorial(appearances, { featured }) {
  const appearance = appearances.find((item) => item.id === featured);
  assert(appearance && appearance.format !== 'demonstration' && isText(appearance.premise),
    `Featured appearance needs to be a talk or conversation with a description: ${featured}`);
  assert(appearance.deck?.slides[0] || appearance.cover ||
    (appearance.recording?.status === 'available' && appearance.recording.thumbnail),
    `Featured talk needs an opening slide or approved artwork: ${featured}`);
}

async function main() {
  const { values } = parseArgs({ options: {
    id: { type: 'string' }, catalogue: { type: 'string' }, public: { type: 'string' },
  } });
  const appearances = values.catalogue ? JSON.parse(await readFile(values.catalogue, 'utf8')) : require('../content/speaker/appearances.json');
  const editorial = require('../content/speaker/editorial.json');
  const blog = require('../generated/blog-manifest.json');
  const articleSlugs = new Set(blog.map(({ slug }) => slug));
  const appearanceIds = new Set(appearances.map(({ id }) => id));
  const roots = [values.public ? path.resolve(values.public) : publicDir];
  const selected = values.id ? appearances.filter(({ id }) => id === values.id) : appearances;
  assert(!values.id || selected.length, `Unknown appearance ID: ${values.id}`);
  const count = validateCatalogueKeys(appearances);
  validateEditorial(appearances, editorial);
  for (const appearance of selected) {
    try {
      await validateAppearance(appearance, { roots, articleSlugs, appearanceIds });
    } catch (error) {
      throw new Error(`[${appearance.id}] /speaker/${appearance.slug}: ${error.message}`, { cause: error });
    }
  }
  console.log(values.id ? `Validated ${values.id} and catalogue uniqueness.` :
    `Validated ${appearances.length} speaker appearances and ${count} slide decks.`);
}

module.exports = { validateAppearance, validateCatalogueKeys };
if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
