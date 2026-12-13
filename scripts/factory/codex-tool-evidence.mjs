import { createHash } from 'node:crypto';

const shell = 'CommandExecution';
const mcp = 'McpToolCall';
export const toolItems = new Map([
  [shell, 'shell'], [mcp, 'mcp'], ['DynamicToolCall', 'dynamic'],
  ['FileChange', 'edit'], ['WebSearch', 'search'], ['CollabAgentToolCall', 'delegation'],
]);
const statusLabels = new Map([['completed', 'completed'], ['failed', 'failed'], ['declined', 'cancelled'],
  ['inProgress', 'open'], ['interrupted', 'interrupted'], ['cancelled', 'cancelled']]);
const count = (value) => Number.isSafeInteger(value) && value >= 0;

function bytes(value) {
  if (typeof value === 'string') return Buffer.byteLength(value);
  if (value !== null && typeof value === 'object') return Buffer.byteLength(JSON.stringify(value));
  return null;
}

function duration(value) {
  if (!count(value?.secs) || !count(value.nanos) || value.nanos >= 1e9 || !count(value.secs * 1000)) return null;
  const milliseconds = value.secs * 1000 + value.nanos / 1e6;
  return milliseconds <= Number.MAX_SAFE_INTEGER ? milliseconds : null;
}

function payload(item, terminal) {
  if (item.type === shell) {
    const args = Array.isArray(item.command) ? bytes(item.command) : null;
    const result = terminal && typeof item.aggregated_output === 'string' ? bytes(item.aggregated_output) : null;
    return { arguments_bytes: args, result_bytes: result,
      arguments_basis: args === null ? null : 'recorded_command_array_json_utf8',
      result_basis: result === null ? null : 'recorded_output_utf8' };
  }
  if (item.type === mcp) {
    const args = bytes(item.arguments);
    const result = terminal ? bytes(item.result) : null;
    return { arguments_bytes: args, result_bytes: result,
      arguments_basis: args === null ? null : typeof item.arguments === 'string' ? 'recorded_arguments_utf8' : 'recorded_arguments_json_utf8',
      result_basis: result === null ? null : typeof item.result === 'string' ? 'recorded_result_utf8' : 'recorded_result_json_utf8' };
  }
  return null;
}

function instant(value) {
  return count(value) && value <= 8.64e15 ? new Date(value).toISOString() : null;
}

function mergeFacts(state, facts) {
  for (const [key, value] of Object.entries(facts)) {
    if (value === null) continue;
    if (state[key] === undefined) state[key] = value;
    else if (JSON.stringify(state[key]) !== JSON.stringify(value)) state.conflict = true;
  }
}

export function codexToolObservations(records, session, attemptId) {
  const tools = new Map();
  for (const row of records) {
    const p = row.payload;
    const item = p?.item;
    const category = toolItems.get(item?.type);
    if (row.type !== 'event_msg' || !category || p.thread_id !== session || typeof item.id !== 'string'
      || !['item_started', 'item_completed'].includes(p.type)) continue;
    const id = createHash('sha256').update(JSON.stringify([attemptId, 'tool', item.id])).digest('hex');
    const state = tools.get(id) ?? { terminal: false, conflict: false };
    const terminal = p.type === 'item_completed';
    mergeFacts(state, { category, start: instant(p.started_at_ms), ...payload(item, terminal) });
    if (terminal) {
      state.terminal = true;
      const failedShell = item.type === shell && Number.isInteger(item.exit_code) && item.exit_code !== 0;
      const status = item.status === 'completed' && failedShell ? 'failed' : statusLabels.get(item.status) ?? null;
      mergeFacts(state, { finish: instant(p.completed_at_ms), status, duration: duration(item.duration) });
    }
    tools.set(id, state);
  }
  return new Map([...tools].map(([id, state]) => {
    const { start = null, finish = null, category } = state;
    const inverted = start !== null && finish !== null && start > finish;
    if (state.conflict || inverted) {
      return [id, { category: state.conflict ? 'unknown' : category, status: 'unknown',
        started_at: null, finished_at: null, elapsed_ms: null, native_duration_ms: null, payload_footprint: null,
        lifecycle_reason: state.conflict ? 'conflicting_native_tool_records' : 'contradictory_native_tool_timing' }];
    }
    const footprint = state.arguments_bytes === undefined && state.result_bytes === undefined ? null : {
      arguments_bytes: state.arguments_bytes ?? null, result_bytes: state.result_bytes ?? null,
      arguments_basis: state.arguments_basis ?? null, result_basis: state.result_basis ?? null,
    };
    return [id, { category, status: state.terminal ? state.status ?? 'unknown' : 'open', started_at: start,
      finished_at: finish, elapsed_ms: start && finish ? Date.parse(finish) - Date.parse(start) : null,
      native_duration_ms: state.duration ?? null, payload_footprint: footprint, lifecycle_reason: null }];
  }));
}
