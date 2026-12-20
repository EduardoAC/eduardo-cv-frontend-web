// Export (contract export/v1.2, additive over v1.1 and v1): versioned JSON views plus manifest.json, written only
// under --out. public: aggregates keyed by tag values (tool, skill, agent type, origin kind) and the client, and one
// row per prompt keyed by client, UTC day and an opaque workflow hash; no node ids, paths, text, tool arguments or
// request rows; MCP tool names collapse to mcp unless the project lists them. private: adds prompt ids and the tree.
import { createHash, createHmac, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { calibrate } from './attribution/views.mjs';
import { measureRoles } from './contract/measures.mjs';
import { schemaState } from './store/store.mjs';

const schema = 'export/v1.2';
const methods = ['native', 'derived', 'apportioned', 'estimate'];
const coverages = ['full', 'partial', 'none'];
const worse = (a, b, order) => (order.indexOf(a) >= order.indexOf(b) ? a : b);
const tagsOf = (row) => { try { return JSON.parse(row?.tags ?? '{}'); } catch { return {}; } };
const bucketOf = (id) => (id.includes('/@') ? id.slice(id.lastIndexOf('/@') + 1) : null);
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

// One measure total: value, unit, the weakest method and coverage, and the share from apportioned or estimated facts.
function addMeasure(measures, { measure, value, method, coverage }) {
  const m = measures[measure] ??= { value: 0, unit: measureRoles[measure]?.unit ?? 'token', method: 'native', coverage: 'full', estimated: 0 };
  m.value = m.value === null || value === null ? null : m.value + value;
  m.method = worse(m.method, method === 'native' ? 'native' : method, methods);
  m.coverage = worse(m.coverage, coverage, coverages);
  if (method !== 'native' && method !== 'derived' && value !== null) m.estimated += value;
}
const finish = (measures) => Object.fromEntries(Object.entries(measures).sort(([a], [b]) => a.localeCompare(b)).map(([measure, m]) => [measure,
  { value: m.value, unit: m.unit, method: m.method, coverage: m.coverage,
    estimatedShare: m.value ? Math.round(10_000 * m.estimated / m.value) / 10_000 : m.value === null ? null : 0 }]));

// Origin aggregates grouped by a key function; count = distinct prompts. keyOf returns null to skip a row.
function rollupRows(rows, keyOf) {
  const groups = new Map();
  for (const r of rows) {
    const key = keyOf(r);
    if (!key) continue;
    const id = JSON.stringify(key);
    if (!groups.has(id)) groups.set(id, { key, prompts: new Set(), measures: {} });
    const g = groups.get(id);
    g.prompts.add(r.prompt_id);
    addMeasure(g.measures, r);
  }
  return [...groups.values()].map((g) => ({ key: g.key, count: g.prompts.size, measures: finish(g.measures) }))
    .sort((a, b) => JSON.stringify(a.key).localeCompare(JSON.stringify(b.key)));
}

// Checksum of the project's source ledger (a file, or the regular files of a directory, by name), or null.
export function ledgerChecksum(ledger) {
  if (!ledger || !fs.existsSync(ledger)) return null;
  const stat = fs.statSync(ledger);
  if (stat.isFile()) return sha256(fs.readFileSync(ledger));
  const hash = createHash('sha256');
  for (const name of fs.readdirSync(ledger).filter((n) => !n.endsWith('-shm') && !n.startsWith('.')).sort()) {
    const file = path.join(ledger, name);
    if (!fs.statSync(file).isFile()) continue;
    hash.update(`${name}\0`).update(fs.readFileSync(file));
  }
  return hash.digest('hex');
}

// MCP tools name a private server and its tools: the public profile shows them as mcp unless the project lists them.
export const isMcpTool = (name) => /^mcp(?:__|[/:.])/i.test(name);
export const publicToolName = (name, allowed = []) => (isMcpTool(name) && !allowed.includes(name) ? 'mcp' : name);

// An opaque workflow reference: a keyed hash (the key stays private under the home), never the workflow id.
export const workflowHash = (salt, workflow) => createHmac('sha256', salt).update(workflow).digest('hex').slice(0, 16);
const isTelemetry = (r) => tagsOf(r).telemetry === true || bucketOf(r.node_id) === '@instructions:telemetry';

// One row per prompt: its origin totals and its telemetry self-cost (a subset), keyed by client, UTC day and workflow.
function promptRows(db, rows, { profile, salt }) {
  const prompts = new Map(db.prepare("SELECT id, parent_id, started_at, client FROM nodes WHERE kind = 'prompt'").all().map((p) => [p.id, p]));
  const byPrompt = new Map();
  for (const r of rows) {
    if (!byPrompt.has(r.prompt_id)) byPrompt.set(r.prompt_id, { measures: {}, telemetry: {} });
    const entry = byPrompt.get(r.prompt_id);
    addMeasure(entry.measures, r);
    if (isTelemetry(r)) addMeasure(entry.telemetry, r);
  }
  return [...byPrompt].map(([id, entry]) => {
    const p = prompts.get(id);
    const workflow = p?.parent_id ?? id.split(':').slice(0, 2).join(':');
    const key = { client: p?.client ?? id.split(':')[0], day: p?.started_at?.slice(0, 10) ?? null,
      workflow: profile === 'public' ? workflowHash(salt, workflow) : workflow, ...(profile === 'private' ? { prompt: id } : {}) };
    return { key, count: 1, measures: finish(entry.measures), telemetry: finish(entry.telemetry) };
  }).sort((a, b) => JSON.stringify([a.key.day, a.key.client, a.key.workflow]).localeCompare(JSON.stringify([b.key.day, b.key.client, b.key.workflow])));
}

export function exportViews(db, { profile, out, ledger = null, version = '0.0.0', publicTools = [], salt = randomBytes(32), now = () => new Date().toISOString() }) {
  if (!['public', 'private'].includes(profile)) throw Object.assign(Error('--profile must be public or private'), { code: 'usage' });
  const rows = db.prepare(`SELECT a.prompt_id, a.node_id, a.measure, a.value, a.method, a.coverage, n.kind, n.tags, p.client
    FROM prompt_node_aggregates a LEFT JOIN nodes n ON n.id = a.node_id JOIN nodes p ON p.id = a.prompt_id WHERE a.view = 'origin'`).all();
  const client = (r) => r.client ?? r.prompt_id.split(':')[0];
  const views = [
    ['client', (r) => ({ client: client(r) })],
    ['tool', (r) => { const t = tagsOf(r).tool; return r.kind === 'tool' && t ? { client: client(r), tool: profile === 'public' ? publicToolName(t, publicTools) : t } : null; }],
    // load: the skill nodes (their load and carry); window: calls in the skill's approximate activity window.
    ['skill', (r) => { const s = tagsOf(r).skill; return s ? { client: client(r), skill: s, part: r.kind === 'skill' ? 'load' : 'window' } : null; }],
    ['agent', (r) => { const a = tagsOf(r).agentType; return r.kind === 'agent' && a ? { client: client(r), agentType: a } : null; }],
    ['kind', (r) => ({ client: client(r), kind: bucketOf(r.node_id) ?? r.kind ?? 'unknown', telemetry: tagsOf(r).telemetry === true || bucketOf(r.node_id) === '@instructions:telemetry' })],
  ];
  const by = { client: ['client'], tool: ['client', 'tool'], skill: ['client', 'skill', 'part'], agent: ['client', 'agentType'], kind: ['client', 'kind', 'telemetry'] };
  const docs = views.map(([name, keyOf]) => [`rollup-${name}.json`, { schema, kind: 'rollup', profile, by: by[name], rows: rollupRows(rows, keyOf) }]);
  docs.push(['rollup-prompt.json', { schema, kind: 'rollup', profile, by: ['client', 'day', 'workflow', ...(profile === 'private' ? ['prompt'] : [])],
    rows: promptRows(db, rows, { profile, salt }) }]);
  if (profile === 'private') {
    const nodes = new Map();
    const info = db.prepare("SELECT id, kind, parent_id, tags FROM nodes WHERE kind != 'request'").all();
    for (const n of info) nodes.set(n.id, { id: n.id, kind: n.kind, parent: n.parent_id, tags: tagsOf(n), measures: {} });
    for (const r of rows) {
      if (!nodes.has(r.node_id)) nodes.set(r.node_id, { id: r.node_id, kind: 'bucket', parent: r.node_id.slice(0, r.node_id.lastIndexOf('/@')), tags: {}, measures: {} });
      addMeasure(nodes.get(r.node_id).measures, r);
    }
    docs.push(['tree.json', { schema, kind: 'tree', profile, nodes: [...nodes.values()].map((n) => ({ ...n, measures: finish(n.measures) })) }]);
  }
  fs.mkdirSync(out, { recursive: true, mode: 0o700 });
  const files = docs.map(([name, doc]) => {
    const text = `${JSON.stringify(doc)}\n`;
    fs.writeFileSync(path.join(out, name), text, { mode: 0o600 });
    return { path: name, kind: doc.kind, rows: doc.rows?.length ?? doc.nodes.length, sha256: sha256(text) };
  });
  const cal = calibrate(db);
  const manifest = {
    schema, kind: 'manifest', profile, generatedAt: now(), generator: { name: 'ai-execution-telemetry', version },
    schemas: { facts: 'facts/v1.1', store: schemaState(db).version },
    estimators: db.prepare('SELECT DISTINCT estimator FROM facts WHERE estimator IS NOT NULL ORDER BY estimator').all().map((r) => r.estimator),
    source: { ledgerSha256: ledgerChecksum(ledger) },
    calibration: { target: cal.maxError, steps: cal.steps, p50: cal.p50, p90: cal.p90,
      kinds: cal.kinds.map((k) => ({ kind: k.kind, steps: k.steps, p50: k.p50, p90: k.p90 })), clients: cal.clients },
    sharedShare: { ceiling: cal.shared.ceiling, clients: cal.shared.clients.map(({ warn: _, ...c }) => c) },
    files,
  };
  fs.writeFileSync(path.join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  return manifest;
}
