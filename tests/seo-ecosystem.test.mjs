
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import graphTools from '../scripts/lib/seo-graph.js';
import verifier from '../scripts/verify-seo-output.js';

const { createSeoGraph } = graphTools;
const { relationshipCandidates, reviewGraph } = verifier;
const origin = 'https://example.test';

function fixture(t, pages, { redirects = '', listed = Object.keys(pages), sitemap = [] } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'seo-ecosystem-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  for (const [route, page] of Object.entries(pages)) {
    const {
      body,
      canonical = new URL(route, origin).href,
      robots,
      script = '',
      title = route,
    } = typeof page === 'string' ? { body: page } : page;

    const path = join(root, route === '/' ? 'index.html' : route.slice(1) + '.html');

    mkdirSync(dirname(path), { recursive: true });

    writeFileSync(path, `<!doctype html><html><head>
      ${title === null ? '' : `<title>${title}</title>`}
      <meta name="description" content="Fixture">
      ${canonical ? `<link rel="canonical" href="${canonical}">` : ''}
      ${robots ? `<meta name="robots" content="${robots}">` : ''}
      ${script}</head>
      <body>${body}</body></html>`);
  }

  writeFileSync(join(root, 'sitemap.xml'), `<s:urlset xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9"
    xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${[
      ...listed.map((route) => new URL(route, origin).href),
      ...sitemap,
    ].map((url) => `<s:url><s:loc>${url}</s:loc><image:image><image:loc>${origin}/cover.jpg</image:loc></image:image></s:url>`).join('')}</s:urlset>`);

  writeFileSync(join(root, '_redirects'), redirects);

  return createSeoGraph({
    root,
    origin,
    revision: 'fixture',
    routes: Object.keys(pages),
  });
}

test('extracts strategic paths without counting repeated footer links as editorial discovery', (t) => {
  const footer = '<footer><a href="/coaching">Coaching</a><a href="/coaching">Coaching</a></footer>';

  const graph = fixture(t, {
    '/': `<header><nav aria-label="Main navigation"><a href="/blog/article">Article</a></nav></header>
      <main><h1>Home</h1></main>${footer}`,
    '/coaching': '<main><h1>Coaching</h1></main>',
    '/blog/article': `<article><h1 id="article">Article</h1><a href="#article">This section</a></article>${footer}`,
    '/speaker/talk': '<h1>Talk</h1>',
  });

  assert.deepEqual(graph.nodes['/coaching'].incoming, ['/', '/blog/article']);
  assert.deepEqual(graph.nodes['/coaching'].contextualIncoming, []);
  assert.deepEqual(graph.templateOnly, ['/blog/article', '/coaching']);
  assert.deepEqual(graph.orphans, ['/speaker/talk']);
  assert.deepEqual(graph.unreachable, ['/speaker/talk']);
  assert.equal(graph.nodes['/coaching'].depth, 1);

  const findings = reviewGraph(graph, {
    pillars: ['/coaching', '/speaker/talk'],
  });

  assert.deepEqual(
    findings
      .filter(({ code }) => code === 'STRATEGIC_ENTRY')
      .map(({ route }) => route),
    ['/coaching', '/speaker/talk'],
  );
});

test('keeps article-local related links and legitimate one-way source citations separate', (t) => {
  const article = '<article><h1>Article</h1><a href="/reference">Reference</a>';

  const pages = {
    '/': '<main><h1>Home</h1><a href="/speaker/migration">Migration</a><a href="/blog/article">Article</a></main>',
    '/speaker/migration': '<article><h1>Migration</h1><a href="/blog/article">Implementation tutorial</a></article>',
    '/blog/article': article + '</article>',
    '/reference': '<h1>Reference</h1>',
  };

  const before = fixture(t, pages);

  assert.deepEqual(relationshipCandidates(before), [
    {
      rule: 'SEO-E04',
      source: '/speaker/migration',
      target: '/blog/article',
      text: 'Implementation tutorial',
    },
  ]);

  const after = fixture(t, {
    ...pages,
    '/blog/article': article +
      '<footer><section aria-labelledby="related-appearances"><a href="/speaker/migration">Migration walkthrough</a></section></footer></article>',
  });

  assert.deepEqual(relationshipCandidates(after), []);

  assert.equal(
    after.edges.find(({ text }) => text === 'Migration walkthrough').region,
    'related',
  );

  assert.equal(after.nodes['/reference'].depth, 2);
});

test('preserves query and fragment evidence and verifies permanent redirects from static rules', (t) => {
  const pages = {
    '/': '<main><h1>Home</h1><a href="/speaker?topic=api#archive">API talks</a><a href="/old#old-fragment">Former page</a></main>',
    '/speaker': '<main><h1 id="archive">Archive</h1></main>',
    '/old': {
      canonical: null,
      script: '<meta http-equiv="refresh" content="0;url=/speaker">',
      body: '',
    },
  };

  const settings = {
    listed: ['/', '/speaker'],
  };

  const graph = fixture(t, pages, {
    ...settings,
    redirects: '/old /speaker 301',
  });

  assert.equal(graph.sitemap.length, 2);

  const edge = graph.edges.find(({ text }) => text === 'API talks');

  assert.deepEqual(
    [edge.target, edge.query, edge.fragment, edge.eligible],
    ['/speaker', '?topic=api', '#archive', true],
  );

  assert.equal(
    graph.edges.find(({ target }) => target === '/old').destinationStatus,
    301,
  );

  const expected = {
    redirectTargets: {
      '/old': '/speaker',
    },
  };

  assert(
    !reviewGraph(graph, expected).some(({ code }) => code === 'LEGACY_REDIRECT'),
  );

  const withoutRule = fixture(t, pages, settings);

  assert(
    reviewGraph(withoutRule, expected).some(({ code }) => code === 'LEGACY_REDIRECT'),
  );

  assert.equal(withoutRule.nodes['/old'].indexability, 'client-redirect');
});

test('rejects wrong canonicals, sitemap-only URLs, and missing fragments with DOM evidence', (t) => {
  const graph = fixture(t, {
    '/': '<main><h1>Home</h1><a href="/article#missing">Article excerpt</a></main>',
    '/article': {
      body: '<h1>Article</h1>',
      canonical: origin + '/other',
    },
    '/copy': {
      body: '<main id="content"><h1>Copy</h1><a href="#content">Skip to content</a></main>',
      canonical: origin + '/',
    },
  }, {
    listed: ['/', '/article'],
    sitemap: [origin + '/missing', 'https://different.test/'],
  });

  assert.deepEqual(
    graph.sitemapNotExported,
    [origin + '/missing', 'https://different.test/'],
  );

  const findings = reviewGraph(graph);

  assert(
    findings.some(({ code, route }) => code === 'CANONICAL' && route === '/article'),
  );

  assert.equal(
    findings.filter(({ code }) => code === 'ANCHOR_NONCANONICAL').length,
    0,
  );

  const broken = findings.find(({ code }) => code === 'ANCHOR_BROKEN');

  assert.equal(broken.detail.href, '/article#missing');
  assert.match(broken.detail.locator, /a:nth-of-type\(1\)$/);
});

test('the recorded semantic replay adjudicates all supplied cases, including the one-way control', () => {
  const readFixture = (name) =>
    JSON.parse(
      readFileSync(
        new URL(`./fixtures/seo-ecosystem-${name}.json`, import.meta.url),
      ),
    );

  const inputs = readFixture('cases').cases;
  const expected = readFixture('expected').cases;
  const observed = readFixture('replay').cases;

  assert.deepEqual(
    expected.map(({ id }) => id),
    inputs.map(({ id }) => id),
  );

  assert.deepEqual(
    observed.map(({ id }) => id),
    inputs.map(({ id }) => id),
  );

  for (const [index, answer] of expected.entries()) {
    const actual = observed[index];
    const flagged = actual.priority !== null;

    assert.equal(
      flagged,
      answer.expected_outcome === 'DEFECT_OR_UNVERIFIED_CLAIM',
      answer.id,
    );

    assert.equal(actual.priority, answer.expected_priority, answer.id);
    assert.equal(actual.rule, answer.rule, answer.id);
    assert(actual.finding, answer.id);
  }
});

test('distinguishes document titles from SVG titles', (t) => {
  const graph = fixture(t, {
    '/': {
      title: 'Software Factory',
      body: `<main><h1>Software Factory</h1>
        <svg role="img">
          <title>Token consumption</title>
          <g><title>Weekly consumption</title></g>
          <g><title>Monthly consumption</title></g>
        </svg>
      </main>`,
    },
  });

  assert.deepEqual(
    graph.nodes['/'].title,
    ['Software Factory'],
  );

  assert.equal(
    reviewGraph(graph).some(
      ({ code, route }) => code === 'TITLE' && route === '/',
    ),
    false,
  );
});

test('continues rejecting duplicate document titles', (t) => {
  const graph = fixture(t, {
    '/': {
      title: 'Home',
      body: '<main><h1>Home</h1><svg><title>Chart title</title></svg></main>',
      script: '<title>Duplicate title</title>',
    },
  });

  assert.deepEqual(
    graph.nodes['/'].title,
    ['Home', 'Duplicate title'],
  );

  assert.equal(
    reviewGraph(graph).some(
      ({ code, route }) => code === 'TITLE' && route === '/',
    ),
    true,
  );
});

test('rejects missing document titles even when SVG titles are present', (t) => {
  const graph = fixture(t, {
    '/': {
      title: null,
      body: '<main><h1>Home</h1><svg><title>Chart title</title></svg></main>',
    },
  });

  assert.deepEqual(graph.nodes['/'].title, []);

  assert.equal(
    reviewGraph(graph).some(
      ({ code, route }) => code === 'TITLE' && route === '/',
    ),
    true,
  );
});
