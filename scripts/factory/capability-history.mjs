const directories = { agent: 'agents', skill: 'skills', tool: 'tools' };
/** @param {import('./execution-breakdown.mjs').BreakdownNode} node */
const keyFor = (node) => node.capability && directories[node.kind]
  ? directories[node.kind] + '/' + node.capability : null;

/** @typedef {import('./execution-breakdown.mjs').BreakdownNode} Node */
/** @typedef {{id:string,execution:string,cutoff:string,mode:'legacy'|'trace',exclusive:number|null,inclusive:number|null,
 * duration:number|null,status:string|null,retry:boolean,coverage:string|null,methods:string[],related:string[],
 * legacyTool:import('./execution-breakdown.mjs').LegacyToolEvidence|null}} CapabilityRow */
/**
 * @param {Map<string, import('./execution-breakdown.mjs').Breakdown>} breakdowns
 */
export function capabilityHistory(breakdowns) {
  /** @type {Map<string, CapabilityRow[]>} */
  const profiles = new Map();
  for (const view of breakdowns.values()) {
    const nodes = new Map(view.nodes.map((node) => [node.id, node]));
    /** @type {Map<string|null, Node[]>} */
    const children = new Map();
    for (const node of view.nodes) {
      const list = children.get(node.parent) ?? [];
      list.push(node);
      children.set(node.parent, list);
    }
    for (const node of view.nodes) {
      const key = keyFor(node);
      if (!key) continue;
      const neighbours = [node.parent === null ? undefined : nodes.get(node.parent), ...(children.get(node.id) ?? [])];
      const related = [...new Set(neighbours.flatMap((entry) => entry ? keyFor(entry) || [] : []))]
        .filter((entry) => entry !== key);
      const rows = profiles.get(key) ?? [];
      rows.push({
        id: view.execution + ':' + node.id, execution: view.execution, cutoff: view.cutoff, mode: view.mode,
        exclusive: node.exclusive, inclusive: node.inclusive, duration: node.duration, status: node.status,
        retry: node.retryOf !== null, coverage: node.coverage ?? null, methods: node.methods ?? [], related,
        legacyTool: view.legacyTools?.[node.id] ?? null,
      });
      profiles.set(key, rows);
    }
  }
  return profiles;
}
