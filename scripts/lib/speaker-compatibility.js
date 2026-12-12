const { exportPathname } = require('./exported-html');
const { getVariantWidths, toPublicVariantPath } = require('./image-pipeline');
const { siteImageVariantOptions, speakerCoverImages, speakerCoverWidths } = require('./site-image-config');
const { isDetailSlug, isKey, smallPreviewPath, withDeckSlug } = require('./speaker-slide-images');

const route = ({ slug }) => `/speaker/${slug}`;
const migrationIdentity = ({ familyKey, workKey, deck }) => ({
  familyKey, workKey, ...(deck && { 'deck.id': deck.id, 'deck.revision': deck.revision }),
});
const permanent = (status) => status === 301 || status === 308;
const canonicalPath = (url) => exportPathname(url);
const isGeneratedSpeakerCover = (path) => path.startsWith('/generated/site-images/slides/');
const isSpeakerPath = (path) => /^\/(?:speaker(?:\/|$)|slides\/|speaker-media\/|images\/speaker\/)/.test(path ?? '') ||
  isGeneratedSpeakerCover(path ?? '');

function parseRedirects(text) {
  return text.split(/\r?\n/).flatMap((line, index) => {
    const clean = line.trim();
    if (!clean || clean.startsWith('#')) return [];
    const [from, to, status, ...extra] = clean.split(/\s+/);
    return [{ from, to, status: status ? Number(status) : 302, line: index + 1, extra: extra.length > 0 }];
  });
}

// Compare public identities. Responsive previews are public URLs too.
function publicPaths(appearance) {
  if (!appearance) return new Map();
  const paths = new Map([['detail', route(appearance)]]);
  const { deck, cover, recording } = appearance;
  if (cover) paths.set('cover', cover.src);
  if (recording?.thumbnail) paths.set('poster', recording.thumbnail.src);
  if (deck?.pdf) paths.set('pdf', deck.pdf.src);
  for (const slide of deck?.slides ?? []) {
    paths.set(`preview/${slide.id}`, slide.preview.src);
    if (slide.preview.width > 768) paths.set(`responsive/${slide.id}`, smallPreviewPath(slide.preview.src));
    if (slide.download) paths.set(`download/${slide.id}`, slide.download.src);
  }
  for (const [role, image] of Object.entries(speakerCoverImages(appearance))) {
    if (!image?.src.startsWith('/slides/')) continue;
    for (const width of getVariantWidths(speakerCoverWidths, image.width)) {
      const { publicPath } = toPublicVariantPath({ ...siteImageVariantOptions, sourcePath: image.src, width });
      paths.set(`cover-variant/${role}/${width}`, publicPath);
    }
  }
  return paths;
}

function movedPublicPaths(previous, current) {
  const next = publicPaths(current);
  const changes = new Map();
  for (const [key, from] of publicPaths(previous)) {
    const to = next.get(key);
    if (from === to) continue;
    changes.set(from, to);
    if (key === 'detail' && to) changes.set(from + '/', to);
  }
  return changes;
}

function pathPattern(path) {
  const pieces = path.split(/(\*|:[a-zA-Z_]\w*)/);
  return new RegExp('^' + pieces.map((part, index) => index % 2 ?
    (part === '*' ? '.*' : '[^/]+') : RegExp.escape(part)).join('') + '$');
}

function verifyCompatibility({
  redirects, file, previous = [], appearances, report, previousRedirects = [], retirements = [],
}) {
  const sources = new Map();
  const predecessors = new Map();
  const changedPaths = new Map();
  const currentById = new Map(appearances.map((entry) => [entry.id, entry]));
  const currentPaths = new Set(appearances.flatMap((entry) => [...publicPaths(entry).values()]));
  const referenced = (entry) => isSpeakerPath(entry.from) || isSpeakerPath(entry.to);
  const issue = (rule, entry, expected, observed, action, id = 'hosting') =>
    report(rule, id, entry.from ?? '_redirects', expected, observed, action, entry.line ? `_redirects:${entry.line}` : '_redirects');
  const retired = new Map();
  for (const { id, retiredDetailSlug } of retirements) {
    const from = route({ slug: retiredDetailSlug });
    const priorOwner = previous.find((entry) => route(entry) === from);
    if (!isDetailSlug(retiredDetailSlug) || !currentById.has(id) || retired.has(from) ||
      (priorOwner && priorOwner.id !== id)) {
      issue('SEO_RETIREMENT', { from }, 'one approved retired detail path owned by its appearance',
        id, 'Correct the scoped retirement record.', id);
      continue;
    }
    retired.set(from, id);
    for (const path of [from, from + '/', from + '.html', from + '/index.html']) {
      const rule = redirects.find(({ from: source }) => source?.startsWith('/') &&
        pathPattern(canonicalPath(source) ?? source).test(path));
      if (file(path) || currentPaths.has(path) || rule) {
        issue('SEO_RETIREMENT', { from: path }, 'no exported page or redirect',
          rule?.from ?? 'exported route', 'Remove the legacy detail alias or route.', id);
      }
    }
  }

  for (const entry of redirects) {
    const from = canonicalPath(entry.from);
    // Normalize percent-encoded aliases for collisions, retaining deliberate trailing slash aliases.
    if (!from) continue;
    if (sources.has(from) && (referenced(entry) || referenced(sources.get(from)))) {
      issue('SEO_REDIRECT_GRAPH', entry, 'a unique redirect source', entry.from, 'Remove the shadowed rule.');
    }
    if (!sources.has(from)) sources.set(from, entry);
  }

  for (const entry of redirects) {
    if (!entry.from?.startsWith('/') || !/(?:\*|:[a-zA-Z_]\w*)/.test(entry.from) || referenced(entry)) continue;
    const matcher = pathPattern(entry.from);
    const target = [...currentPaths].find((path) => matcher.test(path));
    if (target) issue('SEO_REDIRECT_GRAPH', entry, 'a rule that leaves active speaker URLs available',
      target, 'Exclude live speaking paths from the wildcard rule.');
  }

  for (const entry of redirects.filter(referenced)) {
    const { from, to, status, extra } = entry;
    const source = canonicalPath(from);
    const destination = canonicalPath(to);
    if (!source || !destination || /[*:]/.test(source + destination) || extra || !permanent(status)) {
      issue('SEO_REDIRECT_MAPPING', entry, 'an exact local 301 or 308 rule', `${from} ${to} ${status}`, 'Use a direct permanent mapping.');
      continue;
    }
    if (sources.has(destination) || sources.has(destination + '/') || source === destination) {
      issue('SEO_REDIRECT_GRAPH', entry, 'a terminal destination', to, 'Point directly to the canonical route or asset.');
    }
    if (currentPaths.has(source.replace(/\/$/, '')) || file(from)) {
      issue('SEO_REDIRECT_GRAPH', entry, 'an unused source path', from, 'Remove the competing exported source or redirect.');
    }
    if (!file(to)) issue('SEO_REDIRECT_TARGET', entry, 'an exported route or asset', to, 'Restore the destination file or correct the mapping.');
  }

  const required = (from, to, id) => {
    const entry = sources.get(canonicalPath(from));
    if (!to || canonicalPath(entry?.to) !== canonicalPath(to) || !permanent(entry?.status)) {
      issue('SEO_REDIRECT_MAPPING', { ...entry, from }, to ? `permanent redirect to ${to}` : 'a retained public identity/destination',
        entry ? `${entry.to} ${entry.status}` : 'missing', 'Keep the public path or add the exact direct compatibility mapping.', id);
    }
  };

  for (const old of previous) {
    const current = currentById.get(old.id);
    if (current && (old.slug !== current.slug || (old.deck && old.deck.talkSlug !== current.deck?.talkSlug))) {
      const after = migrationIdentity(current);
      for (const [field, value] of Object.entries(migrationIdentity(old))) {
        if (value !== after[field]) {
          issue('SPEAKER_IDENTITY', { from: route(old) }, { [field]: value ?? null }, { [field]: after[field] ?? null },
            'Preserve the published analytics and deck identity during a URL migration.', old.id);
        }
      }
    }
    for (const [oldPath, nextPath] of movedPublicPaths(old, current)) {
      const detailPath = oldPath.replace(/\/$/, '');
      const approvedRetirement = detailPath === route(old) && current && retired.get(detailPath) === old.id;
      if (!approvedRetirement) required(oldPath, nextPath, old.id);
      if (!nextPath) continue;
      if (predecessors.has(nextPath) && predecessors.get(nextPath) !== old.id) {
        issue('SEO_REDIRECT_GRAPH', { from: oldPath }, 'a destination owned by one presentation',
          nextPath, 'Use a unique path for each presentation.', old.id);
      }
      predecessors.set(nextPath, old.id);
      changedPaths.set(canonicalPath(oldPath), nextPath);
    }
  }

  for (const { from, to } of previousRedirects.filter(referenced)) {
    required(from, changedPaths.get(canonicalPath(to)) ?? to, 'historical alias');
  }
}

function planCompatibility({ changes, proposed, appearances, redirects, file, report }) {
  if (!Array.isArray(changes) || changes.length === 0 || !Array.isArray(proposed)) {
    throw new Error('A plan requires nonempty changes and a redirects array.');
  }
  const requested = new Map();
  const byId = new Map(appearances.map((appearance) => [appearance.id, appearance]));
  const oldPaths = new Set(appearances.flatMap((entry) => [...publicPaths(entry).values()]));
  const newPaths = new Set();
  for (const { id, slug, deckSlug } of changes) {
    const current = byId.get(id);
    if (!current || requested.has(id) || !isDetailSlug(slug) || slug === 'index' ||
      (deckSlug !== undefined && (!current.deck || !isKey(deckSlug)))) {
      report('SEO_REDIRECT_MAPPING', id, slug, 'one valid public slug and optional deck slug for an existing ID',
        { slug, deckSlug }, 'Correct the migration plan.', 'changes');
      continue;
    }
    const candidate = { ...(deckSlug ? withDeckSlug(current, deckSlug) : current), slug };
    const destinations = new Set(movedPublicPaths(current, candidate).values());
    const collision = [...destinations].find((path) => oldPaths.has(path) || newPaths.has(path) || file(path));
    if (current.slug === slug || collision) {
      report('SEO_REDIRECT_GRAPH', id, collision ?? route(candidate), 'unused new destinations',
        collision ?? slug, 'Choose unique destinations or retain the original route.', 'changes');
      continue;
    }
    requested.set(id, candidate);
    for (const activePath of destinations) newPaths.add(activePath);
  }

  const next = appearances.map((entry) => requested.get(entry.id) ?? entry);
  const moved = new Map([...requested].flatMap(([id, candidate]) => [...movedPublicPaths(byId.get(id), candidate)]));
  const historical = new Map(redirects.map(({ from, to }) => [from, to]));
  for (const { from } of proposed) {
    const allowed = moved.has(from) || moved.has(historical.get(from));
    if (!allowed) report('SEO_REDIRECT_MAPPING', 'plan', from, 'a moved public path or its existing alias', from,
      'Only declare rules for the planned changes.', 'redirects');
  }
  const added = new Set(proposed.map(({ from }) => from));
  verifyCompatibility({
    redirects: [...redirects.filter(({ from }) => !added.has(from)), ...proposed],
    previousRedirects: redirects,
    previous: appearances,
    appearances: next,
    file: (path) => moved.has(path) ? undefined : newPaths.has(path) ? true : file(path),
    report,
  });
}

module.exports = { isGeneratedSpeakerCover, movedPublicPaths, parseRedirects, planCompatibility, publicPaths, verifyCompatibility };
