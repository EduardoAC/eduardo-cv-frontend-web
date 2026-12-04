#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const { buildVariantSet, getLocalImageMetadata } = require('./lib/image-pipeline');
const { getSiteImageSpecs, siteImageVariantOptions } = require('./lib/site-image-config');
const { generateSpeakerSlidePreviews } = require('./lib/speaker-slide-images');

const generatedDirectory = path.join(process.cwd(), 'generated');
const manifestPath = path.join(generatedDirectory, 'site-image-manifest.json');

const mergeImageSpecs = (specs) => {
  const merged = new Map();

  for (const spec of specs) {
    const current = merged.get(spec.source) ?? {
      source: spec.source,
      widths: new Set(),
      preparedSources: new Set(),
      allowUpscale: false,
      usages: new Set(),
    };

    for (const width of spec.widths) {
      current.widths.add(width);
    }
    for (const source of spec.preparedSources ?? []) {
      current.preparedSources.add(source);
    }

    if (spec.allowUpscale) {
      current.allowUpscale = true;
    }

    if (spec.usage) {
      current.usages.add(spec.usage);
    }

    merged.set(spec.source, current);
  }

  return Array.from(merged.values()).map((spec) => ({
    source: spec.source,
    widths: Array.from(spec.widths).sort((a, b) => a - b),
    preparedSources: Array.from(spec.preparedSources),
    allowUpscale: spec.allowUpscale,
    usages: Array.from(spec.usages).sort(),
  }));
};

const readPreparedVariantSet = async (spec) => {
  const variants = await Promise.all(spec.preparedSources.map(async (src) => {
    const metadata = await getLocalImageMetadata(src);
    if (!metadata) throw new Error(`Missing or unreadable prepared image variant: ${src}`);
    const { width, height, format } = metadata;
    return { src, width, height, format };
  }));
  const original = variants.find(({ src }) => src === spec.source);
  if (!original || new Set(variants.map(({ width }) => width)).size !== variants.length ||
    variants.some(({ width, height, format }) => format !== original.format || height !== Math.round(original.height * width / original.width))) {
    throw new Error(`Invalid format, dimensions or source for prepared image set: ${spec.source}`);
  }
  const { width, height, format } = original;
  return { source: spec.source, width, height, format, variants: variants.sort((a, b) => a.width - b.width) };
};

const generateManifest = async () => {
  await generateSpeakerSlidePreviews(path.join(process.cwd(), 'public'));
  const specs = mergeImageSpecs(getSiteImageSpecs());
  const manifest = {};

  for (const spec of specs) {
    const asset = spec.preparedSources.length ? await readPreparedVariantSet(spec) : await buildVariantSet({
      sourcePath: spec.source,
      widths: spec.widths,
      ...siteImageVariantOptions,
      format: 'webp',
      quality: 82,
      allowUpscale: spec.allowUpscale,
    });

    if (!asset) {
      console.warn(`Skipping missing site image source: ${spec.source}`);
      continue;
    }

    manifest[spec.source] = {
      source: asset.source,
      width: asset.width,
      height: asset.height,
      format: asset.format,
      usages: spec.usages,
      variants: asset.variants,
    };
  }

  fs.mkdirSync(generatedDirectory, { recursive: true });
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  console.log(`Generated site image manifest for ${Object.keys(manifest).length} sources at ${manifestPath}`);
};

generateManifest().catch((error) => {
  console.error('Failed to generate site image manifest:', error);
  process.exit(1);
});
