const { rename, rm, stat } = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const appearances = require('../../content/speaker/appearances.json');

const isKey = (value) => typeof value === 'string' && value.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const isSlideNumber = (number) => Number.isSafeInteger(number) && number > 0;
const assetDirectory = ({ talkSlug, eventSlug }, date) => {
  if (![talkSlug, eventSlug].every(isKey) || typeof date !== 'string' || !/^\d{4}-\d{2}(?:-\d{2})?$/.test(date)) {
    throw new Error('Slide assets need a talk slug, event slug and confirmed event date');
  }
  return `images/speaker/slides/${talkSlug}/${eventSlug}-${date}`;
};
const slideNumber = ({ number }) => String(number).padStart(2, '0');
const previewFilename = (slide) => `${slide.download ? '' : 'preview-'}${slideNumber(slide)}-${slide.id}.webp`;
const slideFilename = ({ talkSlug }, date, slide) => `${slideNumber(slide)}-${talkSlug}-${slide.id}-${date}.png`;
const deckFilename = ({ talkSlug }, date) => `${talkSlug}-slides-${date}.pdf`;
const writePreview = (source, output) => sharp(source).autoOrient()
  .resize({ width: 1440, height: 1440, fit: 'inside', withoutEnlargement: true })
  .webp({ quality: 89 })
  .toFile(output);

async function generateSpeakerSlidePreviews(publicDir) {
  for (const appearance of appearances.filter(({ deck }) => deck)) {
    const { date, deck, slug } = appearance;
    const directory = assetDirectory(deck, date);
    for (const slide of deck.slides.filter(({ download }) => download)) {
      if (!isKey(slide.id) || !isSlideNumber(slide.number)) {
        throw new Error(`Invalid slide number or ID in ${slug}`);
      }
      const output = path.join(publicDir, directory, previewFilename(slide));
      const source = path.join(publicDir, directory, slideFilename(deck, date, slide));
      const [sourceStat, outputStat] = await Promise.all([
        stat(source),
        stat(output).catch((error) => {
          if (error.code !== 'ENOENT') throw error;
        }),
      ]);
      if (outputStat && outputStat.mtimeMs >= sourceStat.mtimeMs) continue;

      const temp = `${output}.${process.pid}.webp`;
      try {
        await writePreview(source, temp);
        await rename(temp, output);
      } finally {
        await rm(temp, { force: true });
      }
    }
  }
}

module.exports = { assetDirectory, deckFilename, isKey, isSlideNumber, previewFilename, slideFilename, writePreview, generateSpeakerSlidePreviews };
