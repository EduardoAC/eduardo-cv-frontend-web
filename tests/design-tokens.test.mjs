import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// Every component changes layout at the same named widths and sets type from the shared scale
// (owner decision, 31 December 2026). Sass uses the breakpoint mixins; plain CSS, which cannot include
// them, writes the same widths the mixins produce.
const root = fileURLToPath(new URL('../', import.meta.url));
const sources = globSync('{app,components,styles/utilities}/**/*.scss', { cwd: root })
  .filter(path => !path.endsWith('styles/utilities/_breakpoints.scss'))
  .sort();
const plainCss = globSync('{app,components,styles}/**/*.css', { cwd: root }).sort();
const read = path => readFileSync(new URL(path, `file://${root}`), 'utf8');

// min-width at each map value and max-width 0.01rem below it, as bp.up and bp.down compile.
export function breakpointWidths(map) {
  const values = [...map.matchAll(/^\s*\w+:\s*([\d.]+)rem,?$/gm)].map(match => Number(match[1]));
  return new Set(values.flatMap(value => [`min-width: ${value}rem`, `max-width: ${Math.round((value - 0.01) * 100) / 100}rem`]));
}
const namedWidths = breakpointWidths(read('styles/utilities/_breakpoints.scss'));

// Sizes that are not text on the type scale, each with its reason.
const allowedSizes = new Map([
  ['styles/snap-components/css/components/_markdown.css 1rem', 'default code size, which articles override'],
  ['styles/snap-components/css/components/_markdown.css 16px', 'Mermaid diagram labels are sized inside the SVG'],
  ['styles/snap-components/css/components/_markdown.css 1.125rem', 'callout icon glyph'],
  ['app/about/About.module.scss clamp(4rem, 2.8rem + 4vw, 5.75rem)', 'the kanji is a display mark, not text'],
  ['app/frontend-profile/VersionedFrontendProfile.module.scss 1.1rem', 'icon glyph'],
  ['components/layout/theme/ThemeToggle.module.scss 1.2rem', 'icon glyph'],
  ['components/layout/navbar/Navbar.module.scss 28px', 'close icon glyph'],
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
  const offenders = sources.flatMap(path => read(path)
    .split('\n')
    .flatMap((line, index) => rawWidthQuery(line) ? [`${path}:${index + 1}`] : []));
  assert.deepEqual(offenders, [], 'Use bp.up(name) or bp.down(name) from styles/utilities/_breakpoints.scss');
});

test('plain CSS switches layout only at the widths the breakpoint mixins produce', () => {
  assert.deepEqual([...namedWidths].sort(), [
    'max-width: 39.99rem', 'max-width: 47.99rem', 'max-width: 61.99rem', 'max-width: 74.99rem',
    'min-width: 40rem', 'min-width: 48rem', 'min-width: 62rem', 'min-width: 75rem',
  ]);
  const offenders = plainCss.flatMap(path => read(path).split('\n').flatMap((line, index) =>
    /@(?:media|custom-media)\b/.test(line)
      ? [...line.matchAll(/\b((?:min|max)-width:\s*[\d.]+(?:px|rem|em))/g)]
          .map(match => match[1].replace(/:\s*/, ': '))
          .filter(width => !namedWidths.has(width))
          .map(width => `${path}:${index + 1} ${width}`)
      : []));
  assert.deepEqual(offenders, [], 'Use a width from styles/utilities/_breakpoints.scss: the value for min-width, 0.01rem less for max-width');
});

test('plain CSS sets font sizes from the type tokens', () => {
  const offenders = plainCss.filter(path => !path.includes('/tokens/')).flatMap(path => read(path)
    .split('\n')
    .flatMap((line, index) => {
      const value = rawFontSize(line);
      return value && !allowedSizes.has(`${path} ${value}`) ? [`${path}:${index + 1} ${value}`] : [];
    }));
  assert.deepEqual(offenders, [], 'Use a --font-size-* token, or add a reasoned exception');
});

test('stylesheets set font sizes from the type tokens', () => {
  const offenders = sources.flatMap(path => read(path)
    .split('\n')
    .flatMap((line, index) => {
      const value = rawFontSize(line);
      return value && !allowedSizes.has(`${path} ${value}`) ? [`${path}:${index + 1} ${value}`] : [];
    }));
  assert.deepEqual(offenders, [], 'Use the --font-size-* tokens or the editorial type mixins');
});
