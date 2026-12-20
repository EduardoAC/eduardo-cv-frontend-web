// Codex rollout adapter: one rollout file is one thread, one context chain. Turns are prompts; requests are the
// native per-request usage records (deduplicated by response id). Tool calls are attributed by name, call id and
// output size. Tool arguments are never read: they are treated as encrypted, so the telemetry tag of a command
// is unknown (tags.arguments = 'encrypted'; self-cost coverage partial, reason arguments_encrypted).
// Pure: rows in, nodes and normalised requests out (contract facts/v1 via the context engine).
import { estimateTokens } from './claude-code.mjs';

export const codexAdapterVersion = 'codex/1';
export const codexIds = (thread) => {
  const workflow = `codex:${thread}`;
  return { workflow, prompt: (turn) => `${workflow}:${turn}`, agent: (prompt) => `${prompt}/main`,
    request: (response) => `${workflow}/r:${response}`, tool: (call) => `${workflow}/t:${call}` };
};

const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : null);
const bytes = (value) => (typeof value === 'string' ? Buffer.byteLength(value) : value == null ? 0 : Buffer.byteLength(JSON.stringify(value)));
const textOf = (content) => (Array.isArray(content) ? content.map((part) => part?.text ?? '').join('\n') : typeof content === 'string' ? content : '');
const toolName = (p) => [p.namespace, p.name].filter((part) => typeof part === 'string' && /^[\w.:-]{1,80}$/.test(part)).join('/') || 'unknown';
const calls = new Set(['function_call', 'custom_tool_call', 'local_shell_call', 'web_search_call']);
const results = new Set(['function_call_output', 'custom_tool_call_output', 'local_shell_call_output']);

// Native classes from a usage record: cached input is a subset of input; writes are reported without a TTL.
export function codexUsage(usage) {
  const input = count(usage?.input_tokens);
  const read = count(usage?.cached_input_tokens) ?? 0;
  const write = count(usage?.cache_write_input_tokens) ?? 0;
  const output = count(usage?.output_tokens);
  if (input === null || output === null || input - read - write < 0) return null;
  return { read, write, write1h: 0, write5m: 0, uncached: input - read - write, output, reasoning: count(usage?.reasoning_output_tokens) };
}

export function codexRollout(rows, { rules, instructionTokens = 0 }) {
  const meta = rows.find((r) => r.type === 'session_meta')?.payload ?? {};
  const thread = typeof meta.id === 'string' ? meta.id : null;
  if (!thread || !/^[\w-]{1,80}$/.test(thread)) throw Error('Rollout without a valid session id');
  const ids = codexIds(thread);
  const parent = typeof meta.parent_thread_id === 'string' ? meta.parent_thread_id : null;
  const tokens = (n, kind) => Math.ceil(n / (kind === 'tool_result' ? rules.bytesPerToken.toolResult : rules.bytesPerToken.prose));
  const nodes = [];
  const created = new Set();
  const node = (n) => { if (!created.has(n.id)) { created.add(n.id); nodes.push(n); } };
  const first = rows.find((r) => typeof r.timestamp === 'string')?.timestamp ?? null;
  node({ id: ids.workflow, parent: null, kind: 'workflow', client: 'codex', provider: 'openai', started: first,
    tags: parent ? { parentWorkflow: codexIds(parent).workflow, agentType: typeof meta.agent_role === 'string' ? meta.agent_role : 'subagent' } : {} });
  const promptOf = (turn, at) => {
    const prompt = ids.prompt(turn);
    node({ id: prompt, parent: ids.workflow, kind: 'prompt', client: 'codex', provider: 'openai', started: at });
    node({ id: ids.agent(prompt), parent: prompt, kind: 'agent', tags: { agentType: parent ? 'subagent' : 'main' }, started: at });
    return prompt;
  };
  const requests = [];
  const seen = new Set();
  let turn = null;
  let window = { added: [], output: [], compaction: false };
  let n = 0;
  for (const row of rows) {
    const { type, payload: p = {}, timestamp: at = null } = row;
    if (type === 'event_msg' && p.type === 'task_started' && typeof p.turn_id === 'string') { turn = p.turn_id; promptOf(turn, at); continue; }
    if (type === 'turn_context' && typeof p.turn_id === 'string') { turn = p.turn_id; continue; }
    if (type === 'compacted' || (type === 'response_item' && p.type === 'compaction')) { window.compaction = true; continue; }
    if (type === 'response_item') {
      const key = `i${n++}`;
      const prompt = turn ? promptOf(turn, at) : null;
      const agent = prompt ? ids.agent(prompt) : null;
      if (p.type === 'message' && p.role === 'assistant') {
        window.output.push({ key, kind: 'text', origin: agent, tokens: estimateTokens(textOf(p.content)), entersContext: true });
      } else if (p.type === 'message') {
        const user = p.role === 'user';
        window.added.push({ key, kind: user ? 'user' : 'instructions', origin: user ? prompt : null, tokens: estimateTokens(textOf(p.content)) });
      } else if (p.type === 'reasoning') {
        const summary = textOf(p.summary);
        window.output.push({ key, kind: 'thinking', origin: agent, tokens: estimateTokens(summary), redacted: !!p.encrypted_content && !summary, entersContext: true });
      } else if (calls.has(p.type) && typeof p.call_id === 'string') {
        const tool = agent ? ids.tool(p.call_id) : null;
        if (tool) node({ id: tool, parent: agent, kind: 'tool', started: at, tags: { tool: toolName(p), arguments: 'encrypted' } });
        // Size only: the arguments are never parsed or matched.
        window.output.push({ key, kind: 'tool_use', origin: tool, tokens: tokens(bytes(p.arguments ?? p.input), 'tool_use'), entersContext: true });
      } else if (results.has(p.type) && typeof p.call_id === 'string') {
        const tool = ids.tool(p.call_id);
        window.added.push({ key, kind: 'tool_result', origin: created.has(tool) ? tool : agent ?? null, tokens: tokens(bytes(p.output), 'tool_result') });
      } else {
        window.added.push({ key, kind: 'system', origin: null, tokens: tokens(bytes(p), 'system') });
      }
      continue;
    }
    if (type !== 'token_usage_record' || p.thread_id !== thread || typeof p.response_id !== 'string' || seen.has(p.response_id)) continue;
    seen.add(p.response_id);
    const native = codexUsage(p.usage);
    const recordTurn = typeof p.turn_id === 'string' ? p.turn_id : turn;
    if (!native || !recordTurn) { window = { added: [], output: [], compaction: false }; continue; }
    const prompt = promptOf(recordTurn, at);
    const agent = ids.agent(prompt);
    const id = ids.request(p.response_id);
    node({ id, parent: agent, kind: 'request', client: 'codex', provider: 'openai', model: typeof p.model === 'string' ? p.model : null, started: at });
    requests.push({
      id, prompt, scope: agent, bucketScope: ids.workflow, at, native, ttlReported: false, allocatable: true, exact: false,
      reasoningReason: native.reasoning === null ? 'reasoning_not_reported' : null,
      instructionTokens: requests.length || parent ? 0 : instructionTokens,
      added: window.added.map((s) => ({ ...s, key: `${id}/${s.key}` })), removed: null, compaction: window.compaction,
      output: window.output.map((s) => ({ ...s, key: `${id}/${s.key}` })), order: null,
    });
    window = { added: [], output: [], compaction: false };
  }
  return { thread, parent, ids, nodes, requests };
}
