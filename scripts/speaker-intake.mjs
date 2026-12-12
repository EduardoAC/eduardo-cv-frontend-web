import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, cp, mkdir, mkdtemp, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { listMarkdownPostFiles } from './lib/blog-maintenance.js';
import { assetDirectory, isDetailSlug, isKey, listSlideFiles } from './lib/speaker-slide-images.js';
import { validateAppearance, validateCatalogueKeys } from './validate-speaker-content.js';

const siteRoot = process.cwd();
const contentDir = path.join(siteRoot, 'content/speaker');
const catalogue = path.join(contentDir, 'appearances.json');
const publicDir = path.join(siteRoot, 'public');
const exporter = fileURLToPath(new URL('./export-speaker-deck.mjs', import.meta.url));
const usage = 'Usage: speaker:intake -- inspect <source.pdf|image-directory> or <request.json> [--apply]';
const slugify = (value) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const formatJson = (value) => JSON.stringify(value, null, 2) + '\n';

function allowedKeys(record, keys, section) {
  assert(record && typeof record === 'object' && !Array.isArray(record), `${section} must be an object`);
  for (const key of Object.keys(record)) assert(keys.includes(key), `Unknown ${section} field: ${key}`);
}

async function inspectSource(source) {
  if ((await stat(source)).isDirectory()) {
    const files = await listSlideFiles(source);
    assert(files.length, 'Expected at least one named PNG or JPEG slide');
    return { kind: 'images', pages: files.length, files };
  }
  assert.equal(path.extname(source).toLowerCase(), '.pdf', 'Expected a PDF or image directory');
  const info = execFileSync('pdfinfo', [source], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
  const pages = Number(/^Pages:\s+(\d+)/m.exec(info)?.[1]);
  assert(pages > 0, 'Unable to count PDF pages');
  return { kind: 'pdf', pages };
}

async function sourceFingerprint(directory) {
  const digest = createHash('sha256');
  for (const name of await listSlideFiles(directory)) {
    digest.update(createHash('sha256').update(await readFile(path.join(directory, name))).digest());
  }
  return digest.digest('hex');
}

async function exportDeck(request, requestFile, appearance, existing, staging) {
  allowedKeys(request, ['source', 'exportStatus', 'talkSlug', 'id', 'revision', 'credit', 'downloadPdf', 'slides'], 'deck');
  assert(!appearance.deck, 'This appearance already has a deck. Keep it and use a separate appearance for a different version.');
  assert.equal(request.exportStatus, 'approved-public', 'Use a reviewed public export and set deck.exportStatus to approved-public');
  assert(typeof request.source === 'string' && request.source.trim(), 'Provide the path to the source deck');
  const source = await realpath(path.resolve(path.dirname(requestFile), request.source));
  assert(source !== publicDir && !source.startsWith(publicDir + path.sep), 'Move the raw export outside public before importing it');
  const inspected = await inspectSource(source);
  assert(Array.isArray(request.slides) && request.slides.length === inspected.pages, 'Describe each source slide exactly once');
  for (const [index, slide] of request.slides.entries()) {
    allowedKeys(slide, ['id', 'filename', 'title', 'caption', 'notes', 'alt', 'download'], 'slide');
    assert(slide.download === undefined || typeof slide.download === 'boolean', 'Slide download must be true or false');
    if (inspected.kind === 'images') {
      assert.equal(slide.filename, inspected.files[index], `Wrong source filename at slide ${index + 1}`);
    } else {
      assert(slide.filename === undefined, 'PDF slides follow page order');
    }
  }
  assert(request.downloadPdf === undefined || typeof request.downloadPdf === 'boolean', 'PDF download must be true or false');
  assert(!request.downloadPdf || inspected.kind === 'pdf', 'A PDF download requires a reviewed source PDF');
  const talkSlug = request.talkSlug ?? slugify(appearance.title).slice(0, 64).replace(/-$/, '');
  const revision = request.revision ?? appearance.date ?? appearance.slug;
  const { date } = appearance;
  const sourceFolder = [talkSlug.slice(0, date ? 63 - date.length : 64).replace(/-$/, ''), date].filter(Boolean).join('-');
  const plan = {
    appearanceId: appearance.id, id: request.id ?? talkSlug, revision, talkSlug, eventDate: date,
    sourceFolder, exportStatus: request.exportStatus, credit: request.credit, downloadPdf: request.downloadPdf,
    slides: request.slides.map(({ filename, ...slide }) => ({ ...slide, file: filename })),
  };
  assert(!existing.some(({ deck, date: previousDate }) => deck &&
    (deck.sourceFolder === sourceFolder || assetDirectory(deck, previousDate) === assetDirectory(plan, date))),
  'This deck already has a source folder or public asset path. Use a distinct slug for a different version.');

  const planFile = path.join(staging, 'plan.json');
  await writeFile(planFile, formatJson(plan));
  execFileSync(process.execPath, [exporter, source, planFile, staging], { stdio: ['ignore', 'ignore', 'inherit'] });
  const fingerprint = await sourceFingerprint(path.join(staging, 'sources'));
  for (const { deck } of existing) {
    if (!deck?.sourceFolder) continue;
    const previous = path.join(contentDir, 'deck-sources', deck.sourceFolder);
    assert.notEqual(fingerprint, await sourceFingerprint(previous), `Identical slides already exist in ${deck.sourceFolder}`);
  }
  return JSON.parse(await readFile(path.join(staging, `${appearance.id}-${revision}.json`), 'utf8'));
}

async function applyChange(original, result, staging, deck) {
  const lock = path.join(contentDir, '.speaker-intake');
  try {
    await mkdir(lock);
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('Another intake is using this catalogue');
    throw error;
  }
  const reserved = [];
  let published = false;
  try {
    if (deck) {
      const source = path.join(contentDir, 'deck-sources', deck.sourceFolder);
      await mkdir(path.dirname(source), { recursive: true });
      await mkdir(source);
      reserved.push(source);
      await cp(path.join(staging, 'sources'), source, { recursive: true });
      if (deck.pdf) {
        const pdf = path.join(publicDir, deck.pdf.src);
        const folder = path.dirname(pdf);
        await mkdir(path.dirname(folder), { recursive: true });
        await mkdir(folder);
        reserved.push(folder);
        await copyFile(path.join(staging, deck.pdf.src), pdf);
      }
    }
    const file = path.join(lock, 'appearances.json');
    await writeFile(file, formatJson(result), { flag: 'wx' });
    assert.equal(await readFile(catalogue, 'utf8'), original, 'The catalogue changed during intake. Rerun with the updated source.');
    await rename(file, catalogue);
    published = true;
  } finally {
    if (!published) await Promise.all(reserved.map((directory) => rm(directory, { recursive: true, force: true })));
    await rm(lock, { recursive: true, force: true });
  }
}

async function main() {
  const [first, second, ...rest] = process.argv.slice(2);
  assert(first && rest.length === 0, usage);
  if (first === 'inspect') {
    assert(second, usage);
    const source = await inspectSource(path.resolve(second));
    console.log(formatJson(source).trimEnd());
    return;
  }
  assert(second === undefined || second === '--apply', usage);
  const requestFile = path.resolve(first);
  const request = JSON.parse(await readFile(requestFile, 'utf8'));
  allowedKeys(request, ['appearance', 'deck'], 'request');
  const input = request.appearance;
  allowedKeys(input, ['id', 'slug', 'status', 'format', 'title', 'shortTitle', 'event', 'location', 'date', 'datePrecision', 'familyKey', 'workKey',
    'sourceUrl', 'premise', 'cover', 'recording', 'detail', 'seo'], 'appearance');
  const original = await readFile(catalogue, 'utf8');
  const entries = JSON.parse(original);
  const before = input.id && entries.find(({ id }) => id === input.id);
  if (!before) assert(typeof input.title === 'string' && input.title.trim(), 'Provide a sourced talk title');
  const slug = before?.slug ?? input.slug ?? input.id ?? slugify([input.title, input.date].filter(Boolean).join(' '));
  const appearance = { ...before, ...input, id: before?.id ?? input.id ?? slug, slug };
  assert(isKey(appearance.id) && isDetailSlug(slug), 'Use a lowercase ID up to 64 characters and a detail slug up to 128');
  assert(before || !entries.some((entry) => entry.id === appearance.id || entry.slug === slug),
    'This talk ID or route already exists. Specify its exact appearance.id if this is an update.');
  assert(!before || input.slug === undefined || input.slug === before.slug, 'The published slug must stay stable');
  assert(!before?.deck || appearance.date === before.date, 'Changing a deck date requires a separate URL migration');
  if (input.date !== undefined && input.datePrecision === undefined) {
    appearance.datePrecision = /^\d{4}-\d{2}$/.test(input.date) ? 'month' : 'day';
  }

  const staging = await mkdtemp(path.join(tmpdir(), 'speaker-intake-'));
  try {
    const newDeck = request.deck === undefined ? undefined : await exportDeck(request.deck, requestFile, appearance, entries, staging);
    if (newDeck) appearance.deck = newDeck;
    const result = before ? entries.map((entry) => entry.id === before.id ? appearance : entry) : [...entries, appearance];
    validateCatalogueKeys(result);
    const articleSlugs = new Set(listMarkdownPostFiles().map((file) => path.basename(file, '.md')));
    await validateAppearance(appearance, {
      roots: [staging, publicDir], articleSlugs, appearanceIds: new Set(result.map(({ id }) => id)), before,
    });
    const unchanged = isDeepStrictEqual(before, appearance);
    if (second === '--apply' && !unchanged) await applyChange(original, result, staging, newDeck);
    const changes = Object.fromEntries(Object.entries(input).filter(([field, value]) => !isDeepStrictEqual(before?.[field], value)));
    console.log(formatJson({
      mode: second === '--apply' ? 'apply' : 'dry-run',
      action: unchanged ? 'unchanged' : before ? 'update' : 'add',
      id: appearance.id, route: `/speaker/${slug}`, date: appearance.date, datePrecision: appearance.datePrecision,
      recording: appearance.recording?.status ?? 'absent', changes,
      ...(appearance.deck && {
        slides: appearance.deck.slides.length, sourceFolder: appearance.deck.sourceFolder,
        assets: `/${assetDirectory(appearance.deck, appearance.date)}/`,
        slideDownloads: appearance.deck.slides.filter(({ download }) => download).length,
        pdfDownload: Boolean(appearance.deck.pdf),
      }),
    }).trimEnd());
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
