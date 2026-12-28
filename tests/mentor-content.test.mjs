import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import sharp from 'sharp';
import {
  legacyReviewDigest,
  projectTestimonials,
  reconcileLegacyTestimonials,
} from '../lib/mentoring/testimonials.ts';
import {
  adplistCommunityStatistics,
  bookingEvidence,
  earlierMentoringClubLetter,
  featuredMentoringStory,
  impactEvidence,
  mentoringRankings,
  mentoringExcellenceLetter,
  mentoringSessionsTotal,
} from '../lib/mentoring/evidence.ts';

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const archive = {
  adplist: readJson('../app/mentoring/adplist-reviews.json'),
  'mentoring-club': readJson('../app/mentoring/mentoring-club-reviews.json'),
};
const { legacyRecords, approvedPortraits } = readJson('../app/mentoring/testimonial-catalogue.json');
const reconcile = (input = archive, records = legacyRecords, portraits = approvedPortraits) =>
  reconcileLegacyTestimonials(input, records, portraits);
const publicAsset = (path) => new URL('../public' + path, import.meta.url);

test('mentor media uses local dimensioned originals with recorded provenance', async () => {
  const media = readJson('../content/mentoring/media.json');
  for (const slot of ['story', 'recording', 'booking', 'strategic_mentorship', 'channeling_failure']) assert.ok(media[slot]);
  for (const [src, size] of [[media.booking.src, 432], [media.booking.highDensitySrc, 864]]) {
    assert.equal(src, `/images/mentoring/eduardo-mentoring-welcome-${size}.webp`);
    const image = sharp(readFileSync(publicAsset(src)));
    const { width, height, format, hasAlpha } = await image.metadata();
    assert.deepEqual([width, height, format, hasAlpha], [size, size, 'webp', true]);
    const { channels } = await image.stats();
    assert.equal(channels[3].min, 0, 'The supplied WebP has transparent pixels');
  }
  for (const { src, width, height, origin } of Object.values(media)) {
    assert.match(src, /^\/images\/[^?#]+$/);
    assert.doesNotMatch(src, /graduation/);
    assert.ok(origin);
    const actual = await sharp(readFileSync(publicAsset(src))).metadata();
    assert.equal(actual.width, width, src);
    assert.equal(actual.height, height, src);
  }
});

test('reconciles the frozen archive exactly, with stable unique anchors and original attribution', () => {
  const records = reconcile();
  assert.equal(records.length, 37);
  assert.equal(new Set(records.map(record => record.id)).size, 37);
  assert.equal(records.filter(record => !record.text && record.rating).length, 2);
  assert.equal(records.filter(record => record.languages?.join('/') === 'en/es').length, 1);

  for (const [platform, reviews] of Object.entries(archive)) {
    const group = records.filter(record => record.source.platform === platform);
    assert.equal(group.length, platform === 'adplist' ? 21 : 16);
    reviews.forEach((source, index) => {
      const record = group[index];
      assert.equal(record.id, legacyRecords.find(entry => entry.sha256 === legacyReviewDigest(source)).id);
      assert(record.text === source.text, 'Changed quote: ' + record.id);
      assert(record.date.label === source.date && /^\d{4}-\d{2}-\d{2}$/.test(record.date.iso), record.id);
      assert(record.author.name === source.name && record.author.role === source.title, record.id);
      assert.deepEqual(record.originalTags, source.badges ?? [], record.id);
      assert.equal(record.rating?.value, source.rating, record.id);
      assert.equal(record.source.kind, 'legacy-archive');
      assert.equal(record.source.link, undefined);
    });
  }

  const before = projectTestimonials(records, 'existing-archive');
  const reversed = Object.fromEntries(Object.entries(archive).map(([platform, reviews]) => [platform, [...reviews].reverse()]));
  const after = projectTestimonials(reconcile(reversed), 'existing-archive');
  assert.deepEqual(new Set(after.map(record => record.anchor)), new Set(before.map(record => record.anchor)));
  const byAnchor = new Map(before.map(record => [record.anchor, record]));
  for (const record of after) assert.deepEqual(record, byAnchor.get(record.anchor));
  assert.deepEqual(projectTestimonials(records), []);
  assert.equal(before.length, 37);
});

test('rejects missing records, changed quotes and duplicated identifiers or source records', () => {
  const [first, ...rest] = archive.adplist;
  assert.throws(() => reconcile({ ...archive, adplist: rest }), /Missing legacy testimonials/);
  assert.throws(() => reconcile({ ...archive, adplist: [{ ...first, text: 'Altered text' }, ...rest] }), /altered legacy/);
  assert.throws(() => reconcile({ ...archive, adplist: [first, first, ...rest] }), /altered legacy/);
  assert.throws(
    () => reconcile(archive, [legacyRecords[0], { ...legacyRecords[1], id: legacyRecords[0].id }, ...legacyRecords.slice(2)]),
    /duplicate testimonial identifier/,
  );
});

test('rejects invalid catalogue data even when the record matches its source digest', () => {
  const [first, ...rest] = legacyRecords;
  assert.throws(() => reconcile(archive, [{ ...first, categories: ['made-up'] }, ...rest]), /Invalid testimonial categories/);
  assert.throws(() => reconcile(archive, [{ ...first, publication: 'unknown' }, ...rest]), /Invalid testimonial publication state/);
  const bad = { ...archive.adplist[0], date: 'February 30, 2025' };
  assert.throws(
    () => reconcile({ ...archive, adplist: [bad, ...archive.adplist.slice(1)] }, [{ ...first, sha256: legacyReviewDigest(bad) }, ...rest]),
    /Invalid legacy testimonial date/,
  );
});

test('isolates approval state and strips private fields at every public boundary', () => {
  const legacy = reconcile()[0];
  const privateMarker = 'synthetic-private-sentinel';
  const approved = {
    ...legacy,
    id: 'fixture-approved',
    publication: 'approved',
    privateEvidence: privateMarker,
    author: { ...legacy.author, email: privateMarker },
    date: { ...legacy.date, privateDate: privateMarker },
    source: { ...legacy.source, exportUrl: privateMarker, link: {
      kind: 'profile', href: 'https://example.com/mentor', token: privateMarker,
    } },
  };
  const pending = { ...approved, id: 'fixture-pending', publication: 'pending', text: privateMarker };
  const withdrawn = { ...approved, id: 'fixture-withdrawn', publication: 'withdrawn', text: privateMarker };
  const output = projectTestimonials([approved, pending, withdrawn, legacy], 'existing-archive');
  assert.deepEqual(output.map(record => record.id), [approved.id, legacy.id]);
  assert.deepEqual(projectTestimonials([approved, pending, withdrawn, legacy]).map(record => record.id), [approved.id]);
  const assertNoPrivateData = records => assert.doesNotMatch(JSON.stringify(records), /synthetic-private-sentinel|privateEvidence|publication/);
  assertNoPrivateData(output);
  assert.throws(() => assertNoPrivateData([approved]), assert.AssertionError);
  assert.throws(() => projectTestimonials([{ ...approved, source: { ...approved.source, link: {
    kind: 'profile', href: 'http://example.com/mentor',
  } } }]), /Invalid testimonial source link/);
});

test('approved portraits are local, dimensioned assets and the archive otherwise supports initials', async () => {
  const fixture = { src: '/images/mentor-profile/certified-mentor-light.png', width: 225, height: 225 };
  const id = legacyRecords[0].id;
  const photo = (src) => ({ [id]: { ...fixture, src } });
  for (const src of ['https://example.com/a.png', '//example.com/a.png', '/images/../a.png', '/images/a.png?tracking=1']) {
    assert.throws(() => reconcile(archive, legacyRecords, photo(src)), /Invalid local testimonial portrait/);
  }
  assert.throws(() => reconcile(archive, legacyRecords, { missing: fixture }), /no matching testimonial/);
  assert.deepEqual(projectTestimonials(reconcile(archive, legacyRecords, photo(fixture.src)), 'existing-archive')
    .find(record => record.id === id).author.portrait, fixture);
  for (const { src, width, height } of [fixture, ...Object.values(approvedPortraits)]) {
    const actual = await sharp(readFileSync(publicAsset(src))).metadata();
    assert.equal(actual.width, width, src);
    assert.equal(actual.height, height, src);
  }
  const initialRecords = projectTestimonials(reconcile(), 'existing-archive');
  assert.equal(initialRecords.filter(record => record.author.portrait).length, Object.keys(approvedPortraits).length);
  assert(!initialRecords.some(record => 'image' in record.author));
});

test('reuses each original profile photo only on its legacy archive record', () => {
  const records = reconcile();
  const avatars = projectTestimonials(records, 'existing-archive');
  const providerDefaults = 'https://www.mentoring-club.com/assets/img/defaultMentor.jpg';
  const byId = new Map(avatars.map(record => [record.id, record.author]));
  for (const record of records) {
    const { legacyAvatar, portrait } = record.author;
    const placeholder = legacyAvatar === providerDefaults || legacyAvatar?.startsWith('https://via.placeholder.com/');
    assert.equal(byId.get(record.id).legacyAvatar, portrait || placeholder ? undefined : legacyAvatar);
  }
  // ADPList photos are served from local copies; only the Mentoring Club originals remain remote references.
  assert.equal(new Set(avatars.flatMap(({ author }) => author.legacyAvatar ?? [])).size, 8);
  assert(avatars.every(({ author }) => !author.legacyAvatar?.includes('adplist')));
  assert.equal(byId.get('adplist-16').legacyAvatar, undefined, 'ADPList placeholder photo shows initials');
  assert.equal(byId.get('adplist-16').portrait, undefined);
  assert.equal(byId.get('adplist-12').portrait.src, '/images/mentoring/testimonials/adplist/adplist-12.webp');
  const [record] = records;
  const project = changes => projectTestimonials([{ ...record, publication: 'approved', ...changes }], 'existing-archive')[0].author;
  for (const legacyAvatar of [
    'https://example.com/portrait.webp',
    archive['mentoring-club'][0].image,
    record.author.legacyAvatar + '?tracking=1',
  ]) assert.equal(project({ author: { ...record.author, legacyAvatar } }).legacyAvatar, undefined);
  assert.equal(project({ source: { kind: 'direct-submission', platform: 'direct' } }).legacyAvatar, undefined);
  assert.equal(projectTestimonials([{ ...record, publication: 'approved' }])[0].author.legacyAvatar, undefined);
});

test('keeps historical letter evidence distinct from proposed metrics, booking and the featured story', async () => {
  const letter = mentoringExcellenceLetter;
  assert.equal(letter.issuedOn, '2025-07-20');
  assert.equal(letter.sessionsConducted, 35);
  assert.equal(letter.mentorSince, '2023-10-04');
  assert.equal(earlierMentoringClubLetter.status, 'verified-historical');
  assert.equal(earlierMentoringClubLetter.platform, 'mentoring-club');
  assert.equal(earlierMentoringClubLetter.issuedOn, '2025-04-20');
  assert.equal(earlierMentoringClubLetter.sessionsConducted, 30);
  assert.deepEqual(letter.averageFeedback, { value: 5, scale: 5, responseCount: null });
  assert.deepEqual(letter.badges, ['Certified Mentor', 'Outstanding Mentor']);
  assert.equal(readFileSync(publicAsset(letter.file), { encoding: 'latin1' }).slice(0, 5), '%PDF-');
  assert.equal(Object.keys(impactEvidence).length, 6);
  const { 'adplist-recognition': recognition, ...proposed } = impactEvidence;
  assert(Object.values(proposed).every(record => record.status === 'pending' && !('value' in record)));
  assert.deepEqual([recognition.status, recognition.value, recognition.source],
    ['verified', 'Top 10', 'https://adplist.org/community-certifications/top10-mar-2026-front-end-772a2c']);
  assert.deepEqual(mentoringRankings.map(entry => [entry.tier, entry.period.start]),
    [[50, '2026-04'], [10, '2026-01'], [50, '2025-10'], [100, '2025-07'], [100, '2025-04']]);
  for (const entry of mentoringRankings) {
    assert.equal(entry.source, 'https://adplist.org/community-certifications/' + entry.certificateId);
    assert.equal(readFileSync(publicAsset(entry.copy), { encoding: 'latin1' }).slice(8, 12), 'WEBP');
  }
  assert(Object.values(bookingEvidence).every(record => record.status === 'unknown' && new URL(record.href).protocol === 'https:'));

  const episode = readJson('../content/speaker/appearances.json').find(record => record.id === 'can-ai-take-this');
  assert.equal(featuredMentoringStory.recording, '/speaker/' + episode.slug + '#recording');
  assert.equal(featuredMentoringStory.publishedOn, episode.date);
  assert.equal(featuredMentoringStory.programme, episode.event);
  assert.equal(featuredMentoringStory.testimonial.status, 'pending');
  assert.equal(featuredMentoringStory.testimonial.source, episode.sourceUrl);
  const artwork = featuredMentoringStory.artwork;
  const { src, width, height, alt, credit } = episode.recording.thumbnail;
  assert.equal(artwork.status, 'approved');
  assert.equal(artwork.src, src);
  assert.equal(artwork.credit, credit);
  const { origin, ...mentorPreview } = readJson('../content/mentoring/media.json').story;
  assert.deepEqual(mentorPreview, { src, width, height, alt });
  assert.match(origin, /Original Speaking still approved/);
});

test('keeps the two recordings distinct and the featured story source-backed', () => {
  const data = readFileSync(new URL('../app/mentoring/data.ts', import.meta.url), 'utf8');
  assert.match(data, /Discover how I approach mentoring engineers/);
  assert.match(data, /topics: \['Career growth', 'Technical leadership', 'Communication', 'Interviews'\]/);
  const page = readFileSync(new URL('../app/mentoring/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /<blockquote cite=\{story\.testimonial\.source\}>/);
  assert.match(page, /Watch our conversation/);
  assert.match(page, /href=\{story\.recording\}/);
  const episode = readJson('../content/speaker/appearances.json').find(record => record.id === 'can-ai-take-this');
  assert(readFileSync(new URL('../lib/mentoring/evidence.ts', import.meta.url), 'utf8')
    .includes(`recording: '/speaker/${episode.slug}#recording'`));
});

test('totals mentoring sessions from the dated ADPList statistics and the latest Mentoring Club letter', () => {
  assert.equal(adplistCommunityStatistics.platform, 'adplist');
  assert.equal(adplistCommunityStatistics.sessionsCompleted, 51);
  assert.equal(adplistCommunityStatistics.checkedOn, '2026-12-28');
  assert.equal(new URL(adplistCommunityStatistics.source).hostname, 'adplist.org');
  assert.equal(mentoringSessionsTotal, 86);
});

test('keeps a local, credited copy of every ADPList reviewer photo', () => {
  const folder = '../public/images/mentoring/testimonials/adplist/';
  const { platform, site, retrievedOn, portraits } = readJson(folder + 'sources.json');
  assert.deepEqual([platform, site, retrievedOn], ['ADPList', 'https://adplist.org', '2026-12-28']);
  const withPhotos = archive.adplist.filter(review => review.image.includes('/profile_photos/'));
  assert.equal(portraits.length, withPhotos.length);
  for (const { id, original, local, originalSha256 } of portraits) {
    assert.deepEqual(approvedPortraits[id], { src: local, width: 160, height: 160 }, id);
    assert(withPhotos.some(review => review.image === original), 'Unknown original for ' + id);
    assert.match(originalSha256, /^[a-f0-9]{64}$/);
  }
  const notice = readFileSync(new URL(folder + 'ATTRIBUTION.md', import.meta.url), 'utf8');
  for (const phrase of ['https://adplist.org', 'belongs to the mentee', 'claims no ownership', '/contact']) {
    assert(notice.includes(phrase), 'Attribution notice mentions ' + phrase);
  }
});
