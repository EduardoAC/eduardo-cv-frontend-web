import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// Every component changes layout at the same named widths and sets type from the shared scale
// (owner decision, 31 December 2026). Plain CSS cannot include Sass mixins, so it is not checked here.
const root = fileURLToPath(new URL('../', import.meta.url));
const sources = globSync('{app,components,styles/utilities}/**/*.scss', { cwd: root })
  .filter(path => !path.endsWith('styles/utilities/_breakpoints.scss'))
  .sort();

// Sizes that are not text on the type scale, each with its reason.
const allowedSizes = new Map([
  ['app/about/About.module.scss clamp(4rem, 2.8rem + 4vw, 5.75rem)', 'the kanji is a display mark, not text'],
  ['app/frontend-profile/VersionedFrontendProfile.module.scss 1.1rem', 'icon glyph'],
  ['components/layout/theme/ThemeToggle.module.scss 1.2rem', 'icon glyph'],
  ['styles/utilities/_mixins.scss 20px', 'legacy page-typography mixin with no callers'],
  ['components/blog/BlogPost.module.scss 0.95rem', 'monospace code sets its own size against the prose'],
]);

export function rawWidthQuery(line) {
  return /@media[^{]*\b(?:min|max)-width\b/.test(line);
}

// A font size written in px or rem, alone or inside clamp(), rather than a token, em or variable.
// Custom properties that carry a size, such as --blog-meta-size, count too.
export function rawFontSize(line) {
  const value = line.match(/(?:font-size|^\s*--[\w-]*-size(?:-[\w-]+)?):\s*([^;}]+)/)?.[1].trim();
  return value && /\d(?:px|rem)\b/.test(value) && !value.startsWith('var(') ? value.replace(/\s*!important$/, '') : undefined;
}

test('the token guard tells raw values from tokens', () => {
  assert.ok(rawWidthQuery('@media (min-width: 54rem) {'));
  assert.ok(rawWidthQuery('  @media (max-width: 959px) and (prefers-reduced-motion: reduce) {'));
  assert.ok(!rawWidthQuery('@media (prefers-reduced-motion: reduce) {'));
  assert.ok(!rawWidthQuery('@include bp.up(md) {'));
  assert.equal(rawFontSize('  font-size: 0.8125rem;'), '0.8125rem');
  assert.equal(rawFontSize('  font-size: clamp(1.2rem, 2vw, 1.6rem);'), 'clamp(1.2rem, 2vw, 1.6rem)');
  assert.equal(rawFontSize('  --blog-meta-size: 0.9375rem;'), '0.9375rem');
  for (const ok of ['font-size: var(--font-size-meta);', 'font-size: 0.9em;', 'font-size: inherit;', 'font-size: design.$body-size;']) {
    assert.equal(rawFontSize(ok), undefined, ok);
  }
});

test('stylesheets switch layout only at the named breakpoints', () => {
  const offenders = sources.flatMap(path => readFileSync(new URL(path, `file://${root}`), 'utf8')
    .split('\n')
    .flatMap((line, index) => rawWidthQuery(line) ? [`${path}:${index + 1}`] : []));
  assert.deepEqual(offenders, [], 'Use bp.up(name) or bp.down(name) from styles/utilities/_breakpoints.scss');
});

test('stylesheets set font sizes from the type tokens', () => {
  const offenders = sources.flatMap(path => readFileSync(new URL(path, `file://${root}`), 'utf8')
    .split('\n')
    .flatMap((line, index) => {
      const value = rawFontSize(line);
      return value && !allowedSizes.has(`${path} ${value}`) ? [`${path}:${index + 1} ${value}`] : [];
    }));
  assert.deepEqual(offenders, [], 'Use the --font-size-* tokens or the editorial type mixins');
});
