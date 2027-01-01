import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// UI states are neutral: selected and current states invert with the theme, hover strengthens the
// gray, and hue is reserved for data through the `--color-data-*` tokens in the shared palette.
const root = fileURLToPath(new URL('../', import.meta.url));
const sources = globSync('{app,components,styles/utilities}/**/*.{scss,css,tsx}', { cwd: root }).sort();
// Site-drawn artwork follows the same rule. Third-party logos keep their brand colours and are not listed.
const artwork = globSync('{content/diagrams,public/images/about}/*.svg', { cwd: root }).sort();

// Files that keep a cool literal on purpose, each with its reason.
const allowed = new Map([
  ['app/resume/matrix/Matrix.module.scss', 'The opt-in Resume city keeps its own neon palette inside its black overlay (owner decision, 1 January 2027).'],
]);

function channels(literal) {
  const hex = literal.match(/^#([\da-f]{3}|[\da-f]{6})$/i);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map(digit => digit + digit) : hex[1].match(/../g);
    return digits.map(pair => parseInt(pair, 16) / 255);
  }
  const rgb = literal.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  return rgb ? rgb.slice(1, 4).map(value => Number(value) / 255) : undefined;
}

// Blue and teal hues with enough chroma to read as colour; slate grays such as #0f172a stay neutral.
export function isCoolHue(literal) {
  const colour = channels(literal);
  if (!colour) return false;
  const [r, g, b] = colour;
  const max = Math.max(r, g, b);
  const chroma = max - Math.min(r, g, b);
  if (chroma < 0.18) return false;
  const sector = max === r ? ((g - b) / chroma) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  const hue = (sector * 60 + 360) % 360;
  return hue >= 170 && hue <= 260;
}

test('the colour guard separates cool hues from slate grays and ignores URL fragments', () => {
  assert.deepEqual('href="#add-ssg" color: #0d6efd;'.match(/#(?:[\da-f]{6}|[\da-f]{3})(?![\w-])/gi), ['#0d6efd']);
  for (const blue of ['#1d4ed8', '#3b82f6', '#0d6efd', '#008c99', 'rgba(74, 144, 226, 0.25)', '#4a90e2']) {
    assert.ok(isCoolHue(blue), `${blue} should count as a cool hue`);
  }
  for (const neutral of ['#0f172a', '#334155', '#5b6b80', '#1f2933', '#f8fafc', '#b45309', 'rgba(15, 23, 42, 0.08)']) {
    assert.ok(!isCoolHue(neutral), `${neutral} should count as neutral`);
  }
});

test('page and component styles never use the legacy accent token', () => {
  const offenders = sources.flatMap(path => readFileSync(new URL(path, `file://${root}`), 'utf8')
    .split('\n')
    .flatMap((line, index) => /--(?:color|site)-accent\b|--(?:color|site)-accent-(?:rgb|hover|contrast)\b/.test(line)
      ? [`${path}:${index + 1}`]
      : []));
  assert.deepEqual(offenders, [], 'Use --color-selected-* for selected or current states and --color-data-* for chart series');
});

test('page and component styles contain no blue or teal colour literals', () => {
  const offenders = sources.filter(path => !allowed.has(path)).flatMap(path => readFileSync(new URL(path, `file://${root}`), 'utf8')
    .split('\n')
    .flatMap((line, index) => (line.match(/#(?:[\da-f]{6}|[\da-f]{3})(?![\w-])|rgba?\([^)]*\)/gi) ?? [])
      .filter(isCoolHue)
      .map(literal => `${path}:${index + 1} ${literal}`)));
  assert.deepEqual(offenders, [], 'Use theme tokens: neutral roles for UI, --color-data-* for chart series');
});

test('rendered diagrams and site artwork contain no blue or teal colour literals', () => {
  assert.ok(artwork.length > 0, 'Expected diagram and About artwork SVGs');
  const offenders = artwork.flatMap(path => [...new Set(readFileSync(new URL(path, `file://${root}`), 'utf8')
    .match(/#(?:[\da-f]{6}|[\da-f]{3})(?![\w-])|rgba?\([^)]*\)/gi) ?? [])]
    .filter(isCoolHue)
    .map(literal => `${path} ${literal}`));
  assert.deepEqual(offenders, [], 'Diagram lines use the secondary ink; re-render with npm run blog:diagrams or recolour the artwork');
});
