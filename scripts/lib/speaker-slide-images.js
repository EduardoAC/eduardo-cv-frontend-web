const { rename, rm, stat } = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const appearances = require('../../content/speaker/appearances.json');

const assetDirectory = (slug, revision) => `images/speaker/slides/${slug}/${revision}`;
const previewFilename = (id, downloadable) => `${downloadable ? 'slide' : 'preview'}-${id}.webp`;
const slideFilename = (slug, id, revision) => `${slug}-slide-${id}-${revision}.png`;
const isKey = (value) => typeof value === 'string' && value.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const writePreview = (source, output) => sharp(source).autoOrient()
  .resize({ width: 1440, height: 1440, fit: 'inside', withoutEnlargement: true })
  .webp({ quality: 89 })
  .toFile(output);

async function generateSpeakerSlidePreviews(publicDir) {
  for (const appearance of appearances.filter(({ deck }) => deck)) {
    for (const slide of appearance.deck.slides.filter(({ download }) => download)) {
      const { slug, deck: { revision } } = appearance;
      if (![slug, revision, slide.id].every(isKey)) {
        throw new Error(`Invalid slide path keys in ${slug}`);
      }
      const directory = assetDirectory(slug, revision);
      const output = path.join(publicDir, directory, previewFilename(slide.id, true));
      const source = path.join(publicDir, directory, slideFilename(slug, slide.id, revision));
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

module.exports = { assetDirectory, isKey, previewFilename, slideFilename, writePreview, generateSpeakerSlidePreviews };
