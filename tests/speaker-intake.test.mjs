import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import sharp from 'sharp';
import { generateSpeakerSlidePreviews } from '../scripts/lib/speaker-slide-images.js';

const script = fileURLToPath(new URL('../scripts/speaker-intake.mjs', import.meta.url));

async function workspace(t) {
  const repo = await mkdtemp(path.join(tmpdir(), 'speaker-intake-test-'));
  t.after(() => rm(repo, { recursive: true, force: true }));
  const catalogue = path.join(repo, 'content/speaker/appearances.json');
  await mkdir(path.dirname(catalogue), { recursive: true });
  await mkdir(path.join(repo, 'content/posts'), { recursive: true });
  await writeFile(catalogue, '[]\n');
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: repo, encoding: 'utf8' });
  const ok = (...args) => {
    const result = run(...args);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  const request = (body) => writeFile(path.join(repo, 'request.json'), JSON.stringify(body));
  return { repo, catalogue, run, ok, request };
}

test('imports an approved folder in natural order and protects the supplied originals', async (t) => {
  const { repo, catalogue, run, ok, request } = await workspace(t);
  const source = path.join(repo, 'file exports');
  await mkdir(source);
  const image = (background) => sharp({ create: { width: 1100, height: 550, channels: 3, background } });
  await image('#303030').png().toFile(path.join(source, 'slide-10.png'));
  await image('#dddddd').jpeg().toFile(path.join(source, 'slide-2.jpeg'));
  await writeFile(path.join(source, 'private-notes.txt'), 'Private notes');
  const files = ['slide-2.jpeg', 'slide-10.png'];
  assert.deepEqual(ok('inspect', source), { kind: 'images', pages: 2, files });
  const body = {
    appearance: { title: 'Test Boundary Demo', status: 'presentation', date: '2027-01', familyKey: 'testing' },
    deck: {
      source: 'file exports',
      exportStatus: 'approved-public',
      slides: files.map((filename, index) => ({
        filename, id: index === 0 ? 'opening' : 'result',
        title: index === 0 ? 'Test journey' : 'Result',
        alt: index === 0 ? 'Opening diagram' : 'Result diagram',
        caption: index === 0 ? 'Where the journey starts.' : 'The signal that the journey completed.',
        ...(index === 1 && { download: true }),
      })),
    },
  };
  await request(body);
  const preview = ok('request.json');
  assert.equal(preview.route, '/speaker/test-boundary-demo-2027-01');
  assert.equal(preview.datePrecision, 'month');
  assert.equal(preview.slideDownloads, 1);
  assert.equal(await readFile(catalogue, 'utf8'), '[]\n');
  assert.deepEqual(await readdir(path.dirname(catalogue)), ['appearances.json']);

  await request({ ...body, deck: { ...body.deck, credit: { name: 'Invalid credit' } } });
  const invalidCredit = run('request.json', '--apply');
  assert.equal(invalidCredit.status, 1);
  assert.match(invalidCredit.stderr, /Deck credit must be nonempty text/);
  assert.equal(await readFile(catalogue, 'utf8'), '[]\n');
  await request(body);
  assert.equal(ok('request.json', '--apply').action, 'add');
  const [talk] = JSON.parse(await readFile(catalogue));
  assert.deepEqual(talk.deck.slides.map(({ id, number, preview }) => [id, number, preview.width]), [
    ['opening', 1, 1100], ['result', 2, 1100],
  ]);
  assert.equal(talk.deck.slides[0].preview.src, '/slides/test-boundary-demo-2027-01/01-opening.webp');
  assert(!talk.deck.slides[0].download);
  assert.equal(talk.deck.slides[1].download.src,
    '/slides/test-boundary-demo-2027-01/downloads/02-test-boundary-demo-result-2027-01.png');
  const archive = path.join(repo, 'content/speaker/deck-sources', talk.deck.sourceFolder);
  assert.deepEqual((await readdir(archive)).sort(), [...files].sort());
  for (const filename of files) assert.deepEqual(await readFile(path.join(archive, filename)), await readFile(path.join(source, filename)));
  const publicDir = path.join(repo, 'public');
  await generateSpeakerSlidePreviews(publicDir);
  const openingImage = path.join(publicDir, talk.deck.slides[0].preview.src);
  const originalPreview = await readFile(openingImage);
  const renamed = path.join(archive, 'slide-20.jpeg');
  await rename(path.join(archive, files[0]), renamed);
  await assert.rejects(generateSpeakerSlidePreviews(publicDir), /Source image changed for slide 1/);
  await rename(renamed, path.join(archive, files[0]));
  const firstMaster = await readFile(path.join(archive, files[0]));
  await writeFile(path.join(archive, files[0]), await readFile(path.join(archive, files[1])));
  await assert.rejects(generateSpeakerSlidePreviews(publicDir), /Source image changed for slide 1/);
  assert.deepEqual(await readFile(openingImage), originalPreview);
  await writeFile(path.join(archive, files[0]), firstMaster);

  const saved = await readFile(catalogue, 'utf8');
  assert.match(run('request.json', '--apply').stderr, /already exists/);
  await request({ ...body, appearance: { ...body.appearance, title: 'Another talk', date: '2027-02' } });
  assert.match(run('request.json', '--apply').stderr, /Identical slides already exist/);
  assert.equal(await readFile(catalogue, 'utf8'), saved);

  await request({ appearance: { id: talk.id, recording: { status: 'available', watchUrl: 'https://example.com/replay' } } });
  assert.equal(ok('request.json').changes.recording.watchUrl, 'https://example.com/replay');
  assert.equal(ok('request.json', '--apply').action, 'update');
  const [updated] = JSON.parse(await readFile(catalogue));
  assert.deepEqual(updated.deck, talk.deck);
  assert.equal(updated.recording.watchUrl, 'https://example.com/replay');
});

test('keeps verified links and rejects malformed editorial metadata during an update', async (t) => {
  const { catalogue, ok, request, run } = await workspace(t);
  const recording = { status: 'available', watchUrl: 'https://example.com/recording' };
  await request({ appearance: { id: 'verified', title: 'Verified talk', status: 'delivered', familyKey: 'testing',
    sourceUrl: 'https://example.com/event', recording } });
  ok('request.json', '--apply');
  const saved = await readFile(catalogue, 'utf8');
  for (const [update, reason] of [
    [{ recording: null }, /Recording must be an object/],
    [{ recording: { status: 'pending', confirmation: 'A new edition is planned' } }, /Keep the existing available recording/],
    [{ sourceUrl: '' }, /Invalid appearance source/],
    [{ cover: { credit: {} } }, /Image credit must be nonempty text/],
    [{ detail: { background: 'Not a list' } }, /Detail needs background/],
    [{ detail: { background: ['About the talk'], resources: [{ title: 'Demo', href: 'http://example.com/demo' }] } },
      /Invalid talk resource URL/],
  ]) {
    await request({ appearance: { id: 'verified', ...update } });
    const failure = run('request.json', '--apply');
    assert.equal(failure.status, 1);
    assert.match(failure.stderr, reason);
    assert.equal(await readFile(catalogue, 'utf8'), saved);
  }
});

test('rejects unreviewed slides, a public source drop and unsupported recording promises', async (t) => {
  const { repo, catalogue, request, run } = await workspace(t);
  const appearance = { title: 'Unverified resources', event: 'Fixture', status: 'delivered', familyKey: 'testing' };
  await request({ appearance, deck: { source: 'unavailable.pdf', exportStatus: 'draft' } });
  const draft = run('request.json', '--apply');
  assert.equal(draft.status, 1);
  assert.match(draft.stderr, /reviewed public export/);
  await mkdir(path.join(repo, 'public/raw-slides'), { recursive: true });
  await request({ appearance, deck: { source: 'public/raw-slides', exportStatus: 'approved-public' } });
  const raw = run('request.json', '--apply');
  assert.equal(raw.status, 1);
  assert.match(raw.stderr, /Move the raw export outside public/);
  await request({ appearance: { ...appearance, recording: { status: 'pending' } } });
  const promise = run('request.json', '--apply');
  assert.equal(promise.status, 1);
  assert.match(promise.stderr, /documented confirmation/);
  assert.equal(await readFile(catalogue, 'utf8'), '[]\n');
});
