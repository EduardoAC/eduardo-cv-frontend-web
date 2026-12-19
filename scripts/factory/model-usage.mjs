// Per-model usage for a prompt or an agent, shared by every provider.
//
// Shape: { [model]: { requests, usage, estimatedCost, currency, costReason } }.
// A scope served by one model has one entry. A scope served by several models (for example Opus with a
// Haiku helper) has one entry per model, never a collapsed unknown. Tokens that cannot be attributed to
// a model go to the explicit "unattributed" entry, so the entries always sum exactly to the scope total.
// Only model labels and counters cross this module.
import { sumUsage } from './provider-usage.mjs';

export const UNATTRIBUTED = 'unattributed';
export const NO_RATE_EVIDENCE = 'No approved rate evidence';
export const costReasons = new Set([NO_RATE_EVIDENCE, 'Incomplete request counters']);
const metricNames = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'uncached_input_tokens',
  'output_tokens', 'reasoning_output_tokens', 'total_tokens'];
const modelLabel = (value) => typeof value === 'string' && /^[\w.:/-]{1,96}$/.test(value) ? value : null;
const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;

function entry(requests, usage, estimate = null) {
  return { requests, usage, estimatedCost: estimate?.amount ?? null, currency: estimate?.currency ?? null,
    costReason: estimate ? null : usage ? NO_RATE_EVIDENCE : 'Incomplete request counters' };
}

function sorted(groups) {
  return Object.fromEntries([...groups].sort(([a], [b]) =>
    a === UNATTRIBUTED ? 1 : b === UNATTRIBUTED ? -1 : a < b ? -1 : a > b ? 1 : 0));
}

// requests: [{ model, usage, estimate? }] with canonical usage (or null when a counter is missing).
// The entry sums are exact by construction: every request lands in exactly one group.
export function modelUsageFromRequests(requests) {
  if (!requests.length) return null;
  const groups = new Map();
  for (const request of requests) {
    const key = modelLabel(request.model) ?? UNATTRIBUTED;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(request);
  }
  return sorted([...groups].map(([key, list]) => {
    const estimates = list.map(({ estimate }) => estimate ?? null);
    const currency = new Set(estimates.map((value) => value?.currency ?? null));
    const estimate = estimates.every(Boolean) && currency.size === 1
      ? { amount: estimates.reduce((total, value) => total + value.amount, 0), currency: [...currency][0] } : null;
    return [key, entry(list.length, sumUsage(list.map(({ usage }) => usage)), estimate)];
  }));
}

// Assigns any difference between a measured total and the per-model sums to "unattributed". When the
// per-model counters exceed the total, nothing can be attributed safely and the whole total is unattributed.
export function withRemainder(total, modelUsage, requestCount = null) {
  if (!total || !Number.isSafeInteger(total.total_tokens)) return modelUsage;
  const entries = Object.entries(modelUsage ?? {}).filter(([key]) => key !== UNATTRIBUTED);
  const known = entries.filter(([, value]) => value.usage);
  const remainder = Object.fromEntries(metricNames.map((name) => {
    if (total[name] === null || total[name] === undefined) return [name, null];
    const parts = known.map(([, value]) => value.usage[name]);
    if (parts.some((value) => value === null || value === undefined)) return [name, NaN];
    return [name, total[name] - parts.reduce((sum, value) => sum + value, 0)];
  }));
  const counted = known.reduce((sum, [, value]) => sum + (value.requests ?? 0), 0);
  if (known.length !== entries.length || Object.values(remainder).some((value) => Number.isNaN(value) || value < 0)) {
    return { [UNATTRIBUTED]: entry(requestCount, { ...total }) };
  }
  if (Object.values(remainder).every((value) => value === null || value === 0)) return Object.fromEntries(known);
  const requests = Number.isSafeInteger(requestCount) ? Math.max(0, requestCount - counted) : null;
  return sorted([...known, [UNATTRIBUTED, entry(requests, remainder)]]);
}

// Exactness: for every counter the scope total reports, each entry reports it too and the entries sum to it.
export function assertExactModelUsage(total, modelUsage) {
  if (!modelUsage || !total) return;
  const values = Object.values(modelUsage);
  for (const name of metricNames) {
    if (!Number.isSafeInteger(total[name])) continue;
    const parts = values.map(({ usage }) => usage?.[name]);
    if (parts.some((value) => !Number.isSafeInteger(value))
      || parts.reduce((sum, value) => sum + value, 0) !== total[name]) {
      throw Error('Per-model usage differs from the scope total.');
    }
  }
}

// The model that served most tokens, used only to place a prompt's count in one model cohort.
// Ties go to the label that sorts first so the choice is deterministic; "unattributed" never wins over a model.
export function dominantModel(modelUsage) {
  const ranked = Object.entries(modelUsage ?? {}).filter(([key]) => key !== UNATTRIBUTED)
    .map(([key, value]) => [key, count(value.usage?.total_tokens) ?? -1, value.requests ?? 0])
    .sort((a, b) => b[1] - a[1] || b[2] - a[2] || (a[0] < b[0] ? -1 : 1));
  return ranked[0]?.[0] ?? null;
}

// Per-model usage of one stream in an agent trace: the requests the stream owns, keyed by the
// served model (or the reported model where the provider reports no served model).
export function modelUsageFromTrace(trace, ownerSpanId, usageOf = (event) => event.usage) {
  const spans = new Map(trace.spans.map((span) => [span.id, span]));
  const requests = trace.usage_events.filter((event) => event.owner_span_id === ownerSpanId).map((event) => {
    const runtime = spans.get(event.request_span_id)?.runtime;
    return { model: runtime?.served_model ?? runtime?.reported_model ?? null, usage: usageOf(event) };
  });
  return modelUsageFromRequests(requests);
}
