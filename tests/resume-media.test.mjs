import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import sharp from 'sharp';

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const publicAsset = (path) => new URL('../public' + path, import.meta.url);

test('resume welcome illustration uses the supplied transparent WebPs with recorded provenance', async () => {
  const { welcome } = readJson('../content/experience/media.json');
  assert.equal(welcome.alt, '', 'The illustration is decorative beside the heading');
  assert.match(welcome.origin, /^Owner-approved .+ 28 December 2026$/);
  assert.deepEqual([welcome.width, welcome.height], [432, 432]);
  for (const [src, size] of [[welcome.src, 432], [welcome.highDensitySrc, 864]]) {
    assert.equal(src, `/images/experience/eduardo-experience-welcome-${size}.webp`);
    const image = sharp(readFileSync(publicAsset(src)));
    const { width, height, format, hasAlpha } = await image.metadata();
    assert.deepEqual([width, height, format, hasAlpha], [size, size, 'webp', true]);
    const { channels } = await image.stats();
    assert.equal(channels[3].min, 0, 'The supplied WebP has transparent pixels');
  }
});
