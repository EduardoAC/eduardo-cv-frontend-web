// Drill-down: recompute one request's segment shares from storage (segments live at its seq, its split offsets).
// Nothing per request x segment is stored; these shares equal the ones the indexer aggregated.
import { layoutShares, measures } from './apportion.mjs';
import { rebuildBucket } from './context.mjs';

// Rebuilds count the cache-write base only; its TTL parts are subsets of it.
const writeMeasures = new Set([measures.write]);
const cacheWrites = new Set([measures.write, measures.write1h, measures.write5m]);

export function requestShares(db, requestId) {
  const split = db.prepare('SELECT * FROM request_splits WHERE request_id = ?').get(requestId);
  if (!split) return null;
  const segments = db.prepare(`SELECT s.content_key AS key, s.kind, s.origin, s.est_size AS size, s.added_seq AS added,
      (SELECT seq FROM request_splits c WHERE c.request_id = s.cached_request) AS cached
    FROM context_segments s WHERE s.stream = ? AND s.added_seq <= ? AND (s.removed_seq IS NULL OR s.removed_seq > ?) AND s.est_size > 0
    ORDER BY s.position`).all(split.stream, split.seq, split.seq);
  const offsets = { read: split.read_end, write1h: split.write_1h_end, write5m: split.write_5m_end, input: split.input_end };
  const ttlReported = split.ttl_reported === 1;
  const shares = [];
  const rebuilds = [];
  layoutShares(segments, offsets, ttlReported).forEach((own, i) => {
    const s = segments[i];
    const rebuilt = split.rebuild > 0 && s.cached !== null && s.cached < split.seq && s.added < split.seq;
    for (const [measure, value] of Object.entries(own)) {
      // Rebuilt writes are charged to the request scope's @cache_rebuild:<cause> node, not the segment's origin.
      const charged = rebuilt && cacheWrites.has(measure) ? `@${rebuildBucket(split.rebuild_reason)}` : s.origin;
      shares.push({ segment: s.key, kind: s.kind, origin: charged, measure, value, method: 'apportioned', coverage: 'full', reason: null });
      if (rebuilt && writeMeasures.has(measure)) rebuilds.push({ segment: s.key, measure, value, cause: split.rebuild_reason });
    }
  });
  const outputs = db.prepare(`SELECT content_key AS key, kind, origin, est_size AS size FROM context_segments
    WHERE stream = ? AND output_request = ? ORDER BY rowid`).all(split.stream, requestId);
  const redacted = outputs.some((o) => o.kind === 'redacted_thinking');
  for (const o of outputs) {
    const isRedacted = o.kind === 'redacted_thinking';
    if (!o.size && !isRedacted) continue;
    shares.push({ segment: o.key, kind: o.kind, origin: o.origin, measure: measures.output, value: o.size,
      method: redacted ? 'estimate' : 'apportioned', coverage: isRedacted ? 'partial' : 'full', reason: isRedacted ? 'thinking_redacted' : null });
  }
  return { request: requestId, prompt: split.prompt_id, stream: split.stream, seq: split.seq, offsets, retained: split.retained_end,
    shrink: split.shrink, shared: split.shared, rebuild: split.rebuild, rebuildReason: split.rebuild_reason, shares, rebuilds };
}
