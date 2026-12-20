// Views over the store: the tree of one prompt, rollups across prompts, calibration and shared-share reports.
// They read facts, splits and aggregates; per-request shares come only from the drill-down.
import { measures } from './apportion.mjs';
import { baseClasses as classes, classNames } from '../contract/measures.mjs';

// Totals by role: base token measures only (contract facts x-measures), so subsets never count twice.
const zero = () => ({ ...Object.fromEntries(classNames.map((name) => [name, 0])), total: 0 });
const addTo = (totals, measure, value) => {
  const name = classes[measure];
  if (!name || value === null) return;
  totals[name] += value;
  totals.total += value;
};
const quantile = (values, q) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * (sorted.length - 1) + 0.5))];
};
const tagsOf = (row) => { try { return JSON.parse(row?.tags ?? '{}'); } catch { return {}; } };

// A prompt by node id, native id or a unique prefix of either.
export function findPrompt(db, ref) {
  const rows = db.prepare(`SELECT id FROM nodes WHERE kind = 'prompt' AND (id = ? OR id LIKE ? || '%' OR substr(id, instr(substr(id, 13), ':') + 13) LIKE ? || '%')
    LIMIT 2`).all(ref, ref, ref);
  if (rows.length !== 1) throw Object.assign(Error(rows.length ? `Prompt ${ref} is ambiguous` : `No prompt ${ref}`), { code: 'usage' });
  return rows[0].id;
}

export function promptMetrics(db, prompt) {
  const splits = db.prepare(`SELECT count(*) AS requests, sum(rebuild) AS rebuild, sum(shared) AS shared,
      sum(CASE WHEN shrink = 'compaction' THEN 1 ELSE 0 END) AS compactions, sum(read_end) AS reads, sum(input_end) AS inputs
    FROM request_splits WHERE prompt_id = ?`).get(prompt);
  const rebuilds = db.prepare(`SELECT rebuild_reason AS reason, count(*) AS count, sum(rebuild) AS tokens FROM request_splits
    WHERE prompt_id = ? AND rebuild > 0 GROUP BY rebuild_reason`).all(prompt);
  // Base measures only: subsets (TTL parts of cache writes) and derived measures would count twice.
  const origin = db.prepare("SELECT node_id, measure, value FROM prompt_node_aggregates WHERE prompt_id = ? AND view = 'origin'").all(prompt)
    .filter((r) => classes[r.measure]);
  const total = origin.reduce((sum, r) => sum + (r.value ?? 0), 0);
  const shared = origin.filter((r) => r.node_id.endsWith('/@shared')).reduce((sum, r) => sum + (r.value ?? 0), 0);
  return { requests: splits.requests, cacheHitRatio: splits.inputs ? Math.round(10_000 * splits.reads / splits.inputs) / 10_000 : null,
    cacheRebuild: Object.fromEntries(rebuilds.map((r) => [r.reason, { count: r.count, tokens: r.tokens }])),
    compactions: splits.compactions ?? 0, sharedTokens: shared, sharedShare: total ? Math.round(10_000 * shared / total) / 10_000 : null };
}

// The prompt's tree: scope totals (native, inclusive) and origin totals (content each node originated, carry
// included) per node, with @buckets for content no execution node originated.
export function tree(db, ref, { depth = 4, requests = false } = {}) {
  const prompt = findPrompt(db, ref);
  const rows = db.prepare("SELECT node_id, view, measure, value FROM prompt_node_aggregates WHERE prompt_id = ? AND view IN ('scope', 'origin')").all(prompt);
  const nodeRow = db.prepare('SELECT id, parent_id, kind, tags FROM nodes WHERE id = ?');
  const children = db.prepare('SELECT id, kind, tags FROM nodes WHERE parent_id = ? ORDER BY started_at, id');
  const totals = new Map();
  for (const r of rows) {
    if (!totals.has(r.node_id)) totals.set(r.node_id, { scope: zero(), origin: zero() });
    addTo(totals.get(r.node_id)[r.view], r.measure, r.value);
  }
  const label = (row) => { const t = tagsOf(row); return t.tool ?? t.skill ?? t.agentType ?? null; };
  const build = (id, level) => {
    const row = nodeRow.get(id);
    const own = totals.get(id) ?? { scope: zero(), origin: zero() };
    const out = { id, kind: row?.kind ?? 'bucket', label: row ? label(row) : id.slice(id.lastIndexOf('/@') + 1), tags: tagsOf(row),
      scope: own.scope, origin: own.origin, children: [] };
    if (level >= depth || !row) return out;
    for (const child of children.all(id)) {
      if (child.kind === 'request' && !requests) continue;
      if (child.kind === 'tool' && !totals.has(child.id)) continue;
      out.children.push(build(child.id, level + 1));
    }
    return out;
  };
  const root = build(prompt, 0);
  for (const [id, own] of totals) if (id.includes('/@')) root.children.push({ id, kind: 'bucket', label: id.slice(id.lastIndexOf('/@') + 1), tags: {}, scope: own.scope, origin: own.origin, children: [] });
  return { prompt, metrics: promptMetrics(db, prompt), tree: root };
}

export function formatTree(result, { limit = 40 } = {}) {
  const lines = [`Prompt ${result.prompt} · ${result.metrics.requests} requests · cache hit ${result.metrics.cacheHitRatio ?? 'n/a'}`
    + ` · shared ${result.metrics.sharedShare ?? 'n/a'} · compactions ${result.metrics.compactions}`
    + ` · rebuilds ${JSON.stringify(result.metrics.cacheRebuild)}`];
  const walk = (node, indent) => {
    if (lines.length >= limit) return;
    const t = node.kind === 'bucket' || !node.scope.total ? node.origin : node.scope;
    lines.push(`${'  '.repeat(indent)}${node.kind} ${node.label ?? node.id.split('/').at(-1)} · ${node.kind !== 'bucket' && node.scope.total ? 'scope' : 'origin'} `
      + `${t.total.toLocaleString('en-GB')} (read ${t.cache_read} · write ${t.cache_write} · uncached ${t.uncached} · output ${t.output})`);
    for (const child of [...node.children].sort((a, b) => Math.max(b.scope.total, b.origin.total) - Math.max(a.scope.total, a.origin.total))) walk(child, indent + 1);
  };
  walk(result.tree, 0);
  return lines.join('\n');
}

// Origin totals across prompts, grouped by a tag of the originating node (tool, skill, agentType) or by kind,
// prompt or workflow. tag filters origins whose node carries tags[tag] = true; @instructions:<tag> buckets count.
export const nativeBy = ['agent'];
export function rollup(db, { by = null, since = null, tag = null, prompt = null, view = 'origin' } = {}) {
  by ??= view === 'native' ? 'agent' : 'tool';
  if (view === 'native') {
    if (!nativeBy.includes(by)) throw Object.assign(Error(`--view native supports --by ${nativeBy.join(', ')} only`), { code: 'usage' });
    return nativeRollup(db, { since, prompt });
  }
  const rows = db.prepare(`SELECT a.prompt_id, a.node_id, a.measure, a.value, n.kind, n.tags, p.started_at
    FROM prompt_node_aggregates a LEFT JOIN nodes n ON n.id = a.node_id JOIN nodes p ON p.id = a.prompt_id
    WHERE a.view = ? AND (? IS NULL OR p.started_at >= ?) AND (? IS NULL OR a.prompt_id = ?)`).all(view, since, since, prompt, prompt);
  const groups = new Map();
  const prompts = new Set();
  for (const r of rows) {
    const tags = tagsOf(r);
    const bucket = r.node_id.includes('/@') ? r.node_id.slice(r.node_id.lastIndexOf('/@') + 1) : null;
    if (tag && !(tags[tag] === true || bucket === `@instructions:${tag}`)) continue;
    if (view === 'scope' && by === 'prompt' && r.kind !== 'prompt') continue;
    const key = by === 'prompt' ? r.prompt_id : by === 'workflow' ? r.prompt_id.split(':').slice(0, 2).join(':')
      : by === 'kind' ? bucket ?? r.kind ?? 'unknown' : bucket ?? tags[by === 'agent' ? 'agentType' : by] ?? `(${r.kind ?? 'none'})`;
    if (!groups.has(key)) groups.set(key, { key, ...zero(), facts: 0, nodes: new Map() });
    const g = groups.get(key);
    addTo(g, r.measure, r.value);
    g.facts++;
    if (!bucket) { const kind = r.kind ?? 'unknown'; (g.nodes.get(kind) ?? g.nodes.set(kind, new Set()).get(kind)).add(r.node_id); }
    prompts.add(r.prompt_id);
  }
  // nodes: distinct origin nodes per kind in each group (a skill's skill nodes and the calls in its window).
  const list = [...groups.values()].map((g) => ({ ...g, nodes: Object.fromEntries([...g.nodes].sort().map(([kind, ids]) => [kind, ids.size])) }))
    .sort((a, b) => b.total - a.total);
  const total = list.reduce((t, g) => { for (const k of Object.keys(zero())) t[k] += g[k]; return t; }, zero());
  return { by, view, since, tag, prompts: prompts.size, total, groups: list };
}

// Exclusive native request facts per agent (by = agent): what each agent's own requests consumed. Host projects
// reconcile these with their own ledgers; reasoning is included as a class of its own.
// The request count uses the same --since and --prompt filter as the facts.
function nativeRollup(db, { since, prompt }) {
  const selected = `WITH selected AS (SELECT r.id, r.parent_id FROM nodes r WHERE r.kind = 'request' AND (? IS NULL OR r.started_at >= ?)
    AND (? IS NULL OR r.parent_id = ? || '/main' OR r.parent_id IN
      (SELECT id FROM nodes WHERE kind = 'agent' AND id IN (SELECT DISTINCT r2.parent_id FROM request_splits s JOIN nodes r2 ON r2.id = s.request_id WHERE s.prompt_id = ?))))`;
  const filter = [since, since, prompt, prompt, prompt];
  const rows = db.prepare(`${selected} SELECT r.parent_id AS agent, f.measure, f.value FROM facts f JOIN selected r ON r.id = f.node_id`).all(...filter);
  const groups = new Map();
  for (const r of rows) {
    if (!groups.has(r.agent)) groups.set(r.agent, { key: r.agent, ...zero(), reasoning: 0, reasoningNull: 0, requests: new Set(), facts: 0 });
    const g = groups.get(r.agent);
    if (r.measure === measures.reasoning) { if (r.value === null) g.reasoningNull++; else g.reasoning += r.value; }
    else addTo(g, r.measure, r.value);
    g.facts++;
  }
  const requests = db.prepare(`${selected} SELECT parent_id AS agent, count(*) AS n FROM selected GROUP BY parent_id`).all(...filter);
  const prompts = db.prepare(`${selected} SELECT count(DISTINCT s.prompt_id) AS n FROM selected r JOIN request_splits s ON s.request_id = r.id`).get(...filter).n;
  const count = new Map(requests.map((r) => [r.agent, r.n]));
  const list = [...groups.values()].map(({ requests: _, ...g }) => ({ ...g, requests: count.get(g.key) ?? 0,
    reasoning: g.reasoningNull ? null : g.reasoning })).sort((a, b) => b.total - a.total);
  const total = list.reduce((t, g) => { for (const k of Object.keys(zero())) t[k] += g[k]; return t; }, zero());
  return { by: 'agent', view: 'native', since, tag: null, prompts, total, groups: list };
}

export function formatRollup(result, { limit = 50 } = {}) {
  const lines = [`Rollup by ${result.by} (${result.view}${result.tag ? `, tag ${result.tag}` : ''}) · ${result.prompts} prompts · total `
    + `${result.total.total.toLocaleString('en-GB')} (read ${result.total.cache_read} · write ${result.total.cache_write} · uncached ${result.total.uncached} · output ${result.total.output})`];
  for (const g of result.groups.slice(0, limit - 1)) {
    const nodes = ['skill', 'phase'].includes(result.by) && g.nodes && Object.keys(g.nodes).length
      ? ` · nodes ${Object.entries(g.nodes).map(([kind, n]) => `${kind} ${n}`).join(', ')}` : '';
    lines.push(`${g.key} · ${g.total.toLocaleString('en-GB')} (read ${g.cache_read} · write ${g.cache_write} · uncached ${g.uncached} · output ${g.output})${nodes}`);
  }
  return lines.join('\n');
}

// Calibration (offline, report only): on steps whose new user-side content is a single kind, the estimate against
// the native room it occupies. Error = |estimate / actual - 1|; p90 above the target (maxError) warns, never fails.
// Overall, per segment kind and per client. No provider token-count calls.
// Shared share per prompt, per client, against a ceiling (sharedFail): enforced for the clients whose native
// usage the estimates rest on (sharedEnforced), and for any other client once its calibration p90 is within
// sharedEnforceP90; report only otherwise.
export const sharedPolicy = { ceiling: 0.15, warn: 0.05, enforced: ['claude-code'], enforceP90: 0.3 };
const clientOf = (prompt) => prompt.split(':')[0];
const errorStats = (entries) => {
  const byKind = new Map();
  for (const { kind, error } of entries) (byKind.get(kind) ?? byKind.set(kind, []).get(kind)).push(error);
  const all = entries.map((e) => e.error);
  return { steps: all.length, p50: quantile(all, 0.5), p90: quantile(all, 0.9),
    kinds: [...byKind.entries()].map(([kind, errors]) => ({ kind, steps: errors.length, p50: quantile(errors, 0.5), p90: quantile(errors, 0.9) })) };
};
export function calibrate(db, { maxError = 0.2, since = null, sharedFail = sharedPolicy.ceiling, sharedWarn = sharedPolicy.warn } = {}) {
  const rows = db.prepare(`SELECT s.prompt_id, s.calibration FROM request_splits s JOIN nodes p ON p.id = s.prompt_id
    WHERE s.calibration IS NOT NULL AND (? IS NULL OR p.started_at >= ?)`).all(since, since);
  const byKind = new Map();
  const entries = [];
  for (const { prompt_id: prompt, calibration } of rows) {
    const c = JSON.parse(calibration);
    if (!byKind.has(c.kind)) byKind.set(c.kind, { errors: [], estimate: 0, actual: 0 });
    const k = byKind.get(c.kind);
    const error = Math.abs(c.estimate / c.actual - 1);
    k.errors.push(error);
    k.estimate += c.estimate; k.actual += c.actual;
    entries.push({ client: clientOf(prompt), kind: c.kind, error });
  }
  const kinds = [...byKind.entries()].map(([kind, k]) => ({ kind, steps: k.errors.length, p50: quantile(k.errors, 0.5), p90: quantile(k.errors, 0.9),
    ratio: k.actual ? Math.round(1000 * k.estimate / k.actual) / 1000 : null }));
  const all = [...byKind.values()].flatMap((k) => k.errors);
  const names = [...new Set(entries.map((e) => e.client))].sort();
  const clients = names.map((client) => ({ client, ...errorStats(entries.filter((e) => e.client === client)) }));
  const prompts = db.prepare(`SELECT id FROM nodes WHERE kind = 'prompt' AND (? IS NULL OR started_at >= ?)`).all(since, since);
  const sharesOf = prompts.map(({ id }) => ({ client: clientOf(id), share: promptMetrics(db, id).sharedShare })).filter((r) => r.share !== null);
  const summary = (shares) => ({ prompts: shares.length, p50: quantile(shares, 0.5), p90: quantile(shares, 0.9), max: shares.length ? Math.max(...shares) : null,
    over: shares.filter((v) => v > sharedFail).length, warn: shares.filter((v) => v > sharedWarn).length });
  const shared = { ...summary(sharesOf.map((r) => r.share)), ceiling: sharedFail,
    clients: [...new Set(sharesOf.map((r) => r.client))].sort().map((client) => {
      const own = summary(sharesOf.filter((r) => r.client === client).map((r) => r.share));
      const p90 = clients.find((c) => c.client === client)?.p90 ?? null;
      const enforced = sharedPolicy.enforced.includes(client) || (p90 !== null && p90 <= sharedPolicy.enforceP90);
      return { client, ...own, enforced, pass: !enforced || own.over === 0 };
    }) };
  const p90 = quantile(all, 0.9);
  const withinTarget = p90 !== null && p90 <= maxError;
  return { withinTarget, sharedPass: shared.clients.every((c) => c.pass), warnings: [...(withinTarget ? [] : [p90 === null ? 'no_steps' : 'p90_over_target']),
    ...kinds.filter((k) => k.p90 > maxError).map((k) => `p90_over_target:${k.kind}`)], steps: all.length, p50: quantile(all, 0.5), p90, maxError, kinds, clients, shared };
}
