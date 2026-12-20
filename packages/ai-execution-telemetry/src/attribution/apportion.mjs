// Integer apportioning and the context layout (contract facts/v0, x-rules inputOrder and apportion).
// Pure functions: the indexer and the drill-down use the same code, so both give the same shares.
import { withBases } from '../contract/measures.mjs';

export const measures = {
  read: 'tokens.cache_read', write1h: 'tokens.cache_write.1h', write5m: 'tokens.cache_write.5m',
  write: 'tokens.cache_write', uncached: 'tokens.uncached', output: 'tokens.output', reasoning: 'tokens.reasoning',
};

// Native N over estimates e_i: floor(N*e_i/sum e); the remainder goes one each to the largest fractional parts,
// ties to the earlier entry. A zero sum gives nothing to anyone (the caller decides where N goes).
export function apportion(total, estimates) {
  const sum = estimates.reduce((a, b) => a + b, 0);
  if (!sum || !total) return estimates.map(() => 0);
  const exact = estimates.map((e) => (total * e) / sum);
  const out = exact.map(Math.floor);
  let rest = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; rest > 0; k = (k + 1) % order.length, rest--) out[order[k][1]]++;
  return out;
}

// Split offsets of a request's context, in tokens: [0, read) cache read, then 1h writes, 5m writes (or writes
// whose TTL is not reported), then uncached input up to input.
export function splitOffsets(native, ttlReported) {
  const read = native.read ?? 0;
  const write1h = read + (ttlReported ? native.write1h ?? 0 : 0);
  const write5m = write1h + (ttlReported ? native.write5m ?? 0 : native.write ?? 0);
  return { read, write1h, write5m, input: write5m + (native.uncached ?? 0) };
}

// Shares of each segment (in context order, integer sizes) under the split offsets, with the cache-write base
// beside its TTL parts. The layout is scaled down to
// the native input when the segments add up to more; positions are rounded cumulatively, so shares sum exactly.
export function layoutShares(segments, offsets, ttlReported) {
  const total = segments.reduce((sum, s) => sum + s.size, 0);
  const scale = total > offsets.input ? offsets.input / total : 1;
  const classes = [[0, offsets.read, measures.read], [offsets.read, offsets.write1h, measures.write1h],
    [offsets.write1h, offsets.write5m, ttlReported ? measures.write5m : measures.write], [offsets.write5m, offsets.input, measures.uncached]];
  const shares = [];
  let cumulative = 0;
  let start = 0;
  for (const segment of segments) {
    cumulative += segment.size;
    const end = Math.round(cumulative * scale);
    const own = {};
    for (const [from, to, measure] of classes) {
      const overlap = Math.min(end, to) - Math.max(start, from);
      if (overlap > 0) own[measure] = overlap;
    }
    shares.push(ttlReported ? withBases(own) : own);
    start = end;
  }
  return shares;
}
