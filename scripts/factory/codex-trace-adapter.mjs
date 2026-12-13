import { TRACE_VERSION } from './trace-accounting.mjs';
import { reconcileCanonical } from './canonical-accounting.mjs';

function codexRuntime(configured = null, served = null, effort = null) {
  return { provider: 'codex', configured_model: configured, served_model: served, effort };
}

function coverage(status, reference) {
  return status === 'complete' || status === 'empty'
    ? { status, evidence_ref: reference } : { status, reason: reference };
}

const nativeFields = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens',
  'reasoning_output_tokens', 'total_tokens'];

// Adapts the existing private receipt. No filesystem access, hook wiring, or receipt mutation.
export function traceFromCodexReceipt(execution, inclusionReceipt = null, { includeTools = true } = {}) {
  if (execution?.schema_version !== '1.0.0' || execution.source !== 'codex_rollout') {
    throw Error('Unsupported Codex prompt receipt.');
  }
  const canonical = reconcileCanonical(execution, inclusionReceipt);
  const streams = [execution, ...execution.delegates];
  const spans = [];
  const usage_events = [];
  const span = (attributes) => ({
    trace_id: execution.id, attempt: 1, retry_of: null, capability: null, runtime: null,
    evidence_ref: null, started_at: null, finished_at: null, status: 'unknown', ...attributes,
  });

  for (const stream of streams) {
    const own = canonical.get(stream.id).exclusive;
    spans.push(span({
      id: stream.id, parent_id: stream.parent_id, kind: stream === execution ? 'prompt' : 'agent',
      started_at: stream.started_at ?? null, finished_at: stream.finished_at ?? null,
      status: stream.outcome === 'stop_observed' ? 'unknown' : stream.outcome ?? 'unknown',
      runtime: codexRuntime(stream.configured_model, null, stream.configured_effort),
      evidence_ref: stream.id,
      coverage: own && stream.finished_at ? coverage('complete', stream.id)
        : coverage(stream.requests.length ? 'partial' : 'unavailable', 'legacy_stream_coverage'),
    }));
    for (const tool of includeTools ? stream.tools : []) {
      spans.push(span({
        id: tool.id, parent_id: stream.id, kind: 'tool',
        started_at: tool.started_at ?? null, finished_at: tool.finished_at ?? null,
        status: { completed: 'completed', failed: 'failed', declined: 'cancelled', inProgress: 'open' }[tool.outcome] ?? 'unknown',
        capability: tool.name ? { id: tool.name, version: null } : null, evidence_ref: tool.id,
        coverage: coverage('unavailable', 'legacy_tool_request_ownership_unverified'),
      }));
    }
    for (const request of stream.requests) {
      spans.push(span({
        id: request.id, parent_id: stream.id, kind: 'model_request',
        finished_at: request.observed_at ?? null, status: 'completed',
        runtime: codexRuntime(stream.configured_model, request.served_model, request.effort),
        evidence_ref: request.id, coverage: request.observed_at ? coverage('empty', request.id)
          : coverage('partial', 'legacy_request_timestamp_unavailable'),
      }));
      const raw_counters = Object.fromEntries(nativeFields.map((name) => [name, request.usage[name] ?? null]));
      usage_events.push({
        identity: { kind: 'stable_event', value: request.id }, provider: 'codex',
        scope_id: stream.id, request_span_id: request.id, owner_span_id: stream.id,
        counter_semantics: 'codex.prompt-receipt.v1', evidence_ref: request.id,
        observed_at: request.observed_at ?? null, method: 'native_measured', associated_span_ids: [],
        raw_counters, usage: raw_counters,
      });
    }
  }
  return {
    schema_version: TRACE_VERSION, id: execution.id, root_span_id: execution.id, prompt_id: execution.id,
    session_ref: null, task_ref: null, spans, usage_events,
    scopes: streams.map((stream) => ({ id: stream.id, stream_span_id: stream.id, evidence_ref: stream.id,
      started_at: stream.started_at ?? null, cutoff: stream.coverage.cutoff ?? null })),
    boundary: inclusionReceipt ? { status: 'verified', evidence_ref: inclusionReceipt.evidence_digest }
      : { status: 'unverified', reason: 'legacy_parent_inclusion_unverified' },
  };
}
