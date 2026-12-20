// Telemetry self-cost from the attribution engine, and the gate over it. A prompt's self-cost is its origin view
// restricted to telemetry (the same selection as `rollup --tag telemetry`): telemetry tool calls with the context
// they carry, and the @instructions:telemetry bucket (the always-loaded instruction lines). Engine estimator.
// The gate holds the last N eligible prompts to the project's limits:
//   - no telemetry tool calls (unverifiable where tool arguments are encrypted);
//   - the instruction lines within cacheReadPerRequest tokens per request, their cache write within cache_write;
//   - telemetry output and uncached input within their limits.
// Prompts that edit telemetry code (telemetryWork), prompts whose owner text matches telemetryWorkPrompts
// (telemetryWork 'requested', skipped.requested) and --exclude id prefixes are skipped. Cache reads that
// telemetry tool results carry are reported, not gated.
import { baseClasses, classNames } from './contract/measures.mjs';
import { loadSnapshot, rulesFor, snapshotTokens } from './attribution/instructions.mjs';
import { instructionShare } from './self-cost.mjs';

export const engineEstimator = 'context/1';
const zero = () => Object.fromEntries(classNames.map((name) => [name, 0]));
const tagsOf = (row) => { try { return JSON.parse(row?.tags ?? '{}'); } catch { return {}; } };
const telemetryBucket = (id) => id.endsWith('/@instructions:telemetry');

// Price weight in uncached-input tokens: TTL parts by their own weights; writes without a TTL as 5m writes.
function weigh(weights, m) {
  if (!weights) return null;
  const write = m['tokens.cache_write'] ?? 0;
  const w1h = m['tokens.cache_write.1h'] ?? 0;
  const w5m = m['tokens.cache_write.5m'] ?? (write - w1h);
  return Math.round((m['tokens.uncached'] ?? 0) * weights.uncached + (m['tokens.cache_read'] ?? 0) * weights.cache_read
    + w5m * weights.cache_write_5m + w1h * weights.cache_write_1h + (m['tokens.output'] ?? 0) * weights.output);
}
const classesOf = (m) => { const out = zero(); for (const [measure, name] of Object.entries(baseClasses)) out[name] = m[measure] ?? 0; return out; };
const add = (into, measure, value) => { if (value !== null) into[measure] = (into[measure] ?? 0) + value; };

// One prompt's telemetry self-cost, parts instructions and tools, per class with input-equivalent weights.
export function promptSelfCost(db, prompt, rules, { root = null, weightsFor = (provider) => rules.weights?.[provider] ?? null } = {}) {
  const head = db.prepare('SELECT id, client, provider, started_at, tags FROM nodes WHERE id = ?').get(prompt);
  const rows = db.prepare(`SELECT a.node_id, a.measure, a.value, a.coverage, n.tags FROM prompt_node_aggregates a
    LEFT JOIN nodes n ON n.id = a.node_id WHERE a.prompt_id = ? AND a.view = 'origin'`).all(prompt);
  const parts = { instructions: {}, tools: {} };
  const own = {};
  let coverage = 'full';
  for (const r of rows) {
    add(own, r.measure, r.value);
    const part = telemetryBucket(r.node_id) ? 'instructions' : tagsOf(r).telemetry === true ? 'tools' : null;
    if (!part) continue;
    add(parts[part], r.measure, r.value);
    if (r.coverage !== 'full') coverage = 'partial';
  }
  // Tool nodes of the prompt, subagents included: telemetry calls, telemetry work, and calls whose arguments the
  // client does not show (encrypted), which leave the call count unverifiable.
  const tools = db.prepare(`WITH RECURSIVE sub(id) AS (SELECT id FROM nodes WHERE parent_id = ?
      UNION ALL SELECT n.id FROM nodes n JOIN sub ON n.parent_id = sub.id)
    SELECT n.tags FROM nodes n JOIN sub ON sub.id = n.id WHERE n.kind IN ('tool', 'skill')`).all(prompt).map(tagsOf);
  const encrypted = tools.some((t) => t.arguments === 'encrypted');
  const requests = db.prepare(`SELECT count(*) AS n FROM request_splits s JOIN nodes r ON r.id = s.request_id
    JOIN nodes a ON a.id = r.parent_id WHERE s.prompt_id = ? AND a.parent_id = ?`).get(prompt, prompt).n;
  const provider = head?.provider ?? db.prepare(`SELECT provider FROM nodes WHERE parent_id = ? AND provider IS NOT NULL LIMIT 1`).get(prompt)?.provider ?? null;
  const weights = provider ? weightsFor(provider) : null;
  const total = {};
  for (const part of Object.values(parts)) for (const [m, v] of Object.entries(part)) add(total, m, v);
  const client = head?.client ?? prompt.split(':')[0];
  // The instruction share is the snapshot of the lines that applied when the prompt ran. Unresolved (or missing):
  // today's files stand in, and coverage is partial.
  const snapshot = loadSnapshot(db, prompt);
  const resolved = snapshot.length ? snapshotTokens(snapshot, rules) : rules.instructions && !rulesFor(rules, client).length ? 0 : null;
  const reason = encrypted ? 'arguments_encrypted' : resolved === null ? 'instructions_unresolved' : null;
  if (reason) coverage = 'partial';
  return {
    id: prompt, client, provider, started: head?.started_at ?? null, estimator: engineEstimator, method: 'apportioned', coverage,
    reason, requests,
    telemetryCalls: encrypted ? null : tools.filter((t) => t.telemetry === true).length,
    telemetryWork: tools.some((t) => t.telemetryWork === true),
    requested: tagsOf(head).telemetryWork === 'requested',
    instructionTokens: resolved ?? (root ? instructionShare(rules, client, root).tokens : null),
    instructionSource: snapshot.length ? [...new Set(snapshot.map((e) => e.source))].join('+') : 'current',
    parts: { instructions: classesOf(parts.instructions), tools: classesOf(parts.tools) },
    telemetry: { ...classesOf(total), weighted: weigh(weights, total) },
    prompt: { ...classesOf(own), weighted: weigh(weights, own) },
  };
}

// Prompts in start order (optionally since an ISO time), each with its engine self-cost.
export function selfCosts(db, rules, { since = null, root = null } = {}) {
  const prompts = db.prepare(`SELECT id FROM nodes WHERE kind = 'prompt' AND (? IS NULL OR started_at >= ?) ORDER BY started_at, id`).all(since, since);
  return prompts.map(({ id }) => promptSelfCost(db, id, rules, { root }));
}

const matches = (id, prefix) => id.startsWith(prefix) || id.split(':').slice(2).join(':').startsWith(prefix);

export function gate(db, rules, { prompts = rules.gate.prompts, since = null, exclude = [], root = null } = {}) {
  const limits = rules.gate;
  const skipped = { telemetryWork: 0, requested: 0, excluded: 0 };
  const eligible = [];
  for (const row of db ? selfCosts(db, rules, { since, root }) : []) {
    if (exclude.some((prefix) => prefix && matches(row.id, prefix))) skipped.excluded++;
    else if (row.telemetryWork) skipped.telemetryWork++;
    else if (row.requested) skipped.requested++;
    else eligible.push(row);
  }
  const rows = eligible.slice(-prompts);
  const over = [];
  const unverified = [];
  const totals = { ...zero(), weighted: 0, requests: 0, telemetryCalls: 0, carriedReads: 0 };
  for (const row of rows) {
    const short = row.id.split(':').slice(2).join(':').slice(0, 12) || row.id.slice(0, 12);
    const { instructions } = row.parts;
    const total = row.telemetry;
    if (row.telemetryCalls === null) unverified.push(short);
    else if (row.telemetryCalls > limits.telemetryCalls) over.push(`${short}:telemetryCalls`);
    if (row.instructionTokens !== null && row.instructionTokens > limits.cacheReadPerRequest) over.push(`${short}:instructionShare`);
    if (instructions.cache_read > limits.cacheReadPerRequest * row.requests) over.push(`${short}:cache_read`);
    if (instructions.cache_write > limits.cache_write) over.push(`${short}:cache_write`);
    for (const name of ['output', 'uncached']) if (total[name] > limits[name]) over.push(`${short}:${name}`);
    for (const name of classNames) totals[name] += total[name];
    totals.weighted += total.weighted ?? 0;
    totals.requests += row.requests;
    totals.telemetryCalls += row.telemetryCalls ?? 0;
    totals.carriedReads += row.parts.tools.cache_read;
  }
  const per = (value, by) => by ? Math.round(value / by) : 0;
  return { pass: rows.length >= prompts && !over.length, estimator: engineEstimator, prompts: rows.length, required: prompts, skipped, over,
    unverified, totals, average: Object.fromEntries(Object.entries(totals).map(([name, value]) => [name, per(value, rows.length)])),
    perRequest: { cache_read: per(totals.cache_read, totals.requests), instructions: per(rows.reduce((n, r) => n + r.parts.instructions.cache_read, 0), totals.requests) },
    ids: rows.map((row) => row.id) };
}

export function formatGate(result, limits) {
  const lines = [
    `Self-cost gate: ${result.pass ? 'PASS' : 'FAIL'} · ${result.prompts}/${result.required} prompts · skipped `
      + `${result.skipped.telemetryWork} telemetry-work, ${result.skipped.requested ?? 0} requested, ${result.skipped.excluded} excluded`,
    `Average telemetry self-cost per prompt (engine ${result.estimator}): `
      + ['uncached', 'cache_write', 'cache_read', 'output'].map((name) => `${name} ${result.average[name]}`).join(' · ')
      + ` · input-equivalent ${result.average.weighted} · instruction read per request ${result.perRequest.instructions}`
      + ` · carried result reads ${result.average.carriedReads}`,
    `Limits: telemetry calls ${limits.telemetryCalls} · instruction share ≤${limits.cacheReadPerRequest}/request`
      + ` · instruction cache write ≤${limits.cache_write} · output ${limits.output} · uncached ${limits.uncached}`,
  ];
  if (result.unverified.length) lines.push(`Tool calls unverifiable: ${result.unverified.join(', ')}`);
  if (result.over.length) lines.push(`Over limit: ${result.over.slice(0, 10).join(', ')}`);
  return lines.join('\n');
}
