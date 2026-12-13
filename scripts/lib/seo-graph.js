const { createHash } = require('node:crypto');
const { existsSync, readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { DomUtils } = require('htmlparser2');
const { parser } = require('sax');
const { resolveExport } = require('./exported-html');
const { parseRedirects } = require('./speaker-compatibility');

const pagePath = (pathname) => pathname.replace(/(?:^|\/)index\.html$|\.html$|\/$/g, '') || '/';
const absoluteUrl = (value) => {
  try { return new URL(value).href; } catch { return null; }
};
const contextual = new Set(['editorial', 'related', 'author', 'cta']);
const redirects = new Set([301, 302, 303, 307, 308]);
const errors = new Set(['/404', '/_not-found']);

function sitemapLinks(xml) {
  const urls = [];
  const stream = parser(true, { xmlns: true });
  let location;
  let locationTag;
  stream.onopentag = ({ local, uri, name }) => {
    if (local === 'loc' && uri === 'http://www.sitemaps.org/schemas/sitemap/0.9') {
      location = '';
      locationTag = name;
    }
  };
  stream.ontext = (value) => { if (location !== undefined) location += value; };
  stream.onclosetag = (name) => {
    if (location !== undefined && name === locationTag) {
      urls.push(location.trim());
      location = undefined;
    }
  };
  stream.write(xml).close();
  return urls;
}

function anchorRegion(anchor) {
  const ancestors = [];
  for (let parent = anchor.parent; parent; parent = parent.parent) ancestors.push(parent);
  const matches = (predicate) => ancestors.some(predicate);
  const inContent = matches(({ attribs, name }) => attribs?.id === 'main-content' || name === 'main' || name === 'article');
  const label = (node) => node.attribs?.['aria-label'] ?? '';
  const headingRef = (node) => node.attribs?.['aria-labelledby'] ?? '';
  const classes = (node) => node.attribs?.class ?? '';

  if (matches((node) => /breadcrumb/i.test(label(node)))) return 'breadcrumb';
  if (!inContent) {
    if (matches((node) => node.name === 'nav' && /^(main|mobile) navigation$/i.test(label(node)))) return 'primary-nav';
    if (matches(({ name }) => name === 'footer')) return 'footer';
    if (matches(({ name }) => name === 'header')) return 'header';
    return 'unknown';
  }
  if (matches((node) => /related-|topic-talks|talk-(resources|reading|versions)|mentor-next-step|resources-title/i.test(headingRef(node)) ||
      /related-(posts|post-card)/i.test(classes(node)))) return 'related';
  if (matches((node) => /BlogAuthorCard|blog-post-meta-author|author-hero-copy/i.test(classes(node)))) return 'author';
  if (matches((node) => /pagination/i.test(classes(node) + label(node)))) return 'pagination';
  if (matches((node) => /topic-hub|archive-tags|blog-post-tags/i.test(classes(node)))) return 'taxonomy';
  if (matches((node) => /engineering-paths-title|speaker-invitation-title/i.test(headingRef(node)))) return 'cta';
  if (matches(({ name }) => name === 'nav')) return 'unknown';
  if (anchor.attribs?.['data-seo-cta'] === 'true') return 'cta';
  if (matches(({ name }) => name === 'article')) return 'editorial';
  if (matches(({ name }) => name === 'main')) return 'editorial';
  return 'unknown';
}

function makeLocator(node) {
  const parts = [];
  for (let current = node; current && current.name; current = current.parent) {
    if (current.attribs.id) {
      parts.unshift('#' + cssIdentifier(current.attribs.id));
      break;
    }
    const siblings = current.parent?.children.filter((entry) => entry.name === current.name) ?? [];
    parts.unshift(current.name + ':nth-of-type(' + (siblings.indexOf(current) + 1) + ')');
  }
  return parts.join(' > ');
}

function cssIdentifier(id) {
  // Escape as code points so the locator can be replayed in a DOM selector.
  return id.replace(/(^[0-9]|[^a-zA-Z0-9_-])/g, (character) => '\\' + character.codePointAt(0).toString(16) + ' ');
}

function createSeoGraph({ root, origin, revision = null, routes = [] }) {
  const readers = resolveExport(root, origin);
  const site = new Set(sitemapLinks(readFileSync(join(root, 'sitemap.xml'), 'utf8')));
  const configuration = join(root, '_redirects');
  const redirections = existsSync(configuration) ? parseRedirects(readFileSync(configuration, 'utf8')) : [];
  // A static redirect is evaluated before the corresponding HTML fallback.
  const staticRules = new Map();
  for (const rule of redirections) {
    if (redirects.has(rule.status) && !/[*:]/.test(rule.from) && !staticRules.has(rule.from)) staticRules.set(rule.from, rule);
  }
  const files = readdirSync(root, { recursive: true }).filter((file) => file.endsWith('.html')).sort();
  const nodes = Object.fromEntries(files.map((file) => {
    const rawUrl = new URL('/' + file, origin).href;
    const route = pagePath('/' + file);
    const html = readers.page('/' + file);
    const url = new URL(route, origin).href;
    const sitemap = site.has(url) || (route === '/' && site.has(origin));
    const h1 = html.withTag('h1').map(html.text);
    const robotDirectives = [...html.meta('robots'), ...html.meta('googlebot')];
    const status = staticRules.get(route)?.status ?? (errors.has(route) ? 404 : 200);
    const clientRedirect = html.withTag('meta').some((node) => node.attribs['http-equiv']?.toLowerCase() === 'refresh')
      || (h1.length === 0 && html.withTag('script').some((node) =>
        /^self\.__next_f\.push\(/.test(DomUtils.textContent(node)) &&
        /NEXT_REDIRECT;(?:replace|push);[^;]+;30[78];/.test(DomUtils.textContent(node))));
    const indexability = status !== 200 ? (redirects.has(status) ? 'redirect' : 'error')
      : clientRedirect ? 'client-redirect'
      : robotDirectives.some((value) => /\b(?:noindex|none)\b/i.test(value)) ? 'noindex'
      : html.canonical.length === 1 && !sitemap && absoluteUrl(html.canonical[0]) !== url ? 'alternate-canonical'
      : 'indexable';
    const schema = html.withTag('script').filter((node) => node.attribs.type === 'application/ld+json').map((node) => {
      try {
        const markup = JSON.parse(DomUtils.textContent(node));
        return (Array.isArray(markup) ? markup : markup['@graph'] ?? [markup]).flatMap((entry) => entry['@type'] ?? []);
      } catch { return null; }
    });
    return [route, {
      rawUrl, route, url, file, status, indexability, sitemap, robotDirectives, canonical: html.canonical, schema,
      title: html.withTag('title')
        .filter((node) => node.parent?.name === 'head')
        .map(html.text),
      h1,
      description: html.meta('description'),
      breadcrumbs: html.withTag('nav').filter((node) => /breadcrumb/i.test(node.attribs['aria-label'] ?? '')).map(html.text),
      social: Object.fromEntries(['og:title', 'og:description', 'og:url', 'og:image', 'twitter:card', 'twitter:title',
        'twitter:description', 'twitter:image'].map((key) => [key, html.meta(key)])),
      sha256: createHash('sha256').update(readFileSync(join(root, file))).digest('hex'),
    }];
  }));

  const edges = Object.values(nodes).flatMap(({ route }) => {
    const html = readers.page(route);
    return html.withTag('a').flatMap((anchor) => {
      const href = anchor.attribs.href;
      if (href === undefined || href === '') return [];
      const link = readers.link(href, route);
      const { url } = link;
      const target = url ? pagePath(url.pathname) : null;
      const targetNode = nodes[target];
      const rule = staticRules.get(url?.pathname);
      const nofollow = anchor.attribs.rel?.toLowerCase().split(/\s+/).includes('nofollow') ?? false;
      const localFragment = route === target && href.startsWith('#');
      const status = link.external ? 'external' : rule || targetNode?.indexability === 'client-redirect' ? 'redirect'
        : !link.valid || (targetNode?.status === 404 && !localFragment) ? 'broken'
        : targetNode ? targetNode.indexability === 'alternate-canonical' && !localFragment ? 'noncanonical' : 'page' : 'asset';
      return [{
        source: route, href, target, query: url?.search ?? null, fragment: url?.hash ?? null,
        normalizedUrl: url?.href ?? null, status, destinationStatus: rule?.status ?? targetNode?.status ?? (link.valid ? 200 : null),
        redirectTo: rule?.to ?? null, eligible: status === 'page' && !nofollow,
        region: anchorRegion(anchor), locator: makeLocator(anchor),
        text: anchor.attribs['aria-label'] || html.text(anchor) ||
          DomUtils.findAll(({ name }) => name === 'img', anchor.children).map(({ attribs }) => attribs.alt).filter(Boolean).join(' '),
      }];
    });
  });

  const outgoing = new Map();
  const incoming = new Map();
  for (const edge of edges) {
    if (!edge.eligible || edge.source === edge.target) continue;
    if (!outgoing.has(edge.source)) outgoing.set(edge.source, []);
    if (!incoming.has(edge.target)) incoming.set(edge.target, []);
    outgoing.get(edge.source).push(edge);
    incoming.get(edge.target).push(edge);
  }
  const depth = new Map([['/', 0]]);
  const queue = ['/'];
  for (const route of queue) {
    for (const { target } of outgoing.get(route) ?? []) {
      if (depth.has(target)) continue;
      depth.set(target, depth.get(route) + 1);
      queue.push(target);
    }
  }
  const sources = (links, field) => [...new Set(links.map((edge) => edge[field]))].sort();

  for (const node of Object.values(nodes)) {
    const links = incoming.get(node.route) ?? [];
    node.depth = depth.get(node.route) ?? null;
    node.incoming = sources(links, 'source');
    node.templateIncoming = sources(links.filter((edge) => ['primary-nav', 'footer', 'header'].includes(edge.region)), 'source');
    node.contextualIncoming = sources(links.filter((edge) => contextual.has(edge.region)), 'source');
    node.templateOnly = links.length > 0 && links.every((edge) => ['primary-nav', 'footer', 'header'].includes(edge.region));
    node.contextualOutgoing = sources((outgoing.get(node.route) ?? []).filter((edge) => contextual.has(edge.region)), 'target');
  }

  const indexable = Object.values(nodes).filter((node) => node.indexability === 'indexable');
  return {
    revision, origin, nodes, edges, redirections, routes, sitemap: [...site],
    sitemapNotExported: [...site].filter((value) => {
      const url = new URL(value);
      return url.origin !== origin || !nodes[pagePath(url.pathname)];
    }),
    manifestNotExported: routes.filter((route) => !nodes[route]),
    orphans: indexable.filter((node) => node.route !== '/' && !node.incoming.length).map((node) => node.route),
    unreachable: indexable.filter((node) => node.depth === null).map((node) => node.route),
    templateOnly: indexable.filter((node) => node.templateOnly).map((node) => node.route),
  };
}

module.exports = { absoluteUrl, createSeoGraph };
