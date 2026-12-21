// A markdown image whose alt text carries `image-themed` renders a light and a dark
// variant. The source names the light file; its dark sibling replaces `-light` with `-dark`.
const THEMED_IMAGE_TOKEN = 'image-themed';
const THEMED_IMAGE_TOKEN_PATTERN = /\bimage-themed\b/;
const LIGHT_SOURCE_PATTERN = /-light(\.[a-z0-9]+)$/i;

const isThemedImageAlt = (altText) => THEMED_IMAGE_TOKEN_PATTERN.test(String(altText ?? ''));

const getThemedDarkSource = (lightSource) => {
  const source = String(lightSource ?? '');

  if (!LIGHT_SOURCE_PATTERN.test(source)) {
    throw new Error(`Themed image ${source} must name its light variant (*-light.<ext>) with a *-dark.<ext> sibling.`);
  }

  return source.replace(LIGHT_SOURCE_PATTERN, '-dark$1');
};

module.exports = {
  THEMED_IMAGE_TOKEN,
  getThemedDarkSource,
  isThemedImageAlt,
};
