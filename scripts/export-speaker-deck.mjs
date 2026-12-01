// Usage: node scripts/export-speaker-deck.mjs approved.pdf-or-image-directory deck-plan.json output-directory
// Plan: appearanceId, id, revision, talkSlug, eventSlug, eventDate, sourceFolder, exportStatus ("approved-public"),
// optional credit/downloadPdf, and an ordered slides array of { id, title, alt, caption, download? }.
// Review the source before running this script. A PDF or a directory of named slide image exports must contain only the public slides.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {
  assetDirectory, deckFilename, downloadFilename, isKey, listSlideFiles, previewFilename,
  smallPreviewPath, sourceChecksum, writePreview, writeSmallPreview,
} from './lib/speaker-slide-images.js';

const [sourcePath, planPath, outputDir] = process.argv.slice(2);
assert(sourcePath && planPath && outputDir, 'Expected approved.pdf-or-image-directory deck-plan.json output-directory');
const { appearanceId, talkSlug, eventSlug, eventDate, id, revision, sourceFolder, exportStatus, credit, downloadPdf, slides } = JSON.parse(await readFile(planPath, 'utf8'));
assert([appearanceId, id, revision].every(isKey),
  'Appearance, deck and revision need stable IDs');
assert.equal(exportStatus, 'approved-public', 'Use reviewed public slides only');
assert(credit === undefined || (typeof credit === 'string' && credit.trim()), 'Deck credit must be nonempty text');
assert(Array.isArray(slides) && slides.length > 0, 'Describe each public page in order');
assert(new Set(slides.map((slide) => slide.id)).size === slides.length && slides.every((slide) =>
  isKey(slide.id) && slide.id.length <= 59 &&
  [slide.title, slide.alt, slide.caption].every((value) => typeof value === 'string' && value.trim())), 'Invalid slide IDs or missing editorial context');

const source = path.resolve(sourcePath);
const fromImages = (await stat(source)).isDirectory();
assert(sourceFolder === undefined || isKey(sourceFolder), 'Invalid source folder');
if (fromImages) assert(!downloadPdf, 'A PDF download requires a reviewed source PDF');
else {
  const pdfInfo = execFileSync('pdfinfo', [source], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
  assert.equal(Number(/^Pages:\s+(\d+)/m.exec(pdfInfo)?.[1]), slides.length, 'The public PDF and slide plan have different page counts');
}

const assetDir = assetDirectory({ talkSlug, eventSlug }, eventDate);
const intermediate = await mkdtemp(path.join(tmpdir(), 'speaker-deck-'));
const destination = path.resolve(outputDir, assetDir);
const output = {
  appearanceId, id, revision, talkSlug, eventSlug, sourceFolder, ...(sourceFolder && { sourceFiles: [] }),
  exportStatus, ...(credit && { credit }), slides: [],
};

try {
  if (!fromImages) execFileSync('pdftoppm', ['-png', '-scale-to', '2560', source, path.join(intermediate, 'page')], { stdio: ['ignore', 'ignore', 'inherit'] });
  const pageDir = fromImages ? source : intermediate;
  const pages = fromImages ? await listSlideFiles(pageDir) :
    (await readdir(pageDir)).filter((name) => /^page-\d+\.png$/.test(name)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  assert.equal(pages.length, slides.length, 'Public page count differs from the plan');
  await mkdir(path.dirname(destination), { recursive: true });
  await mkdir(destination);
  const sourceOutput = path.join(outputDir, 'sources');
  if (sourceFolder) await mkdir(sourceOutput);
  for (const [index, slide] of slides.entries()) {
    const numberedSlide = { ...slide, number: index + 1 };
    const previewName = previewFilename(numberedSlide, output);
    let page = path.join(pageDir, pages[index]);
    if (slide.file) assert.equal(pages[index], slide.file, 'Slide source and plan differ');
    if (sourceFolder) {
      const archived = path.join(sourceOutput, pages[index]);
      await copyFile(page, archived);
      output.sourceFiles.push({ filename: pages[index], sha256: await sourceChecksum(archived) });
      page = archived;
    }
    let download;
    let previewSource = page;
    if (slide.download) {
      const name = downloadFilename(output, eventDate, numberedSlide);
      previewSource = path.join(destination, name);
      await mkdir(path.dirname(previewSource), { recursive: true });
      const { size } = await sharp(page).autoOrient().png({ compressionLevel: 9 }).toFile(previewSource);
      download = { id: `slide-${slide.id}`, src: `/${assetDir}/${name}`, bytes: size, format: 'png' };
    }
    const preview = path.join(destination, previewName);
    const { width, height } = await writePreview(previewSource, preview);
    if (width > 768) await writeSmallPreview(previewSource, smallPreviewPath(preview));
    output.slides.push({
      id: slide.id, number: numberedSlide.number, title: slide.title, caption: slide.caption,
      ...(slide.notes && { notes: slide.notes }),
      preview: { src: `/${assetDir}/${previewName}`, width, height, alt: slide.alt },
      ...(download && { download }),
    });
  }
  if (downloadPdf) {
    const name = deckFilename(output, eventDate);
    const filename = path.join(destination, name);
    await copyFile(source, filename);
    output.pdf = { id: 'deck-pdf', src: `/${assetDir}/${name}`, bytes: (await stat(filename)).size, format: 'pdf' };
  }
  await writeFile(path.join(outputDir, `${appearanceId}-${revision}.json`), JSON.stringify(output, null, 2) + '\n', { flag: 'wx' });
  console.log(`Exported ${slides.length} slides to ${destination}`);
} finally {
  await rm(intermediate, { recursive: true, force: true });
}
