const { existsSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const { isGeneratedSpeakerCover, movedPublicPaths, parseRedirects } = require('./lib/speaker-compatibility');
const { withDeckSlug } = require('./lib/speaker-slide-images');
const publishedAliases = require('../content/speaker/url-migrations.json');

// Preserve the original asset links for the three decks moved to numbered filenames.
const legacyPaths = [
  { slug: 'aws-ug-uk-2026', revision: 'aws-ug-uk-nov-2026', speakerMedia: true, openingCover: true },
  { slug: 'react-alicante-2026', revision: 'react-alicante-sep-2026', openingCover: true },
  { slug: 'jsmonthly-london-july-2026', revision: 'js-monthly-jul-2026', speakerMedia: true },
];

function generateSpeakerRedirects(appearances, migrations = publishedAliases) {
  const rules = [];
  for (const { slug, revision, speakerMedia, openingCover } of legacyPaths) {
    const appearance = appearances.find((entry) => entry.id === slug);
    const deck = appearance?.deck;
    if (!deck || deck.revision !== revision) continue;

    const from = `${slug}/${revision}`;
    const earlier = migrations.find(({ id }) => id === appearance.id);
    const originalDeck = earlier?.deckSlug ? withDeckSlug(appearance, earlier.deckSlug).deck : deck;
    const dated = `/images/speaker/slides/${originalDeck.talkSlug}/${deck.eventSlug}-${appearance.date}`;
    const roots = [`/images/speaker/slides/${from}`];
    if (speakerMedia) roots.push(`/speaker-media/${from}`);
    for (const root of roots) {
      for (const slide of deck.slides) {
        rules.push(`${root}/slide-${slide.id}.webp ${slide.preview.src} 301`);
        if (slide.download) {
          rules.push(`${root}/${slug}-slide-${slide.id}-${revision}.png ${slide.download.src} 301`);
        }
      }
    }
    const opening = deck.slides.find(({ id }) => id === 'opening');
    if (openingCover && opening) rules.push(`/images/speaker/${slug}.webp ${opening.preview.src} 301`);
    for (const [index, original] of originalDeck.slides.entries()) {
      const current = deck.slides[index];
      rules.push(`${dated}/${path.basename(original.preview.src)} ${current.preview.src} 301`);
      if (original.download) rules.push(`${dated}/${path.basename(original.download.src)} ${current.download.src} 301`);
    }
  }

  const vienna = appearances.find(({ id }) => id === 'halfstack-vienna-2026')?.deck;
  if (vienna?.revision === 'halfstack-vienna-nov-2026') {
    const folder = 'The Little iFrame That Wanted to Become the Biggest Payment Platform - HalfStack Vienna - 16th November 2026';
    for (const slide of vienna.slides) {
      const file = `${folder}.${String(slide.number).padStart(3, '0')}.jpeg`;
      rules.push(`/images/speaker/slides/${encodeURIComponent(folder)}/${encodeURIComponent(file)} ${slide.preview.src} 301`);
    }
  }
  for (const { id, slug, deckSlug } of migrations) {
    if (!slug) continue;
    const current = appearances.find((appearance) => appearance.id === id);
    if (!current) continue;
    const previous = { ...(deckSlug ? withDeckSlug(current, deckSlug) : current), slug };
    for (const [from, to] of movedPublicPaths(previous, current)) {
      rules.push(`${from} ${to} 301`);
    }
  }
  return rules;
}

module.exports = { generateSpeakerRedirects };
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const dist = path.join(root, 'dist');
  const rules = generateSpeakerRedirects(require('../content/speaker/appearances.json'));
  const redirects = readFileSync(path.join(root, 'public', '_redirects'), 'utf8').trimEnd();
  // The local image cache can contain orphaned variants from earlier builds.
  for (const { from, to } of parseRedirects(rules.join('\n'))) {
    if (isGeneratedSpeakerCover(from) && existsSync(path.join(dist, to))) {
      rmSync(path.join(dist, from), { force: true });
    }
  }
  writeFileSync(path.join(dist, '_redirects'), `${redirects}\n\n# Previous slide asset URLs\n${rules.join('\n')}\n`);
  console.log(`Generated ${rules.length} speaker asset redirects`);
}
