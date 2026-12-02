const { exportPathname } = require('./exported-html');
const { isKey, smallPreviewPath } = require('./speaker-slide-images');

const route = ({ slug }) => `/speaker/${slug}`;
const permanent = (status) => status === 301 || status === 308;
const canonicalPath = (url) => exportPathname(url);
const isSpeakerPath = (path) => /^\/(?:speaker(?:\/|$)|slides\/|speaker-media\/|images\/speaker\/)/.test(path ?? '');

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
  return paths;
}

function pathPattern(path) {
  const pieces = path.split(/(\*|:[a-zA-Z_]\w*)/);
  return new RegExp('^' + pieces.map((part, index) => index % 2 ?
    (part === '*' ? '.*' : '[^/]+') : RegExp.escape(part)).join('') + '$');
}

function verifyCompatibility({ redirects, file, previous = [], appearances, report, previousRedirects = [] }) {
  const sources = new Map();
  const predecessors = new Map();
  const changedPaths = new Map();
  const currentById = new Map(appearances.map((entry) => [entry.id, entry]));
  const currentPaths = new Set(appearances.flatMap((entry) => [...publicPaths(entry).values()]));
  const referenced = (entry) => isSpeakerPath(entry.from) || isSpeakerPath(entry.to);
  const issue = (rule, entry, expected, observed, action, id = 'hosting') =>
    report(rule, id, entry.from ?? '_redirects', expected, observed, action, entry.line ? `_redirects:${entry.line}` : '_redirects');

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
    const replacements = publicPaths(current);
    for (const [key, oldPath] of publicPaths(old)) {
      const nextPath = replacements.get(key);
      if (oldPath === nextPath) continue;
      required(oldPath, nextPath, old.id);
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
  const ids = new Set(appearances.map(({ id }) => id));
  const activePaths = new Set(appearances.map(route));
  for (const { id, slug } of changes) {
    if (!ids.has(id) || requested.has(id) || !isKey(slug) || slug === 'index') {
      report('SEO_REDIRECT_MAPPING', id, slug, 'one valid public slug for an existing ID', slug, 'Correct the migration plan.', 'changes');
      continue;
    }
    const destination = `/speaker/${slug}`;
    const current = appearances.find((appearance) => appearance.id === id);
    if (route(current) === destination || activePaths.has(destination) || file(destination)) {
      report('SEO_REDIRECT_GRAPH', id, destination, 'an unused new route', destination, 'Choose a unique destination or retain the original route.', 'changes');
      continue;
    }
    requested.set(id, slug);
    activePaths.add(destination);
  }

  const next = appearances.map((entry) => requested.has(entry.id) ? { ...entry, slug: requested.get(entry.id) } : entry);
  const oldRoutes = new Set(appearances.filter(({ id }) => requested.has(id)).flatMap((entry) => [route(entry), route(entry) + '/']));
  for (const { from } of proposed) {
    const allowed = oldRoutes.has(from) || redirects.some((entry) => entry.from === from && oldRoutes.has(entry.to));
    if (!allowed) report('SEO_REDIRECT_MAPPING', 'plan', from, 'a moved route or its existing alias', from,
      'Only declare rules for the planned route changes. Existing assets stay in place.', 'redirects');
  }
  const added = new Set(proposed.map(({ from }) => from));
  verifyCompatibility({
    redirects: [...redirects.filter(({ from }) => !added.has(from)), ...proposed],
    previousRedirects: redirects,
    previous: appearances,
    appearances: next,
    file: (path) => oldRoutes.has(path) ? undefined : activePaths.has(path) ? true : file(path),
    report,
  });
}

module.exports = { parseRedirects, planCompatibility, publicPaths, verifyCompatibility };
