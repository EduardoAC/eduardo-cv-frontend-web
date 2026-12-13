import { publicPromptReport } from './prompt-breakdown.mjs';

/** @typedef {'prompt'|'agent'|'skill'|'tool'|'direct'|'shared'} BreakdownKind */
/** @typedef {{id:string,parent:string|null,kind:BreakdownKind,capability:string|null,exclusive:number|null,
 * inclusive:number|null,duration:number|null,status:string|null,retryOf:string|null,
 * coverage?:string,methods?:string[]}} BreakdownNode */
/** @typedef {{version:'2.0.0', mode:'legacy'|'trace', execution:string, cutoff:string,
 * rootScope:number|null,nodes:BreakdownNode[]}} Breakdown */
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
  for (const stream of report.streams) {
    /** @param {BreakdownKind} kind */
    const add = (kind, exclusive, capability = null, duration = null) => nodes.push({
      id: 'b' + nodes.length, parent: aliases.get(stream.id), kind, capability,
      exclusive, inclusive: null, duration, status: null, retryOf: null,
    });
    for (const skill of stream.skills) add('skill', skill.tokens, skill.name);
    for (const tool of stream.tools) add('tool', tool.tokens, tool.category, tool.durationMs);
    add('direct', stream.promptTokens);
    add('shared', stream.unallocatedTokens);
  }
  return { version: '2.0.0', mode: 'legacy', execution: execution.id, cutoff: execution.cutoff,
    rootScope: report.streams[0]?.exclusiveTokens ?? null, nodes };
}
