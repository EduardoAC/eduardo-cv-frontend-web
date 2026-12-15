// Charge IDs partition a stream once. Association and elapsed time never allocate tokens.
const count = (value) => Number.isSafeInteger(value) && value >= 0;
const identity = (value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const text = (value) => typeof value === 'string' && value.length > 0;
const sumTokens = (requests) => {
  if (!requests.length || requests.some(({ usage }) => !count(usage?.total_tokens))) return null;
  const total = requests.reduce((sum, { usage }) => sum + usage.total_tokens, 0);
  if (!count(total)) throw Error('Prompt allocation exceeds the safe token range.');
  return total;
};

export function reviewedAllocations(execution, receipt, approvedSkills) {
  const result = new Map();
  if (receipt === undefined) return result;
  if (receipt?.execution_id !== execution.id || receipt.basis !== 'independently_verified_request_attribution'
    || !identity(receipt.evidence_digest) || !Array.isArray(receipt.allocations)) {
    throw Error('Invalid prompt attribution receipt.');
  }
  const streams = new Map([execution, ...execution.delegates].map((node) => [node.id, {
    charges: new Set(node.requests.map(({ id }) => id)),
    tools: new Map(node.tools.map(({ id, category, name }) => [id, { category, name }])),
  }]));
  const allocated = new Set();
  for (const claim of receipt.allocations) {
    const node = streams.get(claim?.stream_id);
    const kind = claim?.kind;
    const tool = kind === 'tool' ? node?.tools.get(claim.name) : null;
    if (!node || !['prompt', 'skill', 'tool'].includes(kind)
      || (kind === 'prompt' && claim.name !== null)
      || (kind === 'skill' && !approvedSkills.includes(claim.name))
      || (kind === 'tool' && !tool)
      || !Array.isArray(claim.charge_ids) || !claim.charge_ids.length) {
      throw Error('Invalid prompt allocation.');
    }
    for (const id of claim.charge_ids) {
      if (!node.charges.has(id) || allocated.has(id)) throw Error('Overlapping or foreign prompt allocation charge.');
      allocated.add(id);
    }
    if (!result.has(claim.stream_id)) result.set(claim.stream_id, []);
    result.get(claim.stream_id).push({
      kind, name: kind === 'skill' ? claim.name : null,
      toolId: tool ? claim.name : null, chargeIds: claim.charge_ids,
    });
  }
  return result;
}

/**
 * @typedef {{ id: string, usage: { total_tokens: number | null } | null }} Charge
 * @typedef {{ kind: string, name: string | null, toolId: string | null, chargeIds: string[] }} Allocation
 * @param {{ requests: Charge[], tools: { id: string, category: string, name?: string | null, elapsed_ms: number | null }[],
 *   skills?: string[], allocations?: Allocation[], exclusiveTokens: number | null }} input
 */
export function promptBreakdown({ requests, tools, skills = [], allocations = [], exclusiveTokens }) {
  const chargeById = new Map(requests.map((item) => [item.id, item]));
  /** @param {Allocation[]} claims */
  const select = (claims) => claims.flatMap(({ chargeIds }) => chargeIds.map((id) => chargeById.get(id)));
  const allocatedTokens = sumTokens(select(allocations)) ?? 0;
  const prompt = select(allocations.filter(({ kind }) => kind === 'prompt'));
  const knownSkills = new Set([...skills, ...allocations.filter(({ kind }) => kind === 'skill').map(({ name }) => name)]);
  const byTool = new Map();
  for (const tool of tools) {
    const category = tool.category;
    const name = text(tool.name) ? tool.name : category;
    const key = JSON.stringify([category, name]);
    if (!byTool.has(key)) byTool.set(key, { category, name, number: 0, complete: true, durationMs: 0, ids: new Set() });
    const entry = byTool.get(key);
    entry.number++;
    entry.ids.add(tool.id);
    if (count(tool.elapsed_ms)) entry.durationMs += tool.elapsed_ms;
    else entry.complete = false;
  }

  return {
    exclusiveTokens,
    promptTokens: sumTokens(prompt),
    unallocatedTokens: exclusiveTokens === null ? null : exclusiveTokens - allocatedTokens,
    skills: Array.from(knownSkills, (name) => ({
      name, tokens: sumTokens(select(allocations.filter((claim) => claim.kind === 'skill' && claim.name === name))),
    })),
    tools: Array.from(byTool.values(), ({ category, name, number, complete, durationMs, ids }) => ({
      category, name, invocations: number, durationMs: complete ? durationMs : null,
      tokens: sumTokens(select(allocations.filter((claim) => claim.kind === 'tool' && ids.has(claim.toolId)))),
    })),
  };
}

/**
 * @typedef {{ input_tokens: number | null, cached_input_tokens: number | null, cache_write_input_tokens: number | null,
 * output_tokens: number | null, reasoning_output_tokens: number | null, total_tokens: number | null }} Usage
 * @typedef {{ id: string, parent: string | null, model: string | null, effort: string | null, outcome: string | null,
 * exclusive: Usage | null, tools: { id: string, slug: string, duration: number | null, outcome?: string | null }[] }} PublicStream
 * @typedef {{ id: string, label?: string, started: string, finished: string, cutoff: string, duration: number,
 * outcome: string, executionComplete: boolean, streams: PublicStream[], charges: (Charge & { owner: string, usage: Usage | null,
 * allocation?: { kind: string, name: string | null } })[] }} PublicExecution
 * @param {PublicExecution} execution
 */
export function publicPromptReport(execution) {
  return {
    version: '1.0.0', id: execution.id, started: execution.started, finished: execution.finished,
    cutoff: execution.cutoff, executionComplete: execution.executionComplete, inclusive: null,
    streams: execution.streams.map((stream) => {
      const requests = execution.charges.filter(({ owner }) => owner === stream.id);
      return {
        id: stream.id, parent: stream.parent, role: stream.parent ? 'Observed delegate' : 'Owner prompt',
        model: stream.model, effort: stream.effort,
        outcome: stream.outcome, coverage: stream.exclusive ? 'reconciled' : 'unavailable', usage: stream.exclusive,
        ...promptBreakdown({
          requests,
          allocations: requests.flatMap(({ id, allocation }) => allocation ? [{
            kind: allocation.kind, name: allocation.kind === 'skill' ? allocation.name : null,
            toolId: allocation.kind === 'tool' ? allocation.name : null, chargeIds: [id],
          }] : []),
          tools: stream.tools.map(({ id, slug, duration }) => ({ id, category: slug, name: slug, elapsed_ms: duration })),
          exclusiveTokens: stream.exclusive?.total_tokens ?? null,
        }),
      };
    }),
  };
}
