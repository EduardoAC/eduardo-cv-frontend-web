import { publicPromptReport } from './prompt-breakdown.mjs';

/** @typedef {'prompt'|'agent'|'skill'|'tool'|'direct'|'shared'} BreakdownKind */
/** @typedef {{id:string,parent:string|null,kind:BreakdownKind,capability:string|null,exclusive:number|null,
 * inclusive:number|null,duration:number|null,status:string|null,retryOf:string|null,
 * coverage?:string,methods?:string[]}} BreakdownNode */
/** @typedef {{invocations:number,outcomes:number,failures:number}} LegacyToolEvidence */
/** @typedef {{version:'2.0.0', mode:'legacy'|'trace', execution:string, cutoff:string,
 * rootScope:number|null,nodes:BreakdownNode[],legacyTools?:Record<string, LegacyToolEvidence>}} Breakdown */
const outcomes = new Set(['open', 'completed', 'failed', 'cancelled', 'interrupted']);
export const breakdownKinds = new Set(['prompt', 'agent', 'skill', 'tool', 'direct', 'shared']);

export function breakdownStatus(value) {
  if (value === 'inProgress') return 'open';
  if (value === 'declined') return 'cancelled';
  return outcomes.has(value) ? value : null;
}

/** @param {import('./prompt-breakdown.mjs').PublicExecution} execution @returns {Breakdown} */
export function fromPublishedExecution(execution) {
  const report = publicPromptReport(execution);
  const aliases = new Map(report.streams.map(({ id }, index) => [id, 'b' + index]));
  /** @type {BreakdownNode[]} */
  const nodes = report.streams.map((stream, index) => ({
    id: 'b' + index,
    parent: stream.parent === null ? null : aliases.get(stream.parent),
    kind: index === 0 ? 'prompt' : 'agent',
    capability: null,
    exclusive: stream.exclusiveTokens,
    inclusive: index === 0 && execution.executionComplete ? stream.exclusiveTokens : null,
    duration: index === 0 ? execution.duration : null,
    status: breakdownStatus(stream.outcome),
    retryOf: null,
  }));
  /** @type {Record<string, LegacyToolEvidence>} */
  const legacyTools = {};
  for (const [streamIndex, stream] of report.streams.entries()) {
    const invocations = execution.streams[streamIndex].tools;
    /** @param {BreakdownKind} kind */
    const add = (kind, exclusive, capability = null, duration = null) => nodes.push({
      id: 'b' + nodes.length, parent: aliases.get(stream.id), kind, capability,
      exclusive, inclusive: null, duration, status: null, retryOf: null,
    });
    for (const skill of stream.skills) add('skill', skill.tokens, skill.name);
    for (const tool of stream.tools) {
      const id = 'b' + nodes.length;
      add('tool', tool.tokens, tool.category, tool.durationMs);
      const known = invocations.flatMap((invocation) => {
        if (invocation.slug !== tool.category) return [];
        const status = breakdownStatus(invocation.outcome);
        return status && status !== 'open' ? [status] : [];
      });
      legacyTools[id] = { invocations: tool.invocations, outcomes: known.length,
        failures: known.filter(status => status === 'failed').length };
    }
    add('direct', stream.promptTokens);
    add('shared', stream.unallocatedTokens);
  }
  return { version: '2.0.0', mode: 'legacy', execution: execution.id, cutoff: execution.cutoff,
    rootScope: report.streams[0]?.exclusiveTokens ?? null, nodes, legacyTools };
}

// The public telemetry export (export/v1.2) as one aggregate breakdown per client: the root is the client's
// native total, its children the origins the export names (agents by type, tools, skills), the content no
// execution node originated as direct nodes (prompt text, harness, instruction lines, compaction, cache
// rebuilds) and the shared bucket. Children sum exactly to the root: origin totals conserve native usage.
const baseMeasures = ['tokens.cache_read', 'tokens.cache_write', 'tokens.uncached', 'tokens.output'];
const toolCapabilities = new Map([['Bash', 'shell'], ['exec', 'shell'], ['exec_command', 'shell'], ['shell', 'shell'],
  ['local_shell', 'shell'], ['shell_command', 'shell']]);
const weaker = (a, b, order) => order.indexOf(a) >= order.indexOf(b) ? a : b;

/** Base classes, method and coverage of summed export measure maps. */
export function exportMeasures(rows) {
  const out = { cache_read: 0, cache_write: 0, uncached: 0, output: 0, estimated: 0, method: 'native', coverage: 'full' };
  for (const measures of rows) {
    for (const measure of baseMeasures) {
      const m = measures[measure];
      if (!m) continue;
      out[measure.slice(7)] += m.value ?? 0;
      out.estimated += Math.round((m.value ?? 0) * (m.estimatedShare ?? 0));
      out.method = weaker(out.method, m.method, ['native', 'derived', 'apportioned', 'estimate']);
      out.coverage = weaker(out.coverage, m.coverage, ['full', 'partial', 'none']);
    }
  }
  return { ...out, total: out.cache_read + out.cache_write + out.uncached + out.output };
}

/** @param {{manifest: object, rollups: Record<string, {key: Record<string, string|boolean>, measures: object}[]>}} telemetry
 * @param {string} client @param {(kind: string, name: string) => string|null} capabilityOf */
export function fromTelemetryExport(telemetry, client, capabilityOf) {
  const own = (view) => telemetry.rollups[view].filter((row) => row.key.client === client);
  const root = exportMeasures(own('client').map((row) => row.measures));
  const nodes = [{ id: 'b0', parent: null, kind: 'prompt', capability: null, name: client, exclusive: root.total, inclusive: root.total,
    duration: null, status: null, retryOf: null, coverage: 'complete', methods: ['native_measured'], measures: root }];
  /** @param {BreakdownKind} kind */
  const add = (kind, name, measures, capability = null) => {
    if (!measures.total) return;
    nodes.push({ id: 'b' + nodes.length, parent: 'b0', kind, capability, name, exclusive: measures.total, inclusive: null,
      duration: null, status: null, retryOf: null, coverage: measures.coverage === 'full' ? 'complete' : 'partial',
      methods: [kind === 'shared' ? 'shared_unattributed' : measures.method === 'native' ? 'native_measured' : 'scoped_allocation'], measures });
  };
  const byKind = new Map();
  for (const row of own('kind')) byKind.set(row.key.kind, [...byKind.get(row.key.kind) ?? [], row.measures]);
  for (const [kind, view, field] of [['agent', 'agent', 'agentType'], ['tool', 'tool', 'tool'], ['skill', 'skill', 'skill']]) {
    // Skill rows of the load part are the skill nodes; window rows are calls already counted as tools.
    const named = own(view).filter((row) => view !== 'skill' || row.key.part === 'load');
    for (const row of named) add(kind, row.key[field], exportMeasures([row.measures]), capabilityOf(kind, row.key[field]));
    // Origins of this kind without a name in the export stay one unnamed node, so the children still sum to the root.
    const all = exportMeasures(byKind.get(kind) ?? []);
    const shown = exportMeasures(named.map((row) => row.measures));
    const rest = { ...all, cache_read: all.cache_read - shown.cache_read, cache_write: all.cache_write - shown.cache_write,
      uncached: all.uncached - shown.uncached, output: all.output - shown.output, estimated: Math.max(0, all.estimated - shown.estimated) };
    add(kind, null, { ...rest, total: all.total - shown.total });
    byKind.delete(kind);
  }
  for (const [kind, rows] of byKind) add(kind === '@shared' ? 'shared' : 'direct', kind.replace(/^@/, ''), exportMeasures(rows));
  return { version: '2.0.0', mode: 'export', execution: client, cutoff: telemetry.manifest.generatedAt, rootScope: root.total, nodes };
}

/** @param {string} kind @param {string} name @param {Set<string>} capabilities inventory kind:slug pairs */
export function exportCapability(kind, name, capabilities) {
  const slug = kind === 'tool' ? toolCapabilities.get(name) ?? (/browser/i.test(name ?? '') ? 'browser' : null) : name;
  return slug && capabilities.has(kind + 's:' + slug) ? slug : null;
}
