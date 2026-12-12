const { createHash } = require('node:crypto');
const { mkdir, readFile, readdir, rename, rm, stat } = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

const isKey = (value) => typeof value === 'string' && value.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const isDetailSlug = (value) => typeof value === 'string' && value.length <= 128 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const isSlideNumber = (number) => Number.isSafeInteger(number) && number > 0;
const assetDirectory = ({ talkSlug }, date) => {
  if (!isKey(talkSlug) || (date !== undefined && (typeof date !== 'string' || !/^\d{4}-\d{2}(?:-\d{2})?$/.test(date)))) {
    throw new Error('Invalid slide asset slug or date');
  }
  return `slides/${talkSlug}${date ? `-${date}` : ''}`;
};
const slideNumber = ({ number }) => String(number).padStart(2, '0');
const previewFilename = (slide, deck) => `${slide.download || deck?.sourceFolder ? '' : 'preview-'}${slideNumber(slide)}-${slide.id}.webp`;
const slideFilename = ({ talkSlug }, date, slide) => `${slideNumber(slide)}-${talkSlug}-${slide.id}${date ? `-${date}` : ''}.png`;
const downloadFilename = (deck, date, slide) =>
  (deck.sourceFolder ? 'downloads/' : '') + slideFilename(deck, date, slide);
const deckFilename = ({ talkSlug }, date) => `${talkSlug}-slides${date ? `-${date}` : ''}.pdf`;
const writePreview = (source, output) => sharp(source).autoOrient()
  .resize({ width: 1440, height: 1440, fit: 'inside', withoutEnlargement: true })
  .webp({ quality: 89 })
  .toFile(output);
const smallPreviewPath = (filename) => filename.replace(/\.webp$/, '-768w.webp');
const writeSmallPreview = (source, output) => sharp(source).autoOrient()
  .resize({ width: 768, withoutEnlargement: true }).webp({ quality: 87 }).toFile(output);
const sourceChecksum = async (filename) => createHash('sha256').update(await readFile(filename)).digest('hex');

function withDeckSlug(appearance, talkSlug) {
  const { deck, date } = appearance;
  if (!deck || deck.talkSlug === talkSlug) return appearance;
  const next = { ...deck, talkSlug };
  const directory = `/${assetDirectory(next, date)}/`;
  const paths = new Map();
  const move = (asset, filename) => {
    const src = directory + filename;
    paths.set(asset.src, src);
    return { ...asset, src };
  };
  next.slides = deck.slides.map((slide) => ({
    ...slide, preview: move(slide.preview, previewFilename(slide, next)),
    ...(slide.download && { download: move(slide.download, downloadFilename(next, date, slide)) }),
  }));
  if (deck.pdf) next.pdf = move(deck.pdf, deckFilename(next, date));
  const result = { ...appearance, deck: next };
  if (paths.has(appearance.cover?.src)) {
    result.cover = { ...appearance.cover, src: paths.get(appearance.cover.src) };
  }
  if (paths.has(appearance.recording?.thumbnail?.src)) {
    const { recording } = appearance;
    result.recording = { ...recording, thumbnail: { ...recording.thumbnail, src: paths.get(recording.thumbnail.src) } };
  }
  return result;
}


async function listSlideFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return entries.filter((entry) => entry.isFile() && /^[^.].*\.(png|jpe?g)$/i.test(entry.name))
    .map(({ name }) => name).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }) || (a < b ? -1 : 1));
}

async function refreshAsset(source, output, write) {
  const [sourceStat, outputStat] = await Promise.all([
    stat(source),
    stat(output).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    }),
  ]);
  if (outputStat && outputStat.mtimeMs >= sourceStat.mtimeMs) return;

  await mkdir(path.dirname(output), { recursive: true });
  const ext = path.extname(output);
  const temp = `${output}.${process.pid}${ext}`;
  try {
    await write(source, temp);
    await rename(temp, output);
  } finally {
    await rm(temp, { force: true });
  }
}

async function getSourceSlides(deck, contentDir) {
  if (!deck.sourceFolder) return [];
  if (!isKey(deck.sourceFolder)) throw new Error('Invalid speaker source folder');
  const directory = path.join(contentDir, 'deck-sources', deck.sourceFolder);
  const names = await listSlideFiles(directory);
  if (names.length !== deck.slides.length) throw new Error(`Source slide count changed for ${deck.sourceFolder}`);
  const files = names.map((name) => path.join(directory, name));
  if (deck.sourceFiles !== undefined) {
    if (!Array.isArray(deck.sourceFiles) || deck.sourceFiles.length !== files.length) {
      throw new Error(`Invalid source file inventory for ${deck.sourceFolder}`);
    }
    for (const [index, file] of files.entries()) {
      const expected = deck.sourceFiles[index];
      if (expected?.filename !== names[index] || expected.sha256 !== await sourceChecksum(file)) {
        throw new Error(`Source image changed for slide ${index + 1} in ${deck.sourceFolder}`);
      }
    }
  }
  return files;
}

async function generateSpeakerSlidePreviews(publicDir) {
  const contentDir = path.resolve(publicDir, '../content/speaker');
  const appearances = JSON.parse(await readFile(path.join(contentDir, 'appearances.json'), 'utf8'));
  for (const appearance of appearances.filter(({ deck }) => deck)) {
    const { date, deck, slug } = appearance;
    const directory = assetDirectory(deck, date);
    const imported = await getSourceSlides(deck, contentDir);
    for (const slide of deck.slides) {
      if (!isKey(slide.id) || !isSlideNumber(slide.number)) {
        throw new Error(`Invalid slide number or ID in ${slug}`);
      }
      const output = path.join(publicDir, directory, previewFilename(slide, deck));
      const original = imported[slide.number - 1];
      let imageSource = original ?? output;
      if (slide.download) {
        const source = path.join(publicDir, directory, downloadFilename(deck, date, slide));
        if (deck.sourceFolder) {
          if (!original) throw new Error(`Missing source for slide ${slide.number} in ${slug}`);
          await refreshAsset(original, source, (input, target) =>
            sharp(input).autoOrient().png({ compressionLevel: 9 }).toFile(target));
        }
        imageSource = source;
      }
      if (imageSource !== output) await refreshAsset(imageSource, output, writePreview);
      if (slide.preview.width > 768) {
        await refreshAsset(imageSource, smallPreviewPath(output), writeSmallPreview);
      }
    }
  }
}

module.exports = {
  assetDirectory, deckFilename, downloadFilename, isDetailSlug, isKey, isSlideNumber, listSlideFiles,
  previewFilename, slideFilename, smallPreviewPath, sourceChecksum, writePreview, writeSmallPreview, generateSpeakerSlidePreviews, withDeckSlug,
};
