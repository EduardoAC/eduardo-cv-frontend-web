import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { constants, cpSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { assertSameSection } from './lib/visual-section.mjs';
import compatibility from '../scripts/lib/speaker-compatibility.js';
import slideImages from '../scripts/lib/speaker-slide-images.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFileSync(file, 'utf8');
const acceptance = JSON.parse(read(join(root, 'tests/fixtures/speaker-quality-acceptance.json')));
const stock = JSON.parse(read(join(root, 'content/speaker/appearances.json')));
const origin = new URL(process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').origin;
const { SPEAKER_BASE_REF, ...env } = process.env;

function run(script, ...args) {
  const result = spawnSync(process.execPath, [join(root, 'scripts', script), ...args],
    { cwd: root, env, encoding: 'utf8' });
  assert.ifError(result.error);
  assert.equal(result.signal, null, result.stderr);
  return { ...result, output: result.stdout + result.stderr };
}

function temporaryExport(t) {
  const folder = mkdtempSync(join(tmpdir(), 'speaker-acceptance-'));
  const dist = join(folder, 'dist');
  cpSync(join(root, 'dist'), dist, { recursive: true, mode: constants.COPYFILE_FICLONE });
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return { folder, dist };
}

function changedFile(file, replacement, check) {
  if (replacement === null) {
    renameSync(file, file + '.held');
    try { return check(); } finally { renameSync(file + '.held', file); }
  }
  const original = read(file);
  const changed = replacement(original);
  assert.notEqual(changed, original, `Fixture did not change ${file}`);
  writeFileSync(file, changed);
  try { return check(); } finally { writeFileSync(file, original); }
}

test('acceptance · content intake reports the affected ID and rejects controlled source faults', async (t) => {
  const { folder, dist } = temporaryExport(t);
  const catalogue = join(folder, 'catalogue.json');
  const talk = stock.find(({ id }) => id === 'react-alicante-2026');
  const historical = stock.find(({ id }) => id === 'halfstack-london-2025');
  const event = stock.find(({ id }) => id === 'cityjs-london-2026');
  const draft = {
    id: 'acceptance-2027', slug: 'release-testing-acceptance-2027', familyKey: 'testing',
    status: 'delivered', title: 'Testing a release journey', event: 'Acceptance',
    date: '2027-02-03', datePrecision: 'day',
  };
  const check = (appearances, id, expected) => {
    writeFileSync(catalogue, JSON.stringify(appearances));
    const result = run('validate-speaker-content.js', '--catalogue', catalogue, '--public', dist, '--id', id);
    if (expected === 'PASS') return assert.equal(result.status, 0, result.output);
    assert.equal(result.status, 1, result.output);
    assert.ok(result.output.includes(expected), result.output);
    if (/media|Slide numbers|preview|article|Image needs/.test(expected)) assert.ok(result.output.includes(`[${id}]`), result.output);
  };
  assert.equal(event.workKey, talk.workKey);
  assert.equal(event.title, talk.title);
  const mutations = {
    'slides and recording': (_, expected) => check(stock, talk.id, expected),
    'no optional media': (all, expected) => check([...all, draft], draft.id, expected),
    'upcoming talk before delivery': (all, expected) => check([...all, {
      ...draft, status: 'upcoming', format: 'meetup', sourceUrl: 'https://example.com/acceptance-2027',
    }], draft.id, expected),
    'upcoming talk with a recording': (all, expected) => check([...all, {
      ...draft, status: 'upcoming', format: 'meetup', sourceUrl: 'https://example.com/acceptance-2027',
      recording: { status: 'available', watchUrl: 'https://example.com/recording' },
    }], draft.id, expected),
    'historical naming': (_, expected) => check(stock, historical.id, expected),
    'two events for one work': (all, expected) => check(all, event.id, expected),
    'distinct talks with identical original titles': (all, expected) => check([...all, {
      ...draft, title: historical.title, shortTitle: 'Typed clients in embedded devices',
      premise: 'A separate fixture about embedded devices.',
    }], draft.id, expected),
    'duplicate immutable identifier': (all, expected) => check([...all, { ...draft, id: talk.id }], talk.id, expected),
    'duplicate public slug': (all, expected) => check([...all, { ...draft, slug: talk.slug }], draft.id, expected),
    'invalid new slug': (all, expected) => check([...all, { ...draft, slug: 'Invalid%2Fslug' }], draft.id, expected),
    'unsafe asset path': (all, expected) => {
      all.find(({ id }) => id === talk.id).cover = { src: '/slides/./unexpected.webp', alt: 'Fixture' };
      check(all, talk.id, expected);
    },
    'missing preview': (all, expected) => changedFile(join(dist, talk.deck.slides[0].preview.src), null, () => check(all, talk.id, expected)),
    'missing download': (all, expected) => changedFile(join(dist, talk.deck.slides.find(({ download }) => download).download.src), null,
      () => check(all, talk.id, expected)),
    'incorrect ordering': (all, expected) => {
      all.find(({ id }) => id === talk.id).deck.slides[0].number = 2;
      check(all, talk.id, expected);
    },
    'incorrect preview association': (all, expected) => {
      const [first, second] = all.find(({ id }) => id === talk.id).deck.slides;
      first.preview = second.preview;
      check(all, talk.id, expected);
    },
    'normalised filename collision': (all, expected) => {
      const duplicate = { ...talk, id: draft.id, slug: draft.slug };
      check([...all, duplicate], draft.id, expected);
    },
    'broken content relationship': (all, expected) => {
      all.find(({ id }) => id === talk.id).detail.relatedArticles.push('unpublished-related-article');
      check(all, talk.id, expected);
    },
  };
  check(stock, talk.id, 'PASS');
  for (const [name, expected] of acceptance.source) {
    await t.test(name, () => {
      mutations[name](structuredClone(stock), expected);
      check(stock, talk.id, 'PASS');
    });
  }
});

test('acceptance · the export and plan CLI detect source-bypassing faults', async (t) => {
  const { folder, dist } = temporaryExport(t);
  const catalogue = join(folder, 'catalogue.json');
  const planFile = join(folder, 'plan.json');
  const talk = stock.find(({ id }) => id === 'react-alicante-2026');
  const noMedia = stock.find(({ id }) => id === 'react-advanced-london-may-2025');
  const from = '/speaker/' + talk.slug;
  const to = '/speaker/payment-iframe-fixture-2027';
  const route = join(dist, from + '.html');
  const noMediaRoute = '/speaker/' + noMedia.slug;
  const hub = join(dist, 'speaker.html');
  const sitemap = join(dist, 'sitemap.xml');
  const peer = stock.find(({ id }) => id === 'cityjs-london-2026');
  const title = /<title>[^<]+<\/title>/;
  const description = /<meta name="description"[^>]+>/;
  const canonical = /<link rel="canonical"[^>]+>/;
  const matchSitemap = (path) => new RegExp(`<url>\\s*<loc>${RegExp.escape(origin + path)}</loc>[\\s\\S]*?</url>`);
  const changeSitemap = (path, change) => (xml) => xml.replace(matchSitemap(path), change);
  const baseArgs = ['--dist', dist, '--json'];
  const check = (expected, id, ...args) => {
    const result = run('verify-speaker-output.js', ...baseArgs, ...args);
    assert.ok(result.stdout.startsWith('{'), result.output);
    const { findings } = JSON.parse(result.stdout);
    assert.equal(result.status, expected === 'PASS' ? 0 : 1, result.output);
    if (expected !== 'PASS') {
      const found = findings.find((finding) => finding.rule === expected && finding.id === id && finding.severity === 'error');
      assert.ok(found, result.output);
      for (const key of ['route', 'expected', 'observed', 'action', 'evidence']) assert.ok(Object.hasOwn(found, key), result.output);
    }
  };
  const rewrite = (file, change, id = talk.id) => (expected) => changedFile(file, change, () => check(expected, id));
  const withNoIndex = (change, checkOutcome) => {
    const records = structuredClone(stock);
    const fixture = records.find(({ id }) => id === noMedia.id);
    fixture.detail = { background: [], introduction: fixture.detail?.introduction };
    writeFileSync(catalogue, JSON.stringify(records));
    return changedFile(join(dist, noMediaRoute + '.html'), (html) => html
      .replace('</head>', '<meta name="robots" content="noindex, follow"></head>')
      .replace(/<script type="application\/ld\+json">[^<]*"@type":"CreativeWork"[^<]*<\/script>/, ''), () =>
      change(() => checkOutcome('--catalogue', catalogue)));
  };
  const cleanNoindex = (checkOutcome) => withNoIndex(
    (checkValid) => changedFile(sitemap, changeSitemap(noMediaRoute, ''), checkValid), checkOutcome);
  const firstSlide = talk.deck.slides[0];
  const secondSlide = talk.deck.slides[1];
  const vienna = stock.find(({ id }) => id === 'halfstack-vienna-2026');
  const viennaPage = join(dist, 'speaker', `${vienna.slug}.html`);
  const [delivery, confidence] = vienna.detail.sectionGroup.sections;
  const reference = delivery.resources[0];
  const destination = stock.find(({ id }) => id === reference.appearanceId);
  const approvedAnchor = new RegExp(`<a\\b[^>]* href="/speaker/${RegExp.escape(destination.slug)}"[^>]*>${RegExp.escape(reference.title)}</a>`);
  const orphan = (html) => html.replaceAll(`href="${from}"`, 'href="/speaker"');
  const cases = {
    'missing route': rewrite(route, null),
    'missing title': rewrite(route, (html) => html.replace(title, '')),
    'missing description': rewrite(route, (html) => html.replace(description, '')),
    'duplicate metadata': rewrite(route, (html) => html.replace(title, read(join(dist, `speaker/${peer.slug}.html`)).match(title)[0]), peer.id),
    'duplicate description': rewrite(route, (html) => html.replace(description, read(join(dist, `speaker/${peer.slug}.html`)).match(description)[0]), peer.id),
    'stale title with matching social titles': rewrite(route, (html) => html
      .replace(title, '<title>Unique stale fixture title | Eduardo Aparicio Cardenes</title>')
      .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]+/g, '$1Unique stale fixture title | Eduardo Aparicio Cardenes')),
    'divergent social description': rewrite(route, (html) => html.replace(
      /(<meta name="twitter:description" content=")[^"]+/, '$1A different social description')),
    'search title used as the visible heading': rewrite(route, (html) => html.replace(
      /(<h1 id="talk-title"[^>]*>)[^<]+/, `$1${talk.seo.title}`)),
    'missing canonical': rewrite(route, (html) => html.replace(canonical, '')),
    'unintended canonical': rewrite(route, (html) => html.replace(canonical, `<link rel="canonical" href="${origin}/about">`)),
    'canonical sitemap contradiction': rewrite(sitemap, changeSitemap(from, (entry) => entry.replace(origin + from, origin + from + '.html'))),
    'missing sitemap entry': rewrite(sitemap, changeSitemap(from, '')),
    'unclosed sitemap XML': rewrite(sitemap, (xml) => xml.replace('</urlset>', ''), 'catalogue'),
    'noindex included': (expected) => withNoIndex((next) => next(), (...args) => check(expected, noMedia.id, ...args)),
    'blocked noindex': (expected) => cleanNoindex((...args) => changedFile(join(dist, 'robots.txt'),
      (text) => text + `\nUser-agent: Googlebot\nDisallow: ${noMediaRoute}$\n`, () => check(expected, noMedia.id, ...args))),
    'contradictory robots': rewrite(route, (html) => html.replace('</head>', '<meta name="robots" content="index, noindex"></head>')),
    'broken link': rewrite(route, (html) => html.replace('</main>', '<a href="/missing-speaker-fixture">Missing</a></main>')),
    'broken fragment': rewrite(route, (html) => html.replace('</main>', '<a href="#missing-fixture">Missing</a></main>')),
    'unresolved heading reference': rewrite(route, (html) => html.replace('aria-labelledby="talk-title"', 'aria-labelledby="missing-heading"')),
    'orphaned indexable talk': rewrite(hub, orphan),
    'malformed JSON-LD': rewrite(route, (html) => html.replace('application/ld+json">', 'application/ld+json">{')),
    'schema claim mismatch': rewrite(route, (html) => html.replace('"@type":"CreativeWork"', '"@type":"CreativeWork","award":"Unverified fixture"')),
    'missing recording link': rewrite(route, (html) => html.replaceAll(`href="${talk.recording.watchUrl}"`, 'href="https://example.com/other"')),
    'misaligned visible breadcrumb': rewrite(route, (html) => html.replace('aria-label="Breadcrumb"', 'aria-label="Wrong hierarchy"')),
    'player before activation': rewrite(route, (html) => html.replace('id="talk-recording">Recording</h2>',
      'id="talk-recording">Recording</h2><iframe src="https://example.com/fixture" title="Fixture player"></iframe>')),
    'disconnected project author': rewrite(join(dist, 'projects.html'), (html) => html.replaceAll(
      '/blog/author/eduardo-aparicio-cardenes#person', '/projects#other-person'), 'author'),
    'disconnected article publisher': rewrite(join(dist, 'blog', 'leveraging-metrics-to-communicate-business-value.html'),
      (html) => html.replace('"publisher":{"@id":"' + origin + '/blog/author/eduardo-aparicio-cardenes#person"}',
        '"publisher":{"@id":"' + origin + '/projects#other-person"}'), 'author'),
    'contextual link moved to another section': rewrite(viennaPage, (html) => {
      const link = html.match(approvedAnchor)[0];
      return html.replace(link, '').replace(`<h3>${confidence.title}</h3>`, (heading) => heading + link);
    }, vienna.id),
    'contextual destination repeated in one section': rewrite(viennaPage, (html) => html.replace(approvedAnchor,
      (link) => link + link.replace(reference.title, 'A second label for the same destination')), vienna.id),
    'missing preview association': rewrite(route, (html) => html.replace(`href="${firstSlide.preview.src}"`, `href="${secondSlide.preview.src}"`)),
    'incorrect rendered slide ordering': rewrite(route, (html) => html.replace(`id="slide-${firstSlide.id}"`, 'id="slide-fixture"')
      .replace(`id="slide-${secondSlide.id}"`, `id="slide-${firstSlide.id}"`).replace('id="slide-fixture"', `id="slide-${secondSlide.id}"`)),
    'extra public slide or private source': (expected) => {
      const file = join(dist, 'slides', 'unapproved-source.fixture');
      writeFileSync(file, 'Synthetic fixture only');
      try { check(expected, 'export'); } finally { rmSync(file); }
    },
  };
  await t.test('valid crawlable noindex page with no optional media', () => cleanNoindex((...args) => check('PASS', null, ...args)));
  check('PASS');
  for (const [name, expected] of acceptance.export) {
    await t.test(name, () => {
      cases[name](expected);
      check('PASS');
    });
  }

  // Exercise hosting and visible-content checks independently of the frozen minimum matrix.
  await t.test('an agent-scoped noindex header conflicts with the sitemap', () => {
    changedFile(join(dist, '_headers'), (headers) => headers + `\n\n${from}\n  X-Robots-Tag: googlebot:noindex\n`,
      () => check('SEO_ROBOTS', talk.id));
    check('PASS');
  });
  await t.test('a wildcard redirect can shadow active routes', () => {
    changedFile(join(dist, '_redirects'), (rules) => rules + '\n/* /about 301\n',
      () => check('SEO_REDIRECT_GRAPH', 'hosting'));
    check('PASS');
  });
  await t.test('static background copy is required even when metadata remains', () => {
    const paragraph = talk.detail.background[0];
    changedFile(route, (html) => html.replace(paragraph, 'Removed by the acceptance fixture.'),
      () => check('SPEAKER_CONTENT', talk.id));
    check('PASS');
  });
  await t.test('a playbook must preserve its native list order', () => {
    const example = stock.find(({ detail }) => detail?.playbook);
    const file = join(dist, 'speaker', example.slug + '.html');
    changedFile(file, (html) => html.replace(/(<h2 id="talk-playbook">[^<]+<\/h2><ol>)(<li>[^<]+<\/li>)(<li>[^<]+<\/li>)/,
      '$1$3$2'), () => check('SPEAKER_CONTENT', example.id));
    check('PASS');
  });

  const existingRules = compatibility.parseRedirects(read(join(dist, '_redirects')));
  const historicalAliases = existingRules
    .filter(({ to: destination }) => destination === from)
    .map(({ from: historical, status }) => ({ from: historical, to, status }));
  const mappings = [{ from, to, status: 301 }, { from: from + '/', to, status: 301 }, ...historicalAliases];
  const savePlan = (changes, redirects) => writeFileSync(planFile, JSON.stringify({ changes, redirects }));
  const change = { id: talk.id, slug: to.split('/').at(-1) };
  const deckChange = { ...change, deckSlug: 'payment-iframe-fixture' };
  const next = { ...slideImages.withDeckSlug(talk, deckChange.deckSlug), slug: deckChange.slug };
  const moved = compatibility.movedPublicPaths(talk, next);
  const mediaMappings = (paths) => [...Array.from(paths, ([from, to]) => ({ from, to, status: 301 })),
    ...existingRules.filter(({ to }) => paths.has(to)).map((rule) => ({ ...rule, to: paths.get(rule.to) }))];
  const graphCases = {
    'complete direct mapping': () => check('PASS', null, '--plan', planFile),
    'missing required mapping': (expected) => {
      savePlan([change], []);
      check(expected, talk.id, '--plan', planFile);
    },
    'missing trailing slash alias': (expected) => {
      savePlan([change], mappings.filter(({ from: source }) => source !== from + '/'));
      check(expected, talk.id, '--plan', planFile);
    },
    loop: (expected) => changedFile(join(dist, '_redirects'), (text) =>
      text + '\n/speaker/fixture-loop /speaker/fixture-loop 301\n', () => check(expected, 'hosting')),
    chain: (expected) => changedFile(join(dist, '_redirects'), (text) =>
      text + `\n/speaker/fixture-chain /speaker/fixture-intermediate 301\n/speaker/fixture-intermediate ${from} 301\n`, () => check(expected, 'hosting')),
    'destination collision': (expected) => {
      savePlan([{ ...change, slug: noMedia.slug }], mappings);
      check(expected, talk.id, '--plan', planFile);
    },
    'missing migrated slide download mapping': (expected) => {
      const download = talk.deck.slides.find((slide) => slide.download).download.src;
      assert.ok(moved.has(download), 'The plan must include published originals');
      savePlan([deckChange], mediaMappings(moved));
      check('PASS', null, '--plan', planFile);
      savePlan([deckChange], mediaMappings(moved).filter(({ from }) => from !== download));
      check(expected, talk.id, '--plan', planFile);
    },
    'missing migrated responsive preview mapping': (expected) => {
      const responsiveChange = { id: peer.id, slug: 'hybrid-rendering-fixture', deckSlug: 'hybrid-rendering-fixture' };
      const replacement = { ...slideImages.withDeckSlug(peer, responsiveChange.deckSlug), slug: responsiveChange.slug };
      const paths = compatibility.movedPublicPaths(peer, replacement);
      const responsive = slideImages.smallPreviewPath(peer.deck.slides.find(({ preview }) => preview.width > 768).preview.src);
      assert.ok(paths.has(responsive), 'The plan must include published responsive previews');
      savePlan([responsiveChange], mediaMappings(paths));
      check('PASS', null, '--plan', planFile);
      savePlan([responsiveChange], mediaMappings(paths).filter(({ from }) => from !== responsive));
      check(expected, peer.id, '--plan', planFile);
    },
    'missing migrated site cover variant mapping': (expected) => {
      const cover = [...moved.keys()].find(compatibility.isGeneratedSpeakerCover);
      assert.ok(cover, 'The plan must include rendered site cover variants');
      savePlan([deckChange], mediaMappings(moved).filter(({ from }) => from !== cover));
      check(expected, talk.id, '--plan', planFile);
    },
    'removed previously exported alias': (expected) => {
      const redirects = join(dist, '_redirects');
      const previous = join(folder, 'previous-redirects');
      const alias = existingRules.find(({ from, to }) => from.startsWith('/images/speaker/slides/') && to === firstSlide.preview.src);
      assert.ok(alias, 'Use an actual published alias');
      writeFileSync(previous, read(redirects));
      check('PASS', null, '--previous-redirects', previous);
      changedFile(redirects, (text) => text.split('\n').filter((line) => !line.startsWith(alias.from + ' ')).join('\n'),
        () => check(expected, 'historical alias', '--previous-redirects', previous));
    },
    'missing legacy download target': (expected) => changedFile(join(dist, '_redirects'), (text) =>
      text + '\n/slides/fixture-original.png /slides/fixture-missing.png 301\n', () => check(expected, 'hosting')),
  };
  savePlan([change], mappings);
  check('PASS', null, '--plan', planFile);
  for (const [name, expected] of acceptance.compatibility) {
    await t.test(name, () => {
      graphCases[name](expected);
      savePlan([change], mappings);
      check('PASS', null, '--plan', planFile);
    });
  }
});

test('acceptance · approved metadata survives rendering and exact title drift fails the export guard', async (t) => {
  const { dist } = temporaryExport(t);
  for (const [id, approval] of Object.entries(acceptance.approvedMetadata)) {
    const talk = stock.find((entry) => entry.id === id);
    assert.equal(talk.seo.title, approval.title);
    assert.equal(talk.seo.description, approval.description);
    const file = join(dist, 'speaker', talk.slug + '.html');
    const result = run('verify-speaker-output.js', '--dist', dist, '--inventory');
    assert.equal(result.status, 0, result.output);
    const page = JSON.parse(result.stdout).inventory.find((entry) => entry.id === id);
    assert.equal(page.title, approval.title);
    assert.deepEqual(page.h1, [talk.title]);
    assert.deepEqual(page.canonical, [origin + '/speaker/' + talk.slug]);
    assert.equal(page.description, approval.description);
    for (const platform of ['og', 'twitter']) {
      assert.deepEqual(page.social[platform + ':title'], [approval.title]);
      assert.deepEqual(page.social[platform + ':description'], [approval.description]);
    }
    for (const rejected of approval.rejected) {
      const driftCases = [
        ['HTML title', /<title>[^<]+<\/title>/, `<title>${rejected}</title>`, 'SEO_METADATA'],
        ['Open Graph title', /(<meta property="og:title" content=")[^"]+/, `$1${rejected}`, 'SEO_SOCIAL'],
        ['Twitter title', /(<meta name="twitter:title" content=")[^"]+/, `$1${rejected}`, 'SEO_SOCIAL'],
      ];
      for (const [channel, pattern, replacement, rule] of driftCases) {
        await t.test(`${channel} drift · ${rejected}`, () => changedFile(file,
          (html) => html.replace(pattern, replacement), () => {
            const failed = run('verify-speaker-output.js', '--dist', dist, '--json');
            assert.equal(failed.status, 1, failed.output);
            assert(JSON.parse(failed.stdout).findings.some((finding) => finding.id === id && finding.rule === rule));
          }));
      }
    }
  }
});

test('acceptance · inventory exposes page-specific metadata while retaining default author branding', () => {
  const result = run('verify-speaker-output.js', '--inventory');
  assert.equal(result.status, 0, result.output);
  const { inventory } = JSON.parse(result.stdout);
  const peers = stock.filter(({ id }) => ['cityjs-london-2026', 'react-alicante-2026'].includes(id));
  assert.equal(peers.length, 2);
  assert.equal(peers[0].title, peers[1].title);
  assert.notEqual(peers[0].seo.title, peers[1].seo.title);
  for (const { id, slug, title, seo } of peers) {
    const record = inventory.find((entry) => entry.id === id);
    const expectedTitle = acceptance.approvedMetadata[id]?.title ?? `${seo.title} | Eduardo Aparicio Cardenes`;
    assert.equal(record.route, '/speaker/' + slug);
    assert.deepEqual(record.h1, [title]);
    assert.deepEqual(record.canonical, [origin + record.route]);
    assert.equal(record.title, expectedTitle);
    assert.equal(record.description, seo.description);
    assert.deepEqual(record.social['og:url'], record.canonical);
    for (const platform of ['og', 'twitter']) {
      assert.deepEqual(record.social[platform + ':title'], [expectedTitle]);
      assert.deepEqual(record.social[platform + ':description'], [seo.description]);
    }
  }
  const unrelated = stock.find(({ id }) => id === 'halfstack-london-2025');
  const unrelatedRecord = inventory.find(({ id }) => id === unrelated.id);
  assert.equal(unrelatedRecord.title, `${unrelated.seo.title} | Eduardo Aparicio Cardenes`);
});

test('acceptance · discovery evidence structure requires a comparison and actionable source context', () => {
  const cases = JSON.parse(read(join(root, 'tests/fixtures/discovery-cases.json')));
  const heldouts = JSON.parse(read(join(root, 'tests/fixtures/discovery-heldouts.json')));
  const { responses } = JSON.parse(read(join(root, 'tests/fixtures/discovery-responses.json')));
  const required = ['current', 'intent', 'meaning', 'value', 'evidence', 'downside', 'authority',
    'validation', 'factsConfidence', 'effectConfidence', 'effort'];
  const errors = (response) => {
    const missing = required.filter((field) => typeof response[field] !== 'string' || !response[field].trim());
    if (!response.alternative?.trim() && !response.reason?.trim()) missing.push('comparison');
    if (!['PROPOSE', 'RETAIN', 'INVESTIGATE'].includes(response.disposition)) missing.push('disposition');
    return missing;
  };
  assert.deepEqual(responses.map(({ id }) => id).sort(),
    [...cases.cases, ...heldouts].map(({ id }) => id).sort());
  for (const response of responses) assert.deepEqual(errors(response), [], response.id);
  const valid = responses[0];
  assert(errors({ ...valid, alternative: '', reason: '' }).includes('comparison'));
  assert(errors({ ...valid, evidence: '' }).includes('evidence'));
  assert(errors({ ...valid, validation: '' }).includes('validation'));
  assert(errors({ ...valid, disposition: 'CHANGE EVERYTHING' }).includes('disposition'));
  // Evidence truth, generic retention and causal claims require the separate semantic review.
});

test('acceptance · URL migration retains analytics and deck identity', () => {
  const previous = stock.find(({ id }) => id === 'react-alicante-2026');
  const current = { ...previous, slug: 'payment-iframe-identity-fixture' };
  const redirects = Array.from(compatibility.movedPublicPaths(previous, current), ([from, to]) => ({ from, to, status: 301 }));
  const check = (candidate) => {
    const findings = [];
    compatibility.verifyCompatibility({ redirects, previous: [previous], appearances: [candidate],
      file: (path) => path === '/speaker/' + current.slug, report: (...finding) => findings.push(finding) });
    return findings;
  };
  assert.deepEqual(check(current), []);
  const changed = { ...current, familyKey: 'fixture', workKey: 'fixture',
    deck: { ...current.deck, id: 'fixture', revision: 'fixture' } };
  assert.deepEqual(check(changed).map(([rule, id, , expected]) => [rule, id, Object.keys(expected)[0]]),
    ['familyKey', 'workKey', 'deck.id', 'deck.revision'].map((field) => ['SPEAKER_IDENTITY', previous.id, field]));
});

test('acceptance · an approved detail retirement leaves media and historical alias requirements intact', () => {
  const previous = stock.find(({ id }) => id === 'cityjs-london-2026');
  const current = { ...previous, slug: 'retirement-fixture-canonical' };
  const oldPath = '/speaker/' + previous.slug;
  const currentPath = '/speaker/' + current.slug;
  const retirements = [{ id: previous.id, retiredDetailSlug: previous.slug }];
  const alias = { from: '/speaker/event-fixture-alias', to: currentPath, status: 301 };
  const check = ({ redirects = [alias], registrations = retirements, extra = [], candidate = current } = {}) => {
    const findings = [];
    compatibility.verifyCompatibility({
      redirects, previous: [previous], appearances: [candidate], retirements: registrations,
      previousRedirects: [{ ...alias, to: oldPath }],
      file: (path) => [currentPath, ...extra].includes(path),
      report: (rule) => findings.push(rule),
    });
    return findings;
  };
  assert.deepEqual(check(), []);
  assert(check({ registrations: [] }).includes('SEO_REDIRECT_MAPPING'));
  assert(check({ redirects: [] }).includes('SEO_REDIRECT_MAPPING'));
  assert(check({ redirects: [alias, { ...alias, from: oldPath }] }).includes('SEO_RETIREMENT'));
  assert(check({ redirects: [alias, { ...alias, from: '/speaker/*' }] }).includes('SEO_RETIREMENT'));
  assert(check({ extra: [oldPath + '.html'] }).includes('SEO_RETIREMENT'));
  assert(check({ candidate: { ...current, deck: undefined } }).includes('SEO_REDIRECT_MAPPING'));
});

test('acceptance · a changed protected pixel fails the existing section comparator', async (t) => {
  const dirt = mkdtempSync(join(tmpdir(), 'speaker-pixels-'));
  t.after(() => rmSync(dirt, { recursive: true, force: true }));
  const baseline = join(dirt, 'baseline.png');
  const capture = (colour) => sharp({ create: { width: 2, height: 2, channels: 3, background: colour } }).png().toBuffer();
  const original = await capture('white');
  writeFileSync(baseline, original);
  await assertSameSection(original, baseline);
  await assert.rejects(assertSameSection(await capture('black'), baseline, 'fixture'), /protected section pixels changed/);
  await assertSameSection(original, baseline);
});
