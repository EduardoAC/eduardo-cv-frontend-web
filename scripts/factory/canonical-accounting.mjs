const fields = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens',
  'reasoning_output_tokens', 'total_tokens'];
const count = (value) => Number.isSafeInteger(value) && value >= 0;
const zeros = () => Object.fromEntries(fields.map((field) => [field, 0]));
const identity = (value) => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

function sum(total, usage) {
  for (const field of fields) {
    total[field] += usage[field];
    if (!count(total[field])) throw Error('Canonical usage overflow.');
  }
}

function exclusive(node, charges) {
  const usage = zeros();
  let complete = node.requests.length > 0 && node.coverage.responses === 'reconciled';
  for (const request of node.requests) {
    if (!identity(request.id) || request.parent_id !== node.id || charges.has(request.id)) {
      throw Error('Duplicate or misplaced canonical charge identity.');
    }
    charges.add(request.id);
    const counters = request.usage;
    if (!fields.every((field) => count(counters[field]))) {
      complete = false;
      continue;
    }
    if (counters.cached_input_tokens > counters.input_tokens || counters.reasoning_output_tokens > counters.output_tokens
      || counters.input_tokens + counters.output_tokens !== counters.total_tokens) throw Error('Canonical charge counters do not reconcile.');
    sum(usage, counters);
  }
  if (!complete) return null;
  if (!fields.every((field) => usage[field] === node.own_usage?.[field])) throw Error('Canonical stream counters do not reconcile.');
  return usage;
}

// The receipt records an independently reviewed scope, never inferred from distinct IDs or a Stop hook.
export function reconcileCanonical(execution, receipt = null) {
  const nodes = [execution, ...execution.delegates];
  const byId = new Map();
  const charges = new Set();
  const result = new Map();
  for (const node of nodes) {
    if (!identity(node.id) || byId.has(node.id) || (node === execution ? node.parent_id !== null : !byId.has(node.parent_id))) {
      throw Error('Invalid canonical execution hierarchy.');
    }
    byId.set(node.id, node);
    result.set(node.id, { exclusive: exclusive(node, charges), inclusive: null });
  }

  if (!receipt) return result;
  if (receipt.execution_id !== execution.id || receipt.basis !== 'independently_verified_native_boundaries'
    || !identity(receipt.evidence_digest) || !Array.isArray(receipt.streams)) throw Error('Invalid canonical inclusion receipt.');
  const streams = new Map(receipt.streams.map((stream) => [stream.execution_id, stream]));
  if (streams.size !== nodes.length || streams.size !== receipt.streams.length) throw Error('Inclusion receipt stream scope differs.');
  for (const node of nodes) {
    const actual = result.get(node.id);
    const verified = streams.get(node.id);
    if (!actual.exclusive || !node.finished_at || !verified || verified.finished_at !== node.finished_at
      || !Array.isArray(verified.charge_ids) || verified.charge_ids.length !== node.requests.length
      || new Set(verified.charge_ids).size !== node.requests.length
      || !node.requests.every((request) => verified.charge_ids.includes(request.id))) {
      throw Error('Inclusion receipt does not cover the observed execution boundaries.');
    }
    actual.inclusive = { ...actual.exclusive };
  }
  for (const node of nodes.slice(1).reverse()) sum(result.get(node.parent_id).inclusive, result.get(node.id).inclusive);
  return result;
}
