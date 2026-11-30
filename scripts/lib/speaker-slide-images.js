const { mkdir, readdir, rename, rm, stat } = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const appearances = require('../../content/speaker/appearances.json');

const isKey = (value) => typeof value === 'string' && value.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const isSlideNumber = (number) => Number.isSafeInteger(number) && number > 0;
const assetDirectory = ({ talkSlug }, date) => {
  if (!isKey(talkSlug) || (date !== undefined && (typeof date !== 'string' || !/^\d{4}-\d{2}(?:-\d{2})?$/.test(date)))) {
    throw new Error('Invalid slide asset slug or date');
  }
  return `slides/${talkSlug}${date ? `-${date}` : ''}`;
};
const slideNumber = ({ number }) => String(number).padStart(2, '0');
const previewFilename = (slide) => `${slide.download ? '' : 'preview-'}${slideNumber(slide)}-${slide.id}.webp`;
const slideFilename = ({ talkSlug }, date, slide) => `${slideNumber(slide)}-${talkSlug}-${slide.id}${date ? `-${date}` : ''}.png`;
const downloadFilename = (deck, date, slide) =>
  (deck.sourceFolder ? 'downloads/' : '') + slideFilename(deck, date, slide);
const deckFilename = ({ talkSlug }, date) => `${talkSlug}-slides${date ? `-${date}` : ''}.pdf`;
const writePreview = (source, output) => sharp(source).autoOrient()
  .resize({ width: 1440, height: 1440, fit: 'inside', withoutEnlargement: true })
  .webp({ quality: 89 })
  .toFile(output);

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

async function getSourceSlides(deck) {
  if (!deck.sourceFolder) return [];
  if (!isKey(deck.sourceFolder)) throw new Error('Invalid speaker source folder');
  const directory = path.join(__dirname, '../../content/speaker/deck-sources', deck.sourceFolder);
  const names = (await readdir(directory)).filter((file) => /\.(png|jpe?g)$/i.test(file))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  if (names.length !== deck.slides.length) throw new Error(`Source slide count changed for ${deck.sourceFolder}`);
  return names.map((name) => path.join(directory, name));
}

async function generateSpeakerSlidePreviews(publicDir) {
  for (const appearance of appearances.filter(({ deck }) => deck)) {
    const { date, deck, slug } = appearance;
    const directory = assetDirectory(deck, date);
    const imported = await getSourceSlides(deck);
    for (const slide of deck.slides) {
      if (!isKey(slide.id) || !isSlideNumber(slide.number)) {
        throw new Error(`Invalid slide number or ID in ${slug}`);
      }
      const output = path.join(publicDir, directory, previewFilename(slide));
      let imageSource = output;
      if (slide.download) {
        const source = path.join(publicDir, directory, downloadFilename(deck, date, slide));
        if (deck.sourceFolder) {
          const original = imported[slide.number - 1];
          if (!original) throw new Error(`Missing source for slide ${slide.number} in ${slug}`);
          await refreshAsset(original, source, (input, target) =>
            sharp(input).autoOrient().png({ compressionLevel: 9 }).toFile(target));
        }
        await refreshAsset(source, output, writePreview);
        imageSource = source;
      }
      if (slide.preview.width > 768) {
        await refreshAsset(imageSource, output.replace(/\.webp$/, '-768w.webp'), (input, target) =>
          sharp(input).resize({ width: 768, withoutEnlargement: true }).webp({ quality: 87 }).toFile(target));
      }
    }
  }
}

module.exports = { assetDirectory, deckFilename, downloadFilename, isKey, isSlideNumber, previewFilename, slideFilename, writePreview, generateSpeakerSlidePreviews };
