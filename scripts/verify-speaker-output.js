#!/usr/bin/env node

const { execFileSync } = require('node:child_process');
const { existsSync, readFileSync, readdirSync } = require('node:fs');
const { join, relative, resolve, sep } = require('node:path');
const { isDeepStrictEqual, parseArgs } = require('node:util');
const { DomUtils, parseDocument } = require('htmlparser2');
const { parser: xmlParser } = require('sax');
const { resolveExport } = require('./lib/exported-html');
const { generateSpeakerRedirects } = require('./generate-speaker-redirects');
const { parseRedirects, planCompatibility, publicPaths, verifyCompatibility } = require('./lib/speaker-compatibility');

const root = resolve(__dirname, '..');
const cataloguePath = 'content/speaker/appearances.json';
const migrationPath = 'content/speaker/url-migrations.json';
const resolveRoute = ({ slug }) => '/speaker/' + slug;
const authorPath = '/blog/author/eduardo-aparicio-cardenes#person';
const standaloneMetadataTitleIds = new Set(['halfstack-vienna-2026', 'react-alicante-2026', 'cityjs-london-2026']);
const token = (text, word) => (text ?? '').toLowerCase().split(/[\s,]+/).includes(word);
const plainText = (value) => value.replace(/\s+/g, ' ').trim();

function parseSitemap(xml) {
  const strict = xmlParser(true, { xmlns: true });
  let depth = 0;
  let roots = 0;
  strict.onopentag = () => {
    if (depth++ === 0 && ++roots !== 1) throw new Error('Multiple document elements');
  };
  strict.onclosetag = () => { depth -= 1; };
  strict.onerror = (error) => { throw error; };
  strict.ondoctype = () => { throw new Error('Unexpected XML document type'); };
  strict.write(xml).close();
  const sitemap = parseDocument(xml, { xmlMode: true });
  const urlset = DomUtils.findOne((node) => node.name === 'urlset', sitemap.children);
  if (!urlset) throw new Error('Expected a sitemap urlset in sitemap.xml.');
  return DomUtils.getChildren(urlset).filter((node) => node.name === 'url').map(({ children }) => {
    const values = (tag) => children.filter((node) => node.name === tag).map((node) => DomUtils.textContent(node).trim());
    return { locations: values('loc'), dates: values('lastmod'), images: values('image:image') };
  });
}

function crawlAllowed(text, pathname) {
  const groups = [];
  let group;
  for (const line of text.split(/\r?\n/)) {
    const [, key, value] = line.match(/^\s*([\w-]+)\s*:\s*([^#]*?)(?:\s*#.*)?\s*$/) ?? [];
    if (!key) continue;
    if (key.toLowerCase() === 'user-agent') {
      if (!group || group.rules.length) groups.push(group = { agents: [], rules: [] });
      group.agents.push(value.toLowerCase());
    } else if (group && /^(allow|disallow)$/i.test(key)) {
      group.rules.push({ allow: key.toLowerCase() === 'allow', pattern: value });
    }
  }
  const specific = groups.filter(({ agents }) => agents.includes('googlebot'));
  const applicable = specific.length ? specific : groups.filter(({ agents }) => agents.includes('*'));
  const matches = applicable.flatMap(({ rules }) => rules).filter(({ pattern }) => {
    if (!pattern.startsWith('/')) return false;
    const regex = pattern.slice(0, pattern.endsWith('$') ? -1 : undefined)
      .split('*').map((literal) => RegExp.escape(literal)).join('.*');
    return new RegExp('^' + regex + (pattern.endsWith('$') ? '$' : '')).test(pathname);
  });
  const longest = Math.max(0, ...matches.map(({ pattern }) => pattern.length));
  return !matches.length || matches.some(({ allow, pattern }) => allow && pattern.length === longest);
}

function readGraph(page) {
  try {
    return (page?.withTag('script') ?? []).filter(({ attribs }) => attribs.type === 'application/ld+json').flatMap((script) => {
      const value = JSON.parse(DomUtils.textContent(script));
      return Array.isArray(value?.['@graph']) ? value['@graph'] : [value];
    });
  } catch {
    return [];
  }
}

function verifyAuthorReferences(site, origin, appearances, report) {
  const profileRoute = authorPath.split('#')[0];
  const personId = origin + authorPath;
  const profilePage = site.page(profileRoute);
  const profiles = readGraph(profilePage).filter((entity) => entity?.['@type'] === 'ProfilePage');
  const person = profiles[0]?.mainEntity;
  const issue = (route, expected, observed) => report('SEO_AUTHOR', 'author', route, expected, observed,
    'Use the canonical author identity and align it with the visible profile.', `${route.slice(1)}.html`);
  if (profiles.length !== 1 || person?.['@type'] !== 'Person' || person['@id'] !== personId ||
      person.url !== origin + profileRoute || !isDeepStrictEqual(profilePage.withTag('h1').map(profilePage.text), [person.name]) ||
      !person.jobTitle || !profilePage.withTag('li').some((node) => profilePage.text(node) === person.jobTitle)) {
    issue(profileRoute, { personId, name: 'visible profile heading', jobTitle: 'visible formal role' }, person ?? 'missing');
    return;
  }
  const projects = readGraph(site.page('/projects'));
  const people = projects.filter((entity) => entity?.['@type'] === 'Person');
  const collection = projects.find((entity) => entity?.['@type'] === 'CollectionPage');
  if (people.length !== 1 || !isDeepStrictEqual(people[0], person) || collection?.about?.['@id'] !== personId) {
    issue('/projects', person, { people, about: collection?.about });
  }
  const articles = new Set(appearances.flatMap(({ detail }) => (detail?.relatedArticles ?? [])
    .map((article) => typeof article === 'string' ? article : article.slug)));
  for (const slug of articles) {
    const route = '/blog/' + slug;
    const posts = readGraph(site.page(route)).filter((entity) => entity?.['@type'] === 'BlogPosting');
    const { author, publisher } = posts[0] ?? {};
    if (posts.length !== 1 || author?.['@type'] !== 'Person' || author['@id'] !== personId || author.name !== person.name ||
        author.url !== person.url || publisher?.['@id'] !== personId) {
      issue(route, { personId, author: person.name, publisher: personId }, { author, publisher });
    }
  }
}

function verifyExport({ dir, appearances, origin, report }) {
  const site = resolveExport(dir, origin);
  let sitemap;
  try {
    sitemap = parseSitemap(readFileSync(join(dir, 'sitemap.xml'), 'utf8'));
  } catch (error) {
    report('SEO_SITEMAP_XML', 'catalogue', '/sitemap.xml', 'well-formed sitemap XML', error.message,
      'Regenerate the sitemap and correct malformed XML.', 'sitemap.xml');
    return [];
  }
  const robots = readFileSync(join(dir, 'robots.txt'), 'utf8');
  const headersPath = join(dir, '_headers');
  const headers = existsSync(headersPath) ? readFileSync(headersPath, 'utf8') : '';
  const robotHeaders = headers.split(/^\s*$/m).flatMap((block) => {
    const [pattern, ...lines] = block.trim().split(/\r?\n/);
    if (!pattern.startsWith('/')) return [];
    const matcher = new RegExp('^' + pattern.split('*').map((part) => RegExp.escape(part)).join('.*') + '$');
    return lines.flatMap((line) => {
      const value = line.match(/^\s*x-robots-tag\s*:\s*(.+)/i)?.[1];
      return value ? [{ matcher, value }] : [];
    });
  });
  verifyAuthorReferences(site, origin, appearances, report);
  const byPath = new Map(appearances.map((entry) => [resolveRoute(entry), entry]));
  const byId = new Map(appearances.map((entry) => [entry.id, entry]));
  const projectLinks = new Set(site.page('/projects')?.links ?? []);
  const hub = site.page('/speaker');
  const hubLinks = new Set((hub?.links ?? []).flatMap((href) => {
    const { url, valid } = site.link(href, '/speaker');
    return valid && !url.search && !url.hash ? [url.pathname] : [];
  }));
  const emittedFiles = readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() || entry.isSymbolicLink())
    .map((entry) => '/' + relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'));
  const scope = (path) => /^\/speaker(?:[/.]|$)/i.test(path);
  const plannedSlides = new Set(appearances.flatMap((entry) => [...publicPaths(entry).values()].filter((path) => path.startsWith('/slides/'))));
  const seenMetadata = new Map();
  const inventory = [];
  const sitemapPath = (location) => {
    try {
      const url = new URL(location);
      return url.pathname.replace(/(?:\/index)?\.html$|\/$/g, '');
    } catch {
      return location;
    }
  };

  for (const filename of emittedFiles) {
    if (/^\/speaker\/.*\.html$/i.test(filename) &&
      !byPath.has(filename.slice(0, -'.html'.length))) {
      report('SEO_ROUTE', 'catalogue', filename, 'a catalogue-backed speaking page', 'extra exported HTML',
        'Remove the duplicate route or add its verified source record.', filename);
    }
    if ((/^\/slides\//i.test(filename) && !plannedSlides.has(filename)) ||
      /^\/(?:content\/speaker|deck-sources|_private)\//i.test(filename)) {
      report('SPEAKER_PUBLIC_ASSET', 'export', filename, 'only approved published media', filename,
        'Remove the unapproved file from the public export.', filename);
    }
  }
  if (!robots.split(/\r?\n/).some((line) => line.trim() === `Sitemap: ${origin}/sitemap.xml`)) {
    report('SEO_ROBOTS', 'speaker', '/robots.txt', `${origin}/sitemap.xml`, 'missing or wrong sitemap directive',
      'Advertise the canonical sitemap.', 'robots.txt');
  }

  for (const [route, talk] of [['/speaker', undefined], ...byPath]) {
    const page = site.page(route);
    const id = talk?.id ?? 'speaker';
    const issue = (rule, expected, observed, action, evidence = `${route.slice(1)}.html`, severity) =>
      report(rule, id, route, expected, observed, action, evidence, severity);
    if (!page) {
      issue('SEO_ROUTE', 'generated HTML', 'missing', 'Rebuild and check route generation.');
      continue;
    }
    const absolute = origin + route;
    const recording = talk?.recording?.status === 'available' ? talk.recording : undefined;
    const indexable = !talk || Boolean(talk.deck || recording || talk.detail?.background.length);
    const matches = sitemap.filter(({ locations }) => locations.some((location) => sitemapPath(location) === route));
    const listings = matches.flatMap(({ locations }) => locations);
    if (indexable ? !isDeepStrictEqual(listings, [absolute]) : listings.length > 0) {
      issue('SEO_SITEMAP', indexable ? [absolute] : [], listings, 'List each indexable canonical exactly once.', 'sitemap.xml');
    }
    if (!isDeepStrictEqual(page.canonical, [absolute])) {
      issue('SEO_CANONICAL', [absolute], page.canonical, 'Emit one self-canonical using the configured public origin.');
    }
    const directives = [...page.meta('robots'), ...page.meta('googlebot')];
    for (const { matcher, value } of robotHeaders) {
      if (!matcher.test(route) && !matcher.test(route + '.html')) continue;
      const scoped = value.match(/^([\w-]+)\s*:\s*(.+)$/);
      if (!scoped || scoped[1].toLowerCase() === 'googlebot') directives.push(scoped?.[2] ?? value);
    }
    const noindex = directives.some((value) => token(value, 'noindex') || token(value, 'none'));
    if (noindex === indexable || (noindex && directives.some((value) => token(value, 'index'))) || !crawlAllowed(robots, route)) {
      issue('SEO_ROBOTS', indexable ? 'crawlable and indexable' : 'crawlable with noindex', { directives, crawlAllowed: crawlAllowed(robots, route) },
        'Align exported robots directives and crawl rules with the publication policy.', 'robots.txt / _headers / generated HTML');
    }
    const dates = matches.flatMap(({ dates: values }) => values);
    if (dates.length) {
      const legacyHub = !talk && dates.length === 1 && !Number.isNaN(Date.parse(dates[0]));
      issue('SEO_LASTMOD', 'verified significant modification date, or omitted', dates, 'Use a significant content modification date or omit lastmod.',
        'sitemap.xml', legacyHub ? 'warning' : 'error');
    }
    const titles = page.withTag('title').map(page.text);
    const descriptions = page.meta('description');
    const h1 = page.withTag('h1').map(page.text);
    if (talk?.seo) {
      const expectedTitle = standaloneMetadataTitleIds.has(talk.id) ? talk.seo.title : `${talk.seo.title} | Eduardo Aparicio Cardenes`;
      if (titles[0] !== expectedTitle || descriptions[0] !== talk.seo.description) {
        issue('SEO_METADATA', [expectedTitle, talk.seo.description], [titles[0], descriptions[0]],
          'Publish the exact approved editorial title and description.');
      }
    }
    for (const [field, values] of [['title', titles], ['description', descriptions]]) {
      if (values.length !== 1 || !values[0]?.trim()) {
        issue('SEO_METADATA', `one nonempty ${field}`, values, 'Supply unique, descriptive metadata.');
        continue;
      }
      const key = field + ':' + values[0].trim().toLowerCase().replace(/\s+/g, ' ');
      if (indexable && seenMetadata.has(key)) {
        issue('SEO_METADATA_DUPLICATE', `distinct ${field} for each indexable page`, seenMetadata.get(key), 'Differentiate the metadata using verified appearance facts.');
      }
      if (indexable) seenMetadata.set(key, route);
    }

    const socialFields = ['og:url', 'og:title', 'og:description', 'og:image',
      'twitter:title', 'twitter:description', 'twitter:image', 'twitter:card'];
    const social = Object.fromEntries(socialFields.map((field) => [field, page.meta(field)]));
    const socialTitles = titles;
    for (const [key, expected] of [['og:url', [absolute]], ['og:title', socialTitles], ['og:description', descriptions],
      ['twitter:title', socialTitles], ['twitter:description', descriptions]]) {
      if (!isDeepStrictEqual(social[key], expected)) issue('SEO_SOCIAL', expected, social[key], `Align ${key} with page metadata.`);
    }
    for (const image of [...social['og:image'], ...social['twitter:image']]) {
      if (!site.link(image, route).valid) issue('SEO_SOCIAL', 'a local exported social image', image, 'Point social metadata to the public image.');
    }
    for (const href of new Set(page.links)) {
      const link = site.link(href, route);
      if (!link.external && !link.valid) issue('SEO_LINK', 'an exported destination and valid fragment', href, 'Correct the link or restore its target.');
    }
    for (const { attribs } of page.elements) {
      for (const name of ['aria-labelledby', 'aria-describedby']) {
        for (const target of (attribs[name] ?? '').split(/\s+/).filter(Boolean)) {
          if (page.idCounts.get(target) !== 1) issue('SEO_ARIA', `one element with id "${target}"`, page.idCounts.get(target) ?? 0,
            `Correct the ${name} reference.`);
        }
      }
    }

    const entities = page.withTag('script').filter(({ attribs }) => attribs.type === 'application/ld+json').flatMap((script) => {
      try {
        const value = JSON.parse(DomUtils.textContent(script));
        if (!value || typeof value !== 'object' || Array.isArray(value) || typeof value['@type'] !== 'string') throw Error('Expected a typed entity');
        return [value];
      } catch (error) {
        issue('SEO_SCHEMA', 'valid JSON-LD entity', error.message, 'Correct the generated JSON-LD.');
        return [];
      }
    });
    const requireEntity = (type, expected) => {
      const values = entities.filter((entity) => entity['@type'] === type);
      if (!isDeepStrictEqual(values, expected ? [expected] : [])) {
        issue('SPEAKER_SCHEMA', expected ?? 'no unsupported entity', values.slice(0, 1),
          `Align ${type} with visible content and verified catalogue facts.`);
      }
    };
    const schema = (type, fields) => ({ '@context': 'https://schema.org', '@type': type, ...fields });
    const workType = talk?.format === 'podcast' ? 'PodcastEpisode' : 'CreativeWork';
    const expectedTypes = talk ? ['BreadcrumbList', ...(indexable ? [workType] : [])] : ['CollectionPage'];
    for (const entity of entities) {
      if (!expectedTypes.includes(entity['@type'])) issue('SPEAKER_SCHEMA', expectedTypes, entity['@type'], 'Verify the facts before extending the structured-data contract.');
    }
    if (!talk) {
      const entries = appearances.filter(({ format }) => format !== 'demonstration')
        .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
      requireEntity('CollectionPage', schema('CollectionPage', {
        name: 'Speaking', url: absolute, description: descriptions[0],
        about: { '@id': origin + authorPath },
        mainEntity: { '@type': 'ItemList', itemListElement: entries.map((entry, index) => ({
          '@type': 'ListItem', position: index + 1, name: entry.title, url: origin + resolveRoute(entry),
        })) },
      }));
    } else {
      const legacy = id === 'sharon-hack-the-visual-2015' && route === '/speaker/sharon-hack-the-visual-2015' && talk.format === 'demonstration';
      if (indexable && !hubLinks.has(route) && !(legacy && projectLinks.has(route))) {
        issue('SPEAKER_DISCOVERY', 'a crawlable link from the relevant hub', 'no hub link', 'Link from the relevant hub or review indexability.',
          legacy ? 'projects.html' : 'speaker.html', legacy ? 'warning' : 'error');
      }
      const labelledSection = (id) => page.withTag('section').find(({ attribs }) => attribs['aria-labelledby'] === id);
      const sections = talk.detail?.sectionGroup;
      const sectionGroup = labelledSection(sections?.title ? 'talk-sections' : 'talk-background');
      const headings = sectionGroup ? page.withTag('h3').filter(({ parent }) => parent?.parent === sectionGroup) : [];
      if (sections && !isDeepStrictEqual(headings.map(page.text), sections.sections.map(({ title }) => plainText(title)))) {
        issue('SPEAKER_CONTENT', sections.sections.map(({ title }) => title), headings.map(page.text), 'Render the detail headings in source order.');
      }
      if (talk.detail?.playbook) {
        const { title, steps } = talk.detail.playbook;
        const section = labelledSection('talk-playbook');
        const heading = section?.children.find(({ name }) => name === 'h2');
        const ordered = section?.children.find(({ name }) => name === 'ol');
        const observed = { title: heading && page.text(heading), steps: ordered?.children.filter(({ name }) => name === 'li').map(page.text) };
        const expected = { title: plainText(title), steps: steps.map(plainText) };
        if (!isDeepStrictEqual(observed, expected)) {
          issue('SPEAKER_CONTENT', expected, observed, 'Render the playbook as an ordered list in source order.');
        }
      }
      const articles = talk.detail?.relatedArticles ?? [];
      const articlePath = (article) => '/blog/' + (typeof article === 'string' ? article : article.slug);
      const groupedResources = [{ title: 'Resources', resources: talk.detail?.resources, section: labelledSection('talk-resources') },
        { title: 'Related reading', section: labelledSection('talk-reading'), resources: articles.filter((article) => typeof article !== 'string')
          .map((article) => ({ href: articlePath(article), title: article.title })) },
        ...(talk.detail?.sectionGroup?.sections.map(({ title, resources }) => {
          const matches = headings.filter((heading) => page.text(heading) === plainText(title));
          return { title, resources, section: matches.length === 1 ? matches[0].parent : undefined };
        }) ?? [])];
      const staticAnchors = new Set(page.withTag('a'));
      for (const { title, resources, section } of groupedResources) {
        if (!resources?.length) continue;
        const links = section ? DomUtils.findAll((node) => staticAnchors.has(node), section.children) : [];
        const destinations = new Set();
        for (const resource of resources) {
          const target = byId.get(resource.appearanceId);
          const href = resource.href ?? (target && resolveRoute(target));
          const labels = links.filter(({ attribs }) => attribs.href === href).map(page.text);
          if (!href || destinations.has(href) || !isDeepStrictEqual(labels, [plainText(resource.title)])) {
            issue('SPEAKER_LINK', { section: title, href, label: resource.title },
              { sectionFound: Boolean(section), labels, duplicateDeclaration: destinations.has(href) },
              'Render the approved label and canonical destination once in its assigned section.');
          }
          destinations.add(href);
        }
      }
      const requiredLinks = [
        ...(talk.sourceUrl ? [talk.sourceUrl] : []), ...(recording ? [recording.watchUrl] : []),
        ...articles.map(articlePath),
        ...appearances.filter((entry) => talk.workKey && entry.id !== id && entry.workKey === talk.workKey).map(resolveRoute),
      ];
      for (const href of requiredLinks) {
        if (!page.links.includes(href)) issue('SPEAKER_LINK', href, 'missing anchor', 'Render the verified link in the initial HTML.');
      }
      const introduction = [talk.detail?.introduction ?? talk.premise ?? []].flat();
      const requiredCopy = [
        ...introduction, ...(talk.detail?.background ?? []),
        ...(sections?.sections.flatMap(({ body }) => body) ?? []),
        ...(talk.detail?.takeaways ?? []), talk.detail?.conclusion,
      ].filter(Boolean);
      const paragraphs = new Set([...page.withTag('p'), ...page.withTag('li')].map(page.text));
      for (const copy of requiredCopy) {
        if (!paragraphs.has(plainText(copy))) {
          issue('SPEAKER_CONTENT', copy, 'missing static copy', 'Render the approved text in the initial HTML.');
        }
      }
      if (!isDeepStrictEqual(h1, [plainText(talk.title)])) {
        issue('SPEAKER_TITLE', talk.title, h1, 'Preserve the original presentation title as the single H1.');
      }
      const crumbLabel = talk.shortTitle ?? talk.title;
      const expectedCrumbs = [['Home', '/', null], ['Speaking', '/speaker', null], [crumbLabel, null, 'page']];
      const breadcrumbNavs = page.withTag('nav').filter(({ attribs }) => attribs['aria-label'] === 'Breadcrumb');
      const renderedCrumbs = breadcrumbNavs.flatMap((nav) => DomUtils.findAll((node) => node.name === 'li', nav.children))
        .map((node) => [page.text(node), DomUtils.findOne((child) => child.name === 'a', node.children)?.attribs.href ?? null,
          DomUtils.findOne((child) => Boolean(child.attribs['aria-current']), node.children)?.attribs['aria-current'] ?? null]);
      if (breadcrumbNavs.length !== 1 || !isDeepStrictEqual(renderedCrumbs, expectedCrumbs)) {
        issue('SEO_BREADCRUMB', expectedCrumbs, renderedCrumbs, 'Align the visible breadcrumb labels, links and current page with the exported hierarchy.');
      }
      requireEntity('BreadcrumbList', schema('BreadcrumbList', {
        itemListElement: expectedCrumbs.map(([name, href], index) => ({
          '@type': 'ListItem', position: index + 1, name, item: href ? origin + href : absolute,
        })),
      }));
      const recordingPanel = page.withTag('section').find(({ attribs }) => attribs.id === 'recording');
      if (recordingPanel && DomUtils.findOne((node) => node.name === 'iframe' || node.name === 'video', recordingPanel.children)) {
        issue('SPEAKER_RECORDING', 'the publisher anchor and an idle facade', 'an embedded player in the initial response',
          'Render the player after explicit activation.');
      }
      requireEntity(workType, indexable && schema(workType, {
        '@id': absolute + '#work', name: talk.title, ...(introduction.length && { description: introduction.join(' ') }), url: absolute,
        ...(talk.seo && { about: { '@type': 'Thing', name: talk.seo.subject } }),
        ...(talk.format === 'podcast' ? { contributor: { '@id': origin + authorPath } } :
          talk.format === 'demonstration' ? {} : { creator: { '@id': origin + authorPath } }),
        citation: [...new Set([talk.sourceUrl, recording?.watchUrl, ...articles.map((article) => origin + articlePath(article))].filter(Boolean))],
      }));
      for (const path of new Set([...publicPaths(talk).values()].filter((path) => path !== route))) {
        if (!site.file(path)) issue('SPEAKER_PUBLIC_ASSET', path, 'missing', 'Restore the approved export file.');
      }
      if (talk.deck) {
        const { slides, pdf } = talk.deck;
        const notes = page.withTag('details').find(({ attribs }) => attribs.id === 'slide-notes');
        const slideNotes = notes ? DomUtils.findAll(({ attribs }) => attribs.id?.startsWith('slide-'), notes.children) : [];
        const sequence = slides.map(({ id: slideId }) => 'slide-' + slideId);
        if (!isDeepStrictEqual(slideNotes.map(({ attribs }) => attribs.id), sequence)) {
          issue('SPEAKER_SLIDE', sequence, slideNotes.map(({ attribs }) => attribs.id), 'Restore source order in the static slide alternatives.');
        }
        for (const [index, slide] of slides.entries()) {
          const found = slideNotes[index] && DomUtils.findOne((node) => node.name === 'a' && node.attribs.href === slide.preview.src, slideNotes[index].children);
          if (!found || !matches[0]?.images.includes(origin + slide.preview.src)) {
            issue('SPEAKER_SLIDE', slide.preview.src, 'missing or mismatched slide preview reference', 'Restore the correct preview in the slide alternative and sitemap.');
          }
        }
        const opening = slides[0];
        const actualOpening = page.withTag('figure').find(({ attribs }) => attribs['data-slide-id'] === opening.id);
        if (!actualOpening || !DomUtils.findOne((node) => node.name === 'img' && node.attribs.src === opening.preview.src, actualOpening.children)) {
          issue('SPEAKER_SLIDE', opening.preview.src, 'missing opening preview', 'Restore the opening slide and preview association.');
        }
        for (const asset of [opening.download, pdf].filter(Boolean)) {
          if (!page.links.includes(asset.src)) issue('SPEAKER_SLIDE', asset.src, 'missing download link', 'Restore the approved download control.');
        }
      }
    }
    inventory.push({ id, route, h1, title: titles[0], description: descriptions[0], social, canonical: page.canonical, directives,
      sitemap: matches, schema: entities, internalLinks: [...new Set(page.links.filter((href) => site.link(href, route).url))],
      hubLinked: hubLinks.has(route), ...(talk && { familyKey: talk.familyKey, workKey: talk.workKey,
        publicPaths: Object.fromEntries(publicPaths(talk)), recording: recording?.watchUrl }) });
  }

  for (const { locations } of sitemap) {
    for (const location of locations) {
      const path = sitemapPath(location);
      if (scope(path) && path !== '/speaker' && !byPath.has(path)) {
        report('SEO_SITEMAP', 'catalogue', path, 'a canonical published route', location, 'Remove stale or duplicate route references.', 'sitemap.xml');
      }
    }
  }
  return inventory;
}

function compareRef(ref, file) {
  if (!ref || ref.startsWith('-')) throw Error('Supply a valid Git comparison ref.');
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const commit = git('rev-parse', '--verify', `${ref}^{commit}`);
  if (!git('ls-tree', commit, '--', file)) return undefined;
  return git('show', `${commit}:${file}`);
}

function main() {
  const { values } = parseArgs({ options: {
    dist: { type: 'string' }, catalogue: { type: 'string' }, 'base-ref': { type: 'string' },
    'previous-redirects': { type: 'string' }, plan: { type: 'string' }, json: { type: 'boolean' }, inventory: { type: 'boolean' },
  } });
  const dir = resolve(values.dist ?? join(root, 'dist'));
  const appearances = JSON.parse(readFileSync(values.catalogue ?? join(root, cataloguePath), 'utf8'));
  const origin = new URL(process.env.NEXT_PUBLIC_BASE_URL ?? 'https://eduardoac.dev').origin;
  const findings = [];
  const report = (rule, id, route, expected, observed, action, evidence, severity = 'error') =>
    findings.push({ rule, severity, id, route, expected, observed, action, evidence });
  const redirects = parseRedirects(readFileSync(join(dir, '_redirects'), 'utf8'));
  const { file } = resolveExport(dir, origin);
  const ref = values['base-ref'] ?? process.env.SPEAKER_BASE_REF;
  const previousSource = ref ? compareRef(ref, cataloguePath) : undefined;
  const previous = previousSource ? JSON.parse(previousSource) : [];
  const previousRules = values['previous-redirects'] ? readFileSync(values['previous-redirects'], 'utf8') :
    ref ? [compareRef(ref, 'public/_redirects'),
      ...generateSpeakerRedirects(previous, JSON.parse(compareRef(ref, migrationPath) ?? '[]'))].filter(Boolean).join('\n') : undefined;
  let inventory;
  if (values.plan) {
    const plan = JSON.parse(readFileSync(values.plan, 'utf8'));
    planCompatibility({ changes: plan.changes, proposed: plan.redirects, appearances, redirects, file, report });
  } else {
    inventory = verifyExport({ dir, appearances, origin, report });
    const retirements = JSON.parse(readFileSync(join(root, migrationPath), 'utf8'))
      .filter((entry) => Object.hasOwn(entry, 'retiredDetailSlug'));
    verifyCompatibility({ redirects, appearances, file, previous,
      previousRedirects: previousRules ? parseRedirects(previousRules) : [], report, retirements });
  }
  const errors = findings.filter(({ severity }) => severity === 'error').length;
  const warnings = findings.length - errors;
  const summary = { mode: values.plan ? 'plan' : 'export', appearances: appearances.length, redirects: redirects.length, errors, warnings };
  if (values.json || values.inventory) {
    console.log(JSON.stringify({ summary, findings, ...(values.inventory && { inventory }) }, null, 2));
  } else {
    const compact = (value) => {
      const text = JSON.stringify(value) ?? 'missing';
      return text.length > 240 ? text.slice(0, 237) + '...' : text;
    };
    for (const { severity, rule, id, route, expected, observed, action, evidence } of findings) {
      console[severity === 'error' ? 'error' : 'warn'](`${severity.toUpperCase()} ${rule} [${id}] ${route} · expected ${compact(expected)}, observed ${compact(observed)} · ${action} (${evidence})`);
    }
    console.log(`Speaking ${summary.mode}: ${summary.appearances} appearances, ${summary.redirects} existing redirect rules, ${errors} errors, ${warnings} warnings.`);
  }
  if (errors) process.exitCode = 1;
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(`ERROR SEO_INPUT · ${error.message}`);
    process.exitCode = 1;
  }
}
