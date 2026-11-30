// Usage: node scripts/export-speaker-deck.mjs approved.pdf-or-image-directory deck-plan.json output-directory
// Plan: appearanceId, id, revision, exportStatus ("approved-public"), optional appearanceSlug,
// credit/downloadPdf, and an ordered slides array of { id, title, alt, caption, download? }.
// Review the source before running this script. A PDF or a directory of named slide image exports must contain only the public slides.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const [sourcePath, planPath, outputDir] = process.argv.slice(2);
assert(sourcePath && planPath && outputDir, 'Expected approved.pdf-or-image-directory deck-plan.json output-directory');
const { appearanceId, appearanceSlug = appearanceId, id, revision, exportStatus, credit, downloadPdf, slides } = JSON.parse(await readFile(planPath, 'utf8'));
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
assert([appearanceId, appearanceSlug, id, revision].every((key) => typeof key === 'string' && slug.test(key) && key.length <= 64),
  'Appearance, deck and revision need stable IDs');
assert.equal(exportStatus, 'approved-public', 'Use a reviewed public PDF only');
assert(Array.isArray(slides) && slides.length > 0, 'Describe each public page in order');
assert(new Set(slides.map((slide) => slide.id)).size === slides.length && slides.every((slide) =>
  typeof slide.id === 'string' && slug.test(slide.id) && slide.id.length <= 59 &&
  [slide.title, slide.alt, slide.caption].every((value) => typeof value === 'string' && value.trim())), 'Invalid slide IDs or missing editorial context');

const source = path.resolve(sourcePath);
const fromImages = (await stat(source)).isDirectory();
if (fromImages) assert(!downloadPdf, 'A PDF download requires a reviewed source PDF');
else {
  const pdfInfo = execFileSync('pdfinfo', [source], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
  assert.equal(Number(/^Pages:\s+(\d+)/m.exec(pdfInfo)?.[1]), slides.length, 'The public PDF and slide plan have different page counts');
}

const intermediate = await mkdtemp(path.join(tmpdir(), 'speaker-deck-'));
const assetDir = `speaker-media/${appearanceId}/${revision}`;
const destination = path.resolve(outputDir, assetDir);
const output = { appearanceId, id, revision, exportStatus, ...(credit && { credit }), slides: [] };

try {
  if (!fromImages) execFileSync('pdftoppm', ['-png', '-scale-to', '2560', source, path.join(intermediate, 'page')], { stdio: ['ignore', 'ignore', 'inherit'] });
  const pageDir = fromImages ? source : intermediate;
  const matchPage = fromImages ? /\.(png|jpe?g)$/i : /^page-\d+\.png$/;
  const pages = (await readdir(pageDir)).filter((name) => matchPage.test(name)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  assert.equal(pages.length, slides.length, 'Public page count differs from the plan');
  await mkdir(path.dirname(destination), { recursive: true });
  await mkdir(destination);
  for (const [index, slide] of slides.entries()) {
    const previewName = `slide-${slide.id}.webp`;
    const page = path.join(pageDir, pages[index]);
    if (slide.file) assert.equal(pages[index], slide.file, 'Slide source and plan differ');
    const { width, height } = await sharp(page).autoOrient()
      .resize({ width: 1440, height: 1440, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 89 })
      .toFile(path.join(destination, previewName));
    const entry = {
      id: slide.id, title: slide.title, caption: slide.caption,
      preview: { src: `/${assetDir}/${previewName}`, width, height, alt: slide.alt },
    };
    if (slide.download) {
      const name = `${appearanceSlug}-slide-${slide.id}-${revision}.png`;
      const { size } = await sharp(page).autoOrient().png({ compressionLevel: 9 }).toFile(path.join(destination, name));
      entry.download = { id: `slide-${slide.id}`, src: `/${assetDir}/${name}`, bytes: size, format: 'png' };
    }
    output.slides.push(entry);
  }
  if (downloadPdf) {
    const name = `${appearanceSlug}-deck-${revision}.pdf`;
    const filename = path.join(destination, name);
    await copyFile(source, filename);
    output.pdf = { id: 'deck-pdf', src: `/${assetDir}/${name}`, bytes: (await stat(filename)).size, format: 'pdf' };
  }
  await writeFile(path.join(outputDir, `${appearanceId}-${revision}.json`), JSON.stringify(output, null, 2) + '\n', { flag: 'wx' });
  console.log(`Exported ${slides.length} slides to ${destination}`);
} finally {
  await rm(intermediate, { recursive: true, force: true });
}
