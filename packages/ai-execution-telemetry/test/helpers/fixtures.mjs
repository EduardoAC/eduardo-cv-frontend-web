// Contract fixtures as normalised requests: each request's context is given in full, so added and removed
// segments are the differences from the chain's previous request. Fixture outputs never enter the context
// (the next request lists them as its own segments).
import fs from 'node:fs';
import path from 'node:path';
import { contractDir } from '../../src/contract/validate.mjs';

export const fixtureDir = path.join(contractDir, 'fixtures');
export const loadFixtures = () => fs.readdirSync(fixtureDir).filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(fixtureDir, f), 'utf8')));

export function fixtureStreams(doc) {
  const { nodes, requests } = doc.input;
  const parent = new Map([...nodes.map((n) => [n.id, n.parent]), ...requests.map((r) => [r.id, r.parent])]);
  const kind = new Map(nodes.map((n) => [n.id, n.kind]));
  const promptOf = (id) => { for (let at = id; at; at = parent.get(at)) if (kind.get(at) === 'prompt') return at; return null; };
  const previous = new Map();
  const streams = new Map();
  for (const r of requests) {
    const before = previous.get(r.chain) ?? [];
    const now = new Set(r.context.map((s) => s.id));
    const known = new Set(before.map((s) => s.id));
    const n = r.native;
    const ttlReported = n['tokens.cache_write.5m'] !== undefined || n['tokens.cache_write.1h'] !== undefined;
    const request = {
      id: r.id, prompt: promptOf(r.id), scope: r.parent, at: r.at, ttlReported, allocatable: true, exact: true, order: r.context.map((s) => s.id),
      native: { read: n['tokens.cache_read'] ?? 0, write1h: n['tokens.cache_write.1h'] ?? 0, write5m: n['tokens.cache_write.5m'] ?? 0,
        write: ttlReported ? 0 : n['tokens.cache_write'] ?? 0, uncached: n['tokens.uncached'] ?? 0, output: n['tokens.output'] ?? 0,
        reasoning: n['tokens.reasoning'] ?? null },
      reasoningReason: r.nativeReasons?.['tokens.reasoning'] ?? null,
      added: r.context.filter((s) => !known.has(s.id)).map((s) => ({ key: s.id, kind: s.kind, origin: s.origin, tokens: s.tokens })),
      removed: before.filter((s) => !now.has(s.id)).map((s) => s.id),
      output: r.output.map((s) => ({ key: `${r.id}/${s.id}`, kind: s.kind, origin: s.origin, tokens: s.tokens, redacted: !!s.redacted, entersContext: false })),
    };
    if (!streams.has(r.chain)) streams.set(r.chain, []);
    streams.get(r.chain).push(request);
    previous.set(r.chain, r.context);
  }
  const allNodes = [...nodes, ...requests.map((r) => ({ id: r.id, kind: 'request', parent: r.parent, tags: r.tags ?? {} }))];
  return { nodes: allNodes, streams };
}
