import assert from 'node:assert/strict';
import sharp from 'sharp';

export async function screenshotSection(section) {
  const page = section.page();
  await page.evaluate(() => {
    document.activeElement?.blur();
    return document.fonts.ready;
  });
  await page.mouse.move(0, 0);
  await section.evaluate((node) => node.setAttribute('data-capture-section', ''));
  try {
    return await section.screenshot({
      animations: 'disabled',
      // Keep the section in its real layout and align its origin across revisions.
      style: ':has(> [data-capture-section]) > :not([data-capture-section]) { display: none !important; }',
    });
  } finally {
    await section.evaluate((node) => node.removeAttribute('data-capture-section'));
  }
}

export async function assertSameSection(actual, expected, label) {
  const decode = (image) => sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [current, baseline] = await Promise.all([decode(actual), decode(expected)]);
  assert.deepEqual(current.info, baseline.info, `${label}: protected section dimensions changed`);
  assert(current.data.equals(baseline.data), `${label}: protected section pixels changed`);
}
