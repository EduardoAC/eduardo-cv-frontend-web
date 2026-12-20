// Context ledger per stream (a context chain): named segments stored once, each request's split offsets, and
// the shares of its native counters. Client-neutral: adapters and fixtures feed normalised requests.
//
// Request: { id, prompt, scope, at, native: { read, write1h, write5m, write, uncached, output, reasoning },
//   ttlReported, added: [{ key, kind, origin, tokens }], removed: [key] | null, dropThinking, compaction,
//   output: [{ key, kind, origin, tokens, redacted, entersContext }], order: [key] | null, exact }
// order gives the full context order when added segments sit before retained ones; exact marks sizes that are
// known exactly (no rebuild threshold).
// Segment origins are node ids; null means client text, kept under the scope's @harness bucket.
import { apportion, layoutShares, measures, splitOffsets } from './apportion.mjs';

export const defaults = { shrink: 0.7, fitTolerance: 0.25, rebuildFloor: 20_000, calibrationWarmup: 5 };
const step = 1 << 16;
const ttlMs = { '5m': 5 * 60_000, '1h': 60 * 60_000 };
// Rebuilds count the cache-write base only; its TTL parts are subsets of it.
const writeMeasures = new Set([measures.write]);
// A flagged rebuild charges every cache-write share (base and TTL parts) of the rebuilt segments to its own node.
const cacheWrites = new Set([measures.write, measures.write1h, measures.write5m]);
export const rebuildBucket = (cause) => `cache_rebuild:${cause}`;
const harnessKinds = new Set(['system', 'instructions']);
const bucket = (scope, name) => `${scope}/@${name}`;
const bucketOf = (request) => request.bucketScope ?? request.scope;

export function newStream(stream) {
  return { stream, seq: 0, position: 0, live: [], pending: [], prevInput: null, prevAt: null, calibration: {} };
}

// Online calibration of one group: actual ~ a * estimate + c * blocks, least squares weighted by 1/actual^2
// (relative error). Falls back to the plain ratio until warm, and to it again when the fit is degenerate.
function predict(model, raw, blocks, warmup) {
  if (!model || model.steps < warmup) return raw;
  const { xx, xk, kk, xy, ky } = model;
  const det = xx * kk - xk * xk;
  if (det > 1e-12) {
    const a = (xy * kk - ky * xk) / det;
    const c = (ky * xx - xy * xk) / det;
    if (a > 0.2 && a < 5 && c > -raw) return Math.max(0, a * raw + c * blocks);
  }
  return raw * (model.actual / model.estimate);
}
function learn(model, raw, blocks, actual) {
  const w = 1 / (actual * actual);
  model.steps++; model.estimate += raw; model.actual += actual;
  model.xx += w * raw * raw; model.xk += w * raw * blocks; model.kk += w * blocks * blocks; model.xy += w * raw * actual; model.ky += w * blocks * actual;
}

// Fit integer sizes of the added segments to the native room they occupy. Within the tolerance they are scaled;
// beyond it the surplus is unexplained and becomes a shared segment.
function fit(room, added, tolerance) {
  const estimate = added.reduce((sum, s) => sum + s.tokens, 0);
  if (room <= 0) return { sizes: added.map(() => 0), shared: 0 };
  if (!estimate) return { sizes: added.map(() => 0), shared: room };
  if (room <= estimate * (1 + tolerance)) return { sizes: apportion(room, added.map((s) => s.tokens)), shared: 0 };
  return { sizes: added.map((s) => s.tokens), shared: room - estimate };
}

// Output blocks share native output: thinking blocks take reported reasoning; without it, a redacted thinking
// block takes the residual after the visible estimates.
function outputShares(blocks, native) {
  const out = native.output ?? 0;
  const thinking = blocks.map((b) => b.kind === 'thinking');
  if (Number.isSafeInteger(native.reasoning) && thinking.some(Boolean) && native.reasoning <= out) {
    const think = apportion(native.reasoning, blocks.map((b, i) => thinking[i] ? Math.max(1, b.tokens ?? 1) : 0));
    const rest = apportion(out - native.reasoning, blocks.map((b, i) => thinking[i] ? 0 : b.tokens ?? 0));
    if (rest.reduce((a, b) => a + b, 0) === out - native.reasoning) {
      return blocks.map((b, i) => ({ value: think[i] + rest[i], method: 'apportioned', coverage: 'full', reason: null }));
    }
  }
  const redacted = blocks.findIndex((b) => b.redacted);
  if (redacted >= 0) {
    const visible = blocks.reduce((sum, b) => sum + (b.redacted ? 0 : b.tokens ?? 0), 0);
    const scaled = visible > out ? apportion(out, blocks.map((b) => b.redacted ? 0 : b.tokens ?? 0)) : blocks.map((b) => b.redacted ? 0 : b.tokens ?? 0);
    const residual = out - scaled.reduce((a, b) => a + b, 0);
    return blocks.map((b, i) => i === redacted
      ? { value: residual, method: 'estimate', coverage: 'partial', reason: 'thinking_redacted' }
      : { value: scaled[i], method: 'estimate', coverage: 'full', reason: null });
  }
  const values = apportion(out, blocks.map((b) => b.tokens ?? 0));
  return blocks.map((b, i) => ({ value: values[i], method: 'apportioned', coverage: 'full', reason: null }));
}

// Process one request of a stream. Returns everything the store needs; no per-request segment rows.
export function processRequest(state, request, options = {}) {
  const o = { ...defaults, ...options };
  const { native, ttlReported } = request;
  const offsets = splitOffsets(native, ttlReported);
  const input = offsets.input;
  const seq = ++state.seq;
  const removed = [];
  const drop = (predicate) => { state.live = state.live.filter((s) => (predicate(s) ? (removed.push(s), false) : true)); };
  let shrink = null;
  if (request.removed) { const keys = new Set(request.removed); drop((s) => keys.has(s.key)); }
  const compaction = request.compaction || (state.prevInput !== null && input < o.shrink * state.prevInput && !request.dropThinking);
  if (compaction) {
    shrink = 'compaction';
    if (!request.removed) drop((s) => !harnessKinds.has(s.kind));
    state.pending = [];
  } else if (request.dropThinking) {
    const before = removed.length;
    drop((s) => s.kind === 'thinking');
    if (removed.length > before) shrink = 'thinking_dropped';
  }
  const retained = state.live.reduce((sum, s) => sum + s.size, 0);
  const first = state.prevInput === null;
  const fresh = [];
  const add = (segment, size) => { fresh.push({ ...segment, size, cachedSeq: null, ttl: null, addedSeq: seq, position: null }); };
  for (const segment of state.pending) add(segment, segment.size);
  const entered = state.pending.reduce((sum, s) => sum + s.size, 0);
  state.pending = [];
  const room = input - retained - entered;
  let shared = 0;
  let calibration = null;
  const added = request.added.filter((s) => (s.tokens ?? 0) >= 0);
  if (first) {
    // The harness (system prompt, tool definitions, client context) is what the transcript does not show.
    const estimate = added.reduce((sum, s) => sum + (s.tokens ?? 0), 0);
    const harness = Math.max(0, room - estimate);
    if (harness > 0) {
      const instructions = Math.min(harness, request.instructionTokens ?? 0);
      if (instructions > 0) add({ key: '@instructions', kind: 'instructions', origin: bucket(bucketOf(request), 'instructions:telemetry') }, instructions);
      add({ key: '@harness', kind: 'system', origin: null }, harness - instructions);
    }
    const sizes = estimate > room ? apportion(Math.max(room, 0), added.map((s) => s.tokens ?? 0)) : added.map((s) => s.tokens ?? 0);
    added.forEach((s, i) => add(s, sizes[i]));
  } else {
    // Online calibration per stream and kind: estimates are scaled by the ratio observed on earlier
    // single-kind steps, so a step's reported error is a prediction error, never fitted to itself.
    const ratios = (state.calibration ??= {});
    const group = (s) => s.group ?? s.kind;
    const scaled = request.exact ? added.map((s) => s.tokens ?? 0)
      : added.map((s) => Math.round(predict(ratios[group(s)], s.tokens ?? 0, 1, o.calibrationWarmup)));
    const kinds = new Set(added.map(group));
    const raw = added.reduce((sum, s) => sum + (s.tokens ?? 0), 0);
    const estimate = scaled.reduce((sum, v) => sum + v, 0);
    if (kinds.size === 1 && raw > 0 && room > 0 && !shrink) {
      const kind = [...kinds][0];
      calibration = { kind: added[0].kind, group: kind, estimate, raw, actual: room, blocks: added.length };
      learn(ratios[kind] ??= { estimate: 0, actual: 0, steps: 0, xx: 0, xk: 0, kk: 0, xy: 0, ky: 0 }, raw, added.length, room);
    }
    const fitted = fit(room, added.map((s, i) => ({ ...s, tokens: scaled[i] })), o.fitTolerance);
    added.forEach((s, i) => add(s, fitted.sizes[i]));
    // After a compaction the client re-injects context the transcript does not show: compaction cost, not shared.
    if (fitted.shared > 0 && shrink === 'compaction') add({ key: `@compaction:${seq}`, kind: 'system', origin: bucket(bucketOf(request), 'compaction') }, fitted.shared);
    else if (fitted.shared > 0) { shared = fitted.shared; add({ key: `@shared:${seq}`, kind: 'shared', origin: bucket(bucketOf(request), 'shared') }, shared); }
  }
  let ordered = [...state.live, ...fresh];
  if (request.order) {
    const index = new Map(request.order.map((key, i) => [key, i]));
    ordered = ordered.map((s, i) => [s, index.get(s.key) ?? request.order.length + i]).sort((a, b) => a[1] - b[1]).map(([s]) => s);
  }
  // Positions keep the context order in storage: appended segments step up, inserted ones take the gap.
  ordered.forEach((s, i) => {
    if (s.position !== null) return;
    const before = i ? ordered[i - 1].position : -step;
    const next = ordered.slice(i + 1).find((x) => x.position !== null)?.position;
    s.position = next === undefined ? Math.max(state.position, before + step) : before + Math.max(1, Math.floor((next - before) / 2));
    state.position = Math.max(state.position, s.position + step);
  });
  const layout = ordered.filter((s) => s.size > 0);
  const inputShares = layoutShares(layout, offsets, ttlReported);
  // Rebuild: writes on segments already cached in this chain, flagged when writes exceed growth by enough.
  const written = native.write1h + native.write5m + native.write;
  const growth = input - retained;
  const onCached = layout.reduce((sum, s, i) => sum + (s.cachedSeq !== null && s.addedSeq < seq
    ? Object.entries(inputShares[i]).reduce((t, [m, v]) => t + (writeMeasures.has(m) ? v : 0), 0) : 0), 0);
  const flagged = onCached > 0 && (request.exact || written - growth > Math.max(growth, Math.min(o.rebuildFloor, retained / 2)));
  let rebuildReason = null;
  if (flagged) {
    const gap = state.prevAt && request.at ? Date.parse(request.at) - Date.parse(state.prevAt) : 0;
    const ttls = layout.filter((s) => s.cachedSeq !== null && s.addedSeq < seq && s.ttl).map((s) => ttlMs[s.ttl]);
    rebuildReason = shrink === 'compaction' ? 'compaction' : !ttlReported ? 'unknown'
      : ttls.length && gap > Math.min(...ttls) ? 'ttl_expiry' : 'prefix_change';
  }
  const shares = [];
  const rebuilds = [];
  layout.forEach((segment, i) => {
    const own = inputShares[i];
    const rebuilt = flagged && segment.cachedSeq !== null && segment.addedSeq < seq;
    for (const [measure, value] of Object.entries(own)) {
      const charged = rebuilt && cacheWrites.has(measure) ? bucket(bucketOf(request), rebuildBucket(rebuildReason))
        : segment.origin ?? bucket(bucketOf(request), 'harness');
      shares.push({ key: segment.key, origin: charged, measure, value, method: 'apportioned', coverage: 'full', reason: null });
      if (rebuilt && writeMeasures.has(measure)) rebuilds.push({ key: segment.key, measure, value, cause: rebuildReason });
    }
    if ((own[measures.read] || own[measures.write1h] || own[measures.write5m] || own[measures.write]) && segment.cachedSeq === null) segment.cachedSeq = seq;
    const ttl = own[measures.write1h] ? '1h' : own[measures.write5m] ? '5m' : null;
    if (ttl) segment.ttl = ttl; else if (!segment.ttl && own[measures.read]) segment.ttl = state.lastTtl ?? '5m';
  });
  if (native.write1h) state.lastTtl = '1h'; else if (native.write5m) state.lastTtl = '5m';
  const outputs = outputShares(request.output, native);
  request.output.forEach((block, i) => {
    const share = outputs[i];
    if (share.value || share.coverage !== 'full') {
      shares.push({ key: block.key, origin: block.origin ?? bucket(bucketOf(request), 'harness'), measure: measures.output, ...share, output: true });
    }
    if (block.entersContext && share.value > 0) state.pending.push({ key: block.key, kind: block.kind, origin: block.origin, size: share.value });
  });
  state.live = layout;
  state.prevInput = input;
  state.prevAt = request.at ?? state.prevAt;
  const rebuild = rebuilds.reduce((sum, r) => sum + r.value, 0);
  return {
    seq, offsets, retained: Math.min(retained, input), removed, fresh: fresh.filter((s) => s.size > 0 || s.kind !== 'shared'),
    outputs: request.output.map((block, i) => ({ ...block, size: outputs[i].value })),
    shares, rebuilds, rebuild, rebuildReason, shrink, shared, calibration,
  };
}
