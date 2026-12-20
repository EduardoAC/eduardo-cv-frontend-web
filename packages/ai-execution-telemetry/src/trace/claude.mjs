// Claude Code agent trace adapter, the counterpart of the host's Codex receipt adapter. It turns one parsed
// Claude Code prompt (its own responses, tools and subagents) into the shared trace contract: prompt,
// agent, skill, tool and model_request spans, and one usage event per deduplicated message ID.
// No filesystem access. Only opaque identifiers, timings, model labels and counters are emitted.
import { createHash } from 'node:crypto';
// The trace contract version these traces follow; the host that reconciles them pins the same value.
export const TRACE_VERSION = '1.0.0';

const label = (value) => typeof value === 'string' && /^[\w.:-]{1,180}$/.test(value) ? value : null;
const sha = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const requestSpanId = (session, message) => sha(['claude-code', session, 'request', message]);
const nativeFields = ['input_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens', 'output_tokens'];
const canonicalFields = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'uncached_input_tokens',
  'output_tokens', 'reasoning_output_tokens', 'total_tokens'];

export function claudeRuntime(response, fallback = {}) {
  const served = label(response?.model);
  return { provider: 'anthropic', configured_model: label(response?.requestedModel ?? fallback.configuredModel),
    served_model: served, reported_model: served, effort: label(response?.effort ?? fallback.effort) };
}

// Native Anthropic counters exactly as reported. Thinking appears only where the response reports it.
export function rawCounters(raw) {
  const value = (number) => Number.isSafeInteger(number) && number >= 0 ? number : null;
  const counters = Object.fromEntries(nativeFields.map((name) => [name, value(raw?.[name])]));
  const thinking = value(raw?.output_tokens_details?.thinking_tokens);
  if (thinking !== null) counters.thinking_tokens = thinking;
  return counters;
}

function coverage(status, reference) {
  return status === 'complete' || status === 'empty'
    ? { status, evidence_ref: reference } : { status, reason: reference };
}

const toolStatus = { completed: 'completed', failed: 'failed', open: 'open' };
const streamStatus = { completed: 'completed', interrupted: 'interrupted', failed: 'failed', open: 'open' };

// input: { id, session, started, finished, cutoff, outcome, configuredModel, effort, responses, tools, agents }
// responses: [{ id, model, requestedModel, effort, at, usage, raw }]; tools: [{ id, kind, capability, started,
// finished, outcome }]; agents: [{ id, capability, started, finished, outcome, responses, tools }].
export function traceFromClaudePrompt(input) {
  const spans = [];
  const usage_events = [];
  const scopes = [];
  const span = (attributes) => ({
    trace_id: input.id, attempt: 1, retry_of: null, capability: null, runtime: null,
    evidence_ref: null, started_at: null, finished_at: null, status: 'unknown', ...attributes,
  });
  const streams = [{ ...input, kind: 'prompt', parent: null, capability: null },
    ...input.agents.map((agent) => ({ ...agent, kind: 'agent', parent: input.id }))];
  for (const stream of streams) {
    const terminal = stream.finished && stream.outcome !== 'open' && stream.outcome !== 'stop_observed';
    spans.push(span({
      id: stream.id, parent_id: stream.parent, kind: stream.kind,
      started_at: stream.started ?? null, finished_at: terminal ? stream.finished : null,
      status: streamStatus[stream.outcome] ?? 'unknown',
      capability: stream.capability ? { id: stream.capability, version: null } : null,
      runtime: claudeRuntime(stream.responses[0], input), evidence_ref: stream.id,
      coverage: terminal ? coverage('complete', stream.id)
        : coverage(stream.responses.length ? 'partial' : 'unavailable', stream.kind + '_not_terminal'),
    }));
    scopes.push({ id: stream.id, stream_span_id: stream.id, evidence_ref: stream.id,
      started_at: stream.started ?? null, cutoff: stream.kind === 'prompt' ? stream.cutoff ?? null : stream.finished ?? null });
    for (const tool of stream.tools) {
      spans.push(span({
        id: tool.id, parent_id: stream.id, kind: tool.kind === 'skill' ? 'skill' : 'tool',
        started_at: tool.started ?? null, finished_at: tool.finished ?? null,
        status: toolStatus[tool.outcome] ?? 'unknown',
        capability: label(tool.capability) ? { id: tool.capability, version: null } : null, evidence_ref: tool.id,
        coverage: coverage('unavailable', 'claude_tool_request_ownership_unavailable'),
      }));
    }
    for (const response of stream.responses) {
      const id = requestSpanId(input.session, response.id);
      spans.push(span({
        id, parent_id: stream.id, kind: 'model_request', finished_at: response.at ?? null, status: 'completed',
        runtime: claudeRuntime(response, input), evidence_ref: id,
        coverage: response.at ? coverage('empty', id) : coverage('partial', 'native_response_timestamp_unavailable'),
      }));
      const usage = Object.fromEntries(canonicalFields.map((name) => [name, response.usage?.[name] ?? null]));
      usage_events.push({
        identity: { kind: 'provider_request', value: id }, provider: 'anthropic',
        scope_id: stream.id, request_span_id: id, owner_span_id: stream.id,
        counter_semantics: 'anthropic.messages.v1', evidence_ref: id,
        observed_at: response.at ?? null, method: 'native_measured', associated_span_ids: [],
        raw_counters: rawCounters(response.raw), usage,
        // Anthropic reports thinking only on some responses. An unreported counter stays null and is not
        // treated as a missing measurement of the other counters.
        ...(usage.reasoning_output_tokens === null ? { unreported_counters: ['reasoning_output_tokens'] } : {}),
      });
    }
  }
  return {
    schema_version: TRACE_VERSION, id: input.id, root_span_id: input.id, prompt_id: input.id,
    session_ref: null, task_ref: null, spans, usage_events, scopes,
    // Subagent transcripts are separate files linked by their spawning tool call, not by a provider
    // inclusion receipt, so cross-stream totals stay unverified.
    boundary: { status: 'unverified', reason: 'claude_subagent_inclusion_unverified' },
  };
}
