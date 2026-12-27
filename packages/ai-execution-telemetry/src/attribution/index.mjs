// Write attribution to telemetry.sqlite, linear in requests and segments: native request facts, execution-node
// facts (output, writes, uncached of the content they originate), segments once per (stream, content_key), split
// offsets per request and per-(prompt, node, measure) aggregates. Callers run it inside one transaction.
import { measures } from './apportion.mjs';
import { withBases } from '../contract/measures.mjs';
import { processRequest } from './context.mjs';

const nativeMeasures = [['read', measures.read], ['write1h', measures.write1h], ['write5m', measures.write5m],
  ['write', measures.write], ['uncached', measures.uncached], ['output', measures.output], ['reasoning', measures.reasoning]];
const executionKinds = new Set(['workflow', 'prompt', 'phase', 'agent', 'skill', 'tool']);
const unitOf = (measure) => (measure === 'tokens.input_equivalent' ? 'input_token_equivalent' : 'token');
const worse = (a, b, order) => (order.indexOf(a) >= order.indexOf(b) ? a : b);

// Native facts of a request. Every client gets tokens.cache_write; TTL-reported clients also get its 1h/5m parts.
export function requestFacts(request) {
  const facts = [];
  const values = {};
  for (const [name, measure] of nativeMeasures) {
    if (measure === measures.write && request.ttlReported) continue;
    if ((measure === measures.write1h || measure === measures.write5m) && !request.ttlReported) continue;
    const value = request.native[name];
    if (value === null || value === undefined) {
      if (name === 'reasoning') facts.push({ measure, value: null, coverage: 'none', reason: request.reasoningReason ?? 'reasoning_not_reported' });
      continue;
    }
    if (value) values[measure] = value;
  }
  for (const [measure, value] of Object.entries(withBases(values))) facts.push({ measure, value, coverage: 'full', reason: null });
  return facts;
}

export function createIndexer(db, { now = () => new Date().toISOString() } = {}) {
  const kinds = new Map();
  const parents = new Map();
  const nodeOf = db.prepare('SELECT kind, parent_id FROM nodes WHERE id = ?');
  const upsertNode = db.prepare(`INSERT INTO nodes (id, parent_id, kind, client, provider, model, started_at, finished_at, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET kind = excluded.kind, parent_id = coalesce(excluded.parent_id, parent_id), tags = excluded.tags,
      model = coalesce(excluded.model, model), started_at = coalesce(started_at, excluded.started_at),
      finished_at = CASE WHEN finished_at IS NULL OR excluded.finished_at > finished_at THEN coalesce(excluded.finished_at, finished_at) ELSE finished_at END`);
  // A node finishes at the latest of its own end (a tool's result) and the requests under it. An agent's model is the
  // model of its first request; each request keeps its own model, so cost by model never depends on it.
  const finishNode = db.prepare(`UPDATE nodes SET finished_at = ? WHERE id = ? AND (finished_at IS NULL OR finished_at < ?)`);
  const startNode = db.prepare(`UPDATE nodes SET started_at = ? WHERE id = ? AND (started_at IS NULL OR started_at > ?)`);
  const agentModel = db.prepare(`UPDATE nodes SET model = ? WHERE id = ? AND kind = 'agent' AND model IS NULL`);
  const fact = db.prepare(`INSERT INTO facts (node_id, measure, unit, value, method, coverage, reason, estimator) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (node_id, measure) DO UPDATE SET value = excluded.value, method = excluded.method, coverage = excluded.coverage, reason = excluded.reason`);
  const addFact = db.prepare(`INSERT INTO facts (node_id, measure, unit, value, method, coverage, reason, estimator) VALUES (?, ?, ?, ?, ?, ?, ?, 'context/1')
    ON CONFLICT (node_id, measure) DO UPDATE SET value = value + excluded.value,
      method = CASE WHEN excluded.method = 'estimate' THEN 'estimate' ELSE method END,
      coverage = CASE WHEN excluded.coverage = 'partial' THEN 'partial' ELSE coverage END, reason = coalesce(reason, excluded.reason)`);
  const segment = db.prepare(`INSERT INTO context_segments (stream, content_key, kind, origin, added_request, output_request, added_seq,
      removed_seq, position, est_size, bytes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (stream, content_key) DO UPDATE SET added_seq = excluded.added_seq, removed_seq = excluded.removed_seq,
      position = excluded.position, est_size = excluded.est_size, added_request = coalesce(added_request, excluded.added_request)`);
  const removeSegment = db.prepare('UPDATE context_segments SET removed_seq = ?, removed_request = ? WHERE stream = ? AND content_key = ?');
  const cacheSegment = db.prepare('UPDATE context_segments SET cached_request = ? WHERE stream = ? AND content_key = ? AND cached_request IS NULL');
  const split = db.prepare(`INSERT OR REPLACE INTO request_splits (request_id, prompt_id, stream, seq, at, retained_end, read_end, write_1h_end,
      write_5m_end, input_end, output, ttl_reported, rebuild, rebuild_reason, shrink, shared, calibration)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const aggregate = db.prepare(`INSERT INTO prompt_node_aggregates (prompt_id, node_id, view, measure, unit, value, method, coverage, facts, computed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (prompt_id, node_id, view, measure) DO UPDATE SET
      value = CASE WHEN value IS NULL OR excluded.value IS NULL THEN NULL ELSE value + excluded.value END,
      method = CASE WHEN excluded.method = 'estimate' THEN 'estimate' ELSE method END,
      coverage = CASE WHEN coverage = 'none' OR excluded.coverage = 'none' THEN 'none'
        WHEN excluded.coverage = 'partial' THEN 'partial' ELSE coverage END,
      facts = facts + excluded.facts, computed_at = excluded.computed_at`);

  const kindOf = (id) => {
    if (!kinds.has(id)) { const row = nodeOf.get(id); kinds.set(id, row?.kind ?? null); parents.set(id, row?.parent_id ?? null); }
    return kinds.get(id);
  };
  const ancestors = (id) => {
    const chain = [];
    kindOf(id);
    for (let at = parents.get(id), hops = 0; at && hops < 64; hops++) { chain.push(at); kindOf(at); at = parents.get(at); }
    return chain;
  };
  // Pending aggregate deltas, flushed in one pass.
  const pending = new Map();
  const execution = new Map();
  const spans = new Map();
  const models = new Map();
  const span = (id, at) => {
    if (!id || !at) return;
    const known = spans.get(id);
    if (!known) spans.set(id, { start: at, end: at });
    else { if (at < known.start) known.start = at; if (at > known.end) known.end = at; }
  };
  const merge = (map, key, entry) => {
    const known = map.get(key);
    if (!known) { map.set(key, { ...entry, facts: 1 }); return; }
    known.value = known.value === null || entry.value === null ? null : known.value + entry.value;
    known.method = worse(known.method, entry.method, ['native', 'apportioned', 'estimate']);
    known.coverage = worse(known.coverage, entry.coverage, ['full', 'partial', 'none']);
    known.reason ??= entry.reason ?? null;
    known.facts++;
  };

  return {
    nodes(list) {
      for (const node of list) {
        upsertNode.run(node.id, node.parent ?? null, node.kind, node.client ?? null, node.provider ?? null, node.model ?? null,
          node.started ?? null, node.finished ?? null, JSON.stringify(node.tags ?? {}));
        kinds.set(node.id, node.kind);
        parents.set(node.id, node.parent ?? null);
      }
    },
    // Index one request of a stream; state is the stream's context state (mutated).
    request(state, request, options) {
      const facts = requestFacts(request);
      for (const f of facts) fact.run(request.id, f.measure, unitOf(f.measure), f.value, 'native', f.coverage, f.reason, null);
      const up = ancestors(request.id);
      // The request's time extends every node above it; its model names the agent that sent it.
      if (request.at) for (const node of up) span(node, request.at);
      if (request.model && request.scope && !models.has(request.scope)) models.set(request.scope, request.model);
      for (const f of facts) for (const node of up) {
        merge(pending, `${request.prompt}\u0000${node}\u0000scope\u0000${f.measure}`,
          { prompt: request.prompt, node, view: 'scope', measure: f.measure, value: f.value, method: 'native', coverage: f.coverage });
      }
      if (!request.allocatable) return null;
      const result = processRequest(state, request, options);
      for (const s of result.removed) removeSegment.run(result.seq, request.id, state.stream, s.key);
      for (const s of result.fresh) {
        if (s.group) delete s.group;
        segment.run(state.stream, s.key, s.kind, s.origin ?? null, request.id, s.outputRequest ?? null, result.seq, null, s.position, s.size, s.bytes ?? null);
      }
      for (const s of state.live) if (s.cachedSeq === result.seq) cacheSegment.run(request.id, state.stream, s.key);
      for (const b of result.outputs) {
        // Output blocks: membership stays empty (removed_seq = added_seq) until they enter the next request.
        segment.run(state.stream, b.key, b.redacted ? 'redacted_thinking' : b.kind, b.origin ?? null, request.id, request.id,
          result.seq + 1, result.seq + 1, -1, b.size, b.bytes ?? null);
      }
      split.run(request.id, request.prompt, state.stream, result.seq, request.at ?? null, result.retained, result.offsets.read,
        result.offsets.write1h, result.offsets.write5m, result.offsets.input, request.native.output ?? 0, request.ttlReported ? 1 : 0,
        result.rebuild, result.rebuildReason, result.shrink, result.shared, result.calibration ? JSON.stringify(result.calibration) : null);
      for (const share of result.shares) {
        merge(pending, `${request.prompt}\u0000${share.origin}\u0000origin\u0000${share.measure}`,
          { prompt: request.prompt, node: share.origin, view: 'origin', measure: share.measure, value: share.value, method: share.method, coverage: share.coverage });
        if (share.measure !== measures.read && executionKinds.has(kindOf(share.origin))) {
          merge(execution, `${share.origin}\u0000${share.measure}`, { node: share.origin, measure: share.measure, value: share.value,
            method: share.method, coverage: share.coverage, reason: share.reason });
        }
      }
      return result;
    },
    // Tool spans from the adapter: a call starts at its tool_use and ends at its result.
    ends(list) { for (const e of list) { span(e.id, e.started); span(e.id, e.finished); } },
    flush() {
      const at = now();
      for (const [id, { start, end }] of spans) { startNode.run(start, id, start); finishNode.run(end, id, end); }
      for (const [id, model] of models) agentModel.run(model, id);
      spans.clear();
      models.clear();
      for (const e of pending.values()) {
        aggregate.run(e.prompt, e.node, e.view, e.measure, unitOf(e.measure), e.value, e.method, e.coverage, e.facts, at);
      }
      for (const e of execution.values()) addFact.run(e.node, e.measure, unitOf(e.measure), e.value, e.method === 'native' ? 'apportioned' : e.method, e.coverage, e.reason ?? null);
      pending.clear();
      execution.clear();
    },
  };
}
