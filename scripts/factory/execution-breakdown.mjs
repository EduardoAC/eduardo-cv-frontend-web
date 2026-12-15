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
