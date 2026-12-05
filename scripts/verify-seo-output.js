const { parseArgs } = require('node:util');
const { readFileSync, existsSync } = require('node:fs');
const { absoluteUrl, createSeoGraph } = require('./lib/seo-graph');

function reviewGraph(graph, { pillars = [], requireHomeCta = false, journeys = {}, redirectTargets = {} } = {}) {
  const findings = [];
  const add = (rule, code, route, detail) => findings.push({ rule, code, route, detail });
  const indexable = Object.values(graph.nodes).filter((node) => node.indexability === 'indexable');
  const titles = new Map();
  for (const node of indexable) {
    const { route, url, canonical, h1, title, description, social } = node;
    if (canonical.length !== 1 || absoluteUrl(canonical[0]) !== url) add('SEO-E07', 'CANONICAL', route, canonical);
    if (h1.length !== 1 || !h1[0]) add('SEO-E07', 'H1', route, h1);
    if (title.length !== 1 || !title[0]) add('SEO-E07', 'TITLE', route, title);
    if (description.length !== 1 || !description[0]) add('SEO-E07', 'DESCRIPTION', route, description);
    if (node.schema.includes(null)) add('SEO-E07', 'JSON_LD', route, node.schema);
    if (social['og:url'].some((value) => absoluteUrl(value) !== url)) add('SEO-E07', 'SOCIAL_URL', route, social['og:url']);
    if (!node.sitemap) add('SEO-E07', 'NOT_IN_SITEMAP', route, node.status);
    if (title[0]) {
      const key = title[0].toLowerCase();
      if (titles.has(key)) add('SEO-E07', 'DUPLICATE_TITLE', route, titles.get(key));
      else titles.set(key, route);
    }
  }

  for (const route of graph.orphans) add('SEO-E02', 'ORPHAN', route, 'No incoming eligible anchor');
  for (const route of graph.unreachable) add('SEO-E02', 'UNREACHABLE', route, 'No eligible path from home');
  for (const url of graph.sitemapNotExported) add('SEO-E07', 'SITEMAP_ONLY', url, 'No exported HTML at the canonical origin');
  for (const node of Object.values(graph.nodes)) {
    if (node.sitemap && node.indexability !== 'indexable') add('SEO-E07', 'SITEMAP_EXCLUDED_NODE', node.route, node.indexability);
    if (node.indexability === 'client-redirect') add('SEO-E07', 'CLIENT_REDIRECT', node.route, 'Export has a client redirect without a matching static redirect');
    if (node.indexability === 'alternate-canonical') {
      const canonicalTarget = Object.values(graph.nodes).find(({ url }) => url === absoluteUrl(node.canonical[0]));
      if (canonicalTarget?.indexability !== 'indexable' || canonicalTarget.canonical.length !== 1 ||
          absoluteUrl(canonicalTarget.canonical[0]) !== canonicalTarget.url) {
        add('SEO-E07', 'CANONICAL_TARGET', node.route, node.canonical);
      }
    }
  }
  for (const edge of graph.edges) {
    if (['broken', 'redirect', 'noncanonical'].includes(edge.status) && graph.nodes[edge.source].status === 200) {
      add('SEO-E02', 'ANCHOR_' + edge.status.toUpperCase(), edge.source, { href: edge.href, locator: edge.locator });
    }
  }
  for (const route of pillars) {
    const incoming = graph.edges.filter((edge) => edge.source === '/' && edge.target === route && edge.eligible);
    const hasPrimary = incoming.some(({ region }) => region === 'primary-nav');
    const hasContextual = incoming.some(({ region }) => region === 'cta' || (!requireHomeCta && region === 'editorial'));
    if (!hasPrimary || !hasContextual) add('SEO-E03', 'STRATEGIC_ENTRY', route, { hasPrimary, hasContextual });
  }
  for (const [source, destinations] of Object.entries(journeys)) {
    const outgoing = graph.nodes[source]?.contextualOutgoing ?? [];
    for (const target of destinations) {
      if (!outgoing.includes(target)) add('SEO-E06', 'IDENTITY_JOURNEY', source, target);
    }
  }
  for (const [source, destination] of Object.entries(redirectTargets)) {
    const rules = graph.redirections.filter((rule) => rule.from === source);
    if (rules.length !== 1 || ![301, 308].includes(rules[0].status) || rules[0].to !== destination ||
        graph.nodes[destination]?.indexability !== 'indexable' || graph.redirections.some((rule) => rule.from === destination)) {
      add('SEO-E07', 'LEGACY_REDIRECT', source, { destination, rules });
    }
  }
  return findings;
}

function relationshipCandidates(graph) {
  const candidates = new Map();
  const contextual = new Set(['editorial', 'related']);
  for (const { source, target, eligible, region, text } of graph.edges) {
    if (!eligible || !source.startsWith('/speaker/') || !target.startsWith('/blog/')) continue;
    const hub = target.startsWith('/blog/topics/');
    if ((!contextual.has(region) && !hub) || target.startsWith('/blog/tag/') || target.startsWith('/blog/author/')) continue;
    const sourceNode = graph.nodes[source];
    const targetNode = graph.nodes[target];
    if (sourceNode.indexability !== 'indexable' || targetNode.indexability !== 'indexable') continue;
    if (targetNode.contextualOutgoing.includes(source)) continue;
    candidates.set(source + '\n' + target, { rule: hub ? 'SEO-E05' : 'SEO-E04', source, target, text });
  }
  return [...candidates.values()];
}

function main() {
  const { values } = parseArgs({ options: {
    root: { type: 'string', default: 'dist' },
    origin: { type: 'string', default: process.env.NEXT_PUBLIC_BASE_URL || 'https://eduardoac.dev' },
    revision: { type: 'string' },
    manifest: { type: 'string', default: '.next/prerender-manifest.json' },
    inventory: { type: 'boolean' },
    check: { type: 'boolean' },
  } });
  if (values.inventory && !values.revision) throw new Error('--inventory requires --revision');
  const routes = existsSync(values.manifest) ? Object.keys(JSON.parse(readFileSync(values.manifest, 'utf8')).routes) : [];
  const graph = createSeoGraph({ root: values.root, origin: new URL(values.origin).origin, revision: values.revision, routes });
  const findings = reviewGraph(graph, {
    pillars: ['/speaker', '/blog', '/mentoring'],
    requireHomeCta: true,
    journeys: {
      '/about': ['/speaker', '/mentoring'],
      '/blog/author/eduardo-aparicio-cardenes': ['/speaker', '/blog', '/mentoring'],
    },
    redirectTargets: {
      '/mentor-profile': '/mentoring', '/mentor-profile/': '/mentoring', '/mentor-profile.html': '/mentoring',
      '/frontend-profile': '/profile/v2/frontend', '/frontend-profile/': '/profile/v2/frontend',
      '/frontend-profile.html': '/profile/v2/frontend', '/profile/frontend': '/profile/v2/frontend',
      '/profile/frontend/': '/profile/v2/frontend', '/profile/frontend.html': '/profile/v2/frontend',
    },
  });
  const candidates = relationshipCandidates(graph);
  if (values.inventory) {
    console.log(JSON.stringify({ ...graph, findings, candidates }));
  } else {
    for (const { rule, code, route, detail } of findings) console.log(rule, code, route, JSON.stringify(detail));
    console.log(`SEO export: ${Object.keys(graph.nodes).length} HTML files, ${graph.edges.length} anchors, ${findings.length} findings, ${candidates.length} relationships for editorial review.`);
  }
  if (values.check && findings.length) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = { relationshipCandidates, reviewGraph };
