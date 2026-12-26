// A markdown image whose alt text carries `image-narrow` also ships a phone layout.
// The source names the wide file; its narrow sibling adds `-narrow` before the extension.
const NARROW_IMAGE_TOKEN = 'image-narrow';
const NARROW_IMAGE_TOKEN_PATTERN = /\bimage-narrow\b/;
const SOURCE_EXTENSION_PATTERN = /(\.[a-z0-9]+)$/i;

const isNarrowImageAlt = (altText) => NARROW_IMAGE_TOKEN_PATTERN.test(String(altText ?? ''));

const getNarrowSource = (wideSource) => {
  const source = String(wideSource ?? '');

  if (!SOURCE_EXTENSION_PATTERN.test(source) || /-narrow\.[a-z0-9]+$/i.test(source)) {
    throw new Error(`Narrow image ${source} must name its wide variant, with a *-narrow.<ext> sibling.`);
  }

  return source.replace(SOURCE_EXTENSION_PATTERN, '-narrow$1');
};

module.exports = {
  NARROW_IMAGE_TOKEN,
  getNarrowSource,
  isNarrowImageAlt,
};
