// Codex rollout adapter: one rollout file is one thread, one context chain. Turns are prompts; requests are the
// native per-request usage records (deduplicated by response id). Tool calls are attributed by name, call id and
// output size. Readable tool arguments are matched in memory against the telemetry rules and dropped: only the
// boolean tags telemetry and telemetryWork are kept, never argument text. Arguments the rollout does not show in
// clear are encrypted (tags.arguments = 'encrypted'; self-cost coverage partial, reason arguments_encrypted).
// Sizes are estimates: messages by their text, tool outputs as Codex keeps them in context (see outputTokens).
// Pure: rows in, nodes and normalised requests out (contract facts/v1 via the context engine).
import { snapshotFromText } from '../attribution/instructions.mjs';
import { isTelemetryTool, isTelemetryWork } from '../self-cost.mjs';
import { estimateTokens } from './claude-code.mjs';
import { markerShown, phaseSignal, skillNodeTags, skillSignal, skillWindowTags } from './signals.mjs';

export const codexAdapterVersion = 'codex/5';
export const codexIds = (thread) => {
  const workflow = `codex:${thread}`;
  return { workflow, prompt: (turn) => `${workflow}:${turn}`, agent: (prompt) => `${prompt}/main`,
    request: (response) => `${workflow}/r:${response}`, tool: (call) => `${workflow}/t:${call}` };
};

const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : null);
const bytes = (value) => (typeof value === 'string' ? Buffer.byteLength(value) : value == null ? 0 : Buffer.byteLength(JSON.stringify(value)));
const textOf = (content) => (Array.isArray(content) ? content.filter((part) => typeof part?.text === 'string').map((part) => part.text).join('\n') : typeof content === 'string' ? content : '');
const toolName = (p) => [p.namespace, p.name].filter((part) => typeof part === 'string' && /^[\w.:-]{1,80}$/.test(part)).join('/') || 'unknown';
const calls = new Set(['function_call', 'custom_tool_call', 'local_shell_call', 'web_search_call']);
const results = new Set(['function_call_output', 'custom_tool_call_output', 'local_shell_call_output']);

// Telemetry rules name tools by their shell and edit roles; Codex tools that play them match those rules.
const roles = { exec: 'Bash', exec_command: 'Bash', shell: 'Bash', shell_command: 'Bash', local_shell: 'Bash', container_exec: 'Bash', apply_patch: 'Edit' };
const patchFiles = /\*\*\* (?:Add|Update|Delete) File: ([^\n"\\]+)/g;

// A call's arguments as the object they encode, in memory only; null when unreadable (encrypted). Readable: a string
// or an object (local shell: its action). An argv array matches as the command line it runs.
function readableInput(p) {
  const raw = p.type === 'local_shell_call' ? p.action : p.arguments ?? p.input;
  if (raw === null || (typeof raw !== 'string' && typeof raw !== 'object')) return null;
  let input = raw;
  if (typeof raw === 'string') { try { input = JSON.parse(raw); } catch { input = { input: raw }; } }
  if (Array.isArray(input?.command)) input = { ...input, command: input.command.join(' ') };
  return input;
}

// The phase a call opens (by its role, then its own name), or null.
export function callPhase(rules, name, p) {
  const input = readableInput(p);
  if (input === null) return null;
  const role = roles[name] ?? name;
  return phaseSignal(rules, role, input) ?? (role !== name ? phaseSignal(rules, name, input) : null);
}

// The skill-load signal of a call (by its role, then its own name), or null.
export function callSkill(rules, name, p) {
  const input = readableInput(p);
  if (input === null) return null;
  const role = roles[name] ?? name;
  return skillSignal(rules, role, input) ?? (role !== name ? skillSignal(rules, name, input) : null);
}

// Tags from a call's arguments, read in memory only.
export function argumentTags(rules, name, p) {
  const raw = p.type === 'local_shell_call' ? p.action : p.arguments ?? p.input;
  const input = readableInput(p);
  if (input === null) return { arguments: 'encrypted' };
  const role = roles[name] ?? name;
  const text = typeof raw === 'string' ? raw : JSON.stringify(raw);
  const tags = {};
  if (isTelemetryTool(rules, role, input) || (role !== name && isTelemetryTool(rules, name, input))) tags.telemetry = true;
  const edited = [...text.matchAll(patchFiles)].map(([, file]) => file.trim());
  if (isTelemetryWork(rules, 'Edit', input) || edited.some((file) => rules.workPaths.some((regex) => regex.test(file)))) tags.telemetryWork = true;
  return tags;
}

// Message parts: text by the prose estimate; an encrypted part as the plaintext its base64 ciphertext holds
// (3/4 of its length, estimate).
export const messageTokens = (content, rules) => estimateTokens(textOf(content)) + (Array.isArray(content) ? content.reduce((sum, part) =>
  sum + (typeof part?.encrypted_content === 'string' ? Math.ceil(part.encrypted_content.length * 0.75 / rules.bytesPerToken.prose) : 0), 0) : 0);

// A tool output as Codex keeps it in context. The rollout records the output before Codex truncates it for the
// model, except where the output itself shows Codex's truncation (its markers): that text is what the model saw.
// Otherwise the documented rule, an estimate: Codex keeps at most 10,000 tokens of an output, with a 1.2
// serialisation budget, so outputTokenCap = 12,000 estimated tokens. Images count by size, as in Claude Code.
export const outputTokenCap = 12_000;
const truncatedMarker = /…\d+ (?:tokens|chars|bytes) truncated…|^Total output lines: \d+|Warning: truncated output/m;
export function outputTokens(output, rules, { cap = outputTokenCap } = {}) {
  const parts = Array.isArray(output) ? output : [{ type: 'input_text', text: typeof output === 'string' ? output : output == null ? '' : JSON.stringify(output) }];
  const text = parts.filter((part) => typeof part?.text === 'string').map((part) => part.text).join('\n');
  const images = parts.filter((part) => part?.type === 'input_image')
    .reduce((sum, part) => sum + Math.ceil(bytes(part.image_url) / rules.bytesPerToken.image), 0);
  const raw = Math.ceil(Buffer.byteLength(text) / rules.bytesPerToken.toolResult);
  const truncation = truncatedMarker.test(text) ? 'rollout' : raw > cap ? 'rule' : null;
  return { tokens: (truncation === 'rule' ? cap : raw) + images, truncation };
}

// Native classes from a usage record: cached input is a subset of input; writes are reported without a TTL.
export function codexUsage(usage) {
  const input = count(usage?.input_tokens);
  const read = count(usage?.cached_input_tokens) ?? 0;
  const write = count(usage?.cache_write_input_tokens) ?? 0;
  const output = count(usage?.output_tokens);
  if (input === null || output === null || input - read - write < 0) return null;
  return { read, write, write1h: 0, write5m: 0, uncached: input - read - write, output, reasoning: count(usage?.reasoning_output_tokens) };
}

// The AGENTS.md text Codex injects, under its own marker; the telemetry rules apply to it alone, never to prompts,
// skill lists or other messages that mention the same words.
// Messages the client injects as user-role context (environment, instructions, skills): XML-like tags, never the owner's words.
const injected = /^\s*<[a-z_]+[\s>]/i;
const agentsSection = (text) => {
  const start = text.indexOf('# AGENTS.md instructions for');
  if (start < 0) return '';
  const end = text.indexOf('</INSTRUCTIONS>', start);
  return text.slice(start, end < 0 ? undefined : end);
};

// Codex shows the always-loaded instructions (AGENTS.md) as a message in the rollout, so the telemetry lines are
// carved out of that message into the @instructions:telemetry bucket, and each prompt's instruction snapshot is
// the lines the thread last showed (matched in memory; no text leaves the adapter).
export function codexRollout(rows, { rules }) {
  const meta = rows.find((r) => r.type === 'session_meta')?.payload ?? {};
  const thread = typeof meta.id === 'string' ? meta.id : null;
  if (!thread || !/^[\w-]{1,80}$/.test(thread)) throw Error('Rollout without a valid session id');
  const ids = codexIds(thread);
  const parent = typeof meta.parent_thread_id === 'string' ? meta.parent_thread_id : null;
  const tokens = (n, kind) => Math.ceil(n / (kind === 'tool_result' ? rules.bytesPerToken.toolResult : rules.bytesPerToken.prose));
  const nodes = [];
  const created = new Set();
  const instructions = new Map();
  let shown = snapshotFromText(rules, 'codex', '');
  let current = null;
  const byId = new Map();
  const node = (n) => { if (!created.has(n.id)) { created.add(n.id); nodes.push(n); byId.set(n.id, n); } };
  // Skill loads: a call with a skill-load signal is a skill node, at once or once its result shows the loader's
  // marker (the command's completion event, as the host's own skill evidence reads it, or the call's output).
  // Later calls of the same turn carry the skill as an approximate window.
  const pendingSkills = new Map();
  const activeSkill = new Map();
  // Phases: a marker call is a phase node, its attempt counted per prompt; later calls of the turn carry the phase.
  const activePhase = new Map();
  const attempts = new Map();
  const confirmSkill = (callId) => {
    const pending = pendingSkills.get(callId);
    const tool = byId.get(ids.tool(callId));
    pendingSkills.delete(callId);
    if (!pending || !tool) return;
    Object.assign(tool, { kind: 'skill', tags: { ...pending.tags, ...skillNodeTags(pending.skill) } });
    activeSkill.set(pending.prompt, pending.skill);
  };
  const first = rows.find((r) => typeof r.timestamp === 'string')?.timestamp ?? null;
  node({ id: ids.workflow, parent: null, kind: 'workflow', client: 'codex', provider: 'openai', started: first,
    tags: parent ? { parentWorkflow: codexIds(parent).workflow, agentType: typeof meta.agent_role === 'string' ? meta.agent_role : 'subagent' } : {} });
  const promptOf = (turn, at) => {
    const prompt = ids.prompt(turn);
    current = prompt;
    if (!instructions.has(prompt)) instructions.set(prompt, shown);
    node({ id: prompt, parent: ids.workflow, kind: 'prompt', client: 'codex', provider: 'openai', started: at });
    node({ id: ids.agent(prompt), parent: prompt, kind: 'agent', tags: { agentType: parent ? 'subagent' : 'main' }, started: at });
    return prompt;
  };
  const requests = [];
  const seen = new Set();
  const requested = new Set();
  let turn = null;
  let window = { added: [], output: [], compaction: false };
  let n = 0;
  for (const row of rows) {
    const { type, payload: p = {}, timestamp: at = null } = row;
    if (type === 'event_msg' && p.type === 'task_started' && typeof p.turn_id === 'string') { turn = p.turn_id; promptOf(turn, at); continue; }
    if (type === 'turn_context' && typeof p.turn_id === 'string') { turn = p.turn_id; continue; }
    if (type === 'compacted' || (type === 'response_item' && p.type === 'compaction')) { window.compaction = true; continue; }
    if (type === 'event_msg' && p.type === 'item_completed' && p.item?.type === 'CommandExecution' && p.item.status === 'completed'
      && p.item.exit_code === 0 && typeof p.item.aggregated_output === 'string' && pendingSkills.size) {
      // By the item's call id, else the earliest pending load of the skill its command names.
      const named = callSkill(rules, 'exec', { type: 'function_call', arguments: { command: p.item.command } })?.skill;
      const callId = pendingSkills.has(p.item.id) ? p.item.id : [...pendingSkills].find(([, entry]) => entry.skill === named)?.[0];
      if (callId && markerShown(p.item.aggregated_output, pendingSkills.get(callId).marker)) confirmSkill(callId);
      continue;
    }
    if (type === 'response_item') {
      const key = `i${n++}`;
      const prompt = turn ? promptOf(turn, at) : null;
      const agent = prompt ? ids.agent(prompt) : null;
      if (p.type === 'message' && p.role === 'assistant') {
        window.output.push({ key, kind: 'text', origin: agent, tokens: estimateTokens(textOf(p.content)), entersContext: true });
      } else if (p.type === 'message') {
        const user = p.role === 'user';
        const text = textOf(p.content);
        const section = agentsSection(text);
        // The owner's own prompt (not the injected AGENTS.md or a tagged context message) is matched in memory only.
        if (user && prompt && !section && !injected.test(text) && rules.telemetryWorkPrompts?.some((regex) => regex.test(text))) requested.add(prompt);
        const lines = section ? rules.instructions.filter((rule) => rule.clients.includes('codex')).flatMap((rule) => section.split('\n').filter((line) => rule.regex.test(line))) : [];
        const carved = lines.length ? Math.min(estimateTokens(text), estimateTokens(lines.join('\n'))) : 0;
        const kind = user ? 'user' : 'instructions';
        window.added.push({ key, kind, origin: user ? prompt : null, tokens: estimateTokens(text) - carved });
        if (carved) {
          window.added.push({ key: `${key}#telemetry`, kind: 'instructions', group: kind, origin: `${ids.workflow}/@instructions:telemetry`, tokens: carved });
          shown = snapshotFromText(rules, 'codex', section);
          if (current) instructions.set(current, shown);
        }
      } else if (p.type === 'reasoning') {
        const summary = textOf(p.summary);
        window.output.push({ key, kind: 'thinking', origin: agent, tokens: estimateTokens(summary), redacted: !!p.encrypted_content && !summary, entersContext: true });
      } else if (calls.has(p.type) && typeof p.call_id === 'string') {
        const tool = agent ? ids.tool(p.call_id) : null;
        // The arguments are matched in memory and dropped: only boolean tags (and a loaded skill's name) reach the nodes.
        if (tool) {
          const name = toolName(p);
          const tags = { tool: name, ...argumentTags(rules, name, p) };
          const phase = callPhase(rules, name, p);
          const signal = phase ? null : callSkill(rules, name, p);
          if (phase) {
            const counts = attempts.get(prompt) ?? attempts.set(prompt, {}).get(prompt);
            counts[phase] = (counts[phase] ?? 0) + 1;
            activePhase.set(prompt, { phase, attempt: counts[phase] });
            // A marker inside a skill's window stays in it.
            const skill = activeSkill.get(prompt);
            node({ id: tool, parent: agent, kind: 'phase', started: at, tags: { ...tags, ...(skill ? skillWindowTags(skill) : {}), phase, attempt: counts[phase] } });
          } else if (signal && !signal.marker) {
            if (activePhase.get(prompt)) Object.assign(tags, { ...activePhase.get(prompt), phaseWindow: 'approximate' });
            node({ id: tool, parent: agent, kind: 'skill', started: at, tags: { ...tags, ...skillNodeTags(signal.skill) } });
            activeSkill.set(prompt, signal.skill);
          } else {
            if (activePhase.get(prompt)) Object.assign(tags, { ...activePhase.get(prompt), phaseWindow: 'approximate' });
            if (signal) pendingSkills.set(p.call_id, { ...signal, prompt, tags: { ...tags } });
            if (activeSkill.get(prompt)) Object.assign(tags, skillWindowTags(activeSkill.get(prompt)));
            node({ id: tool, parent: agent, kind: 'tool', started: at, tags });
          }
        }
        window.output.push({ key, kind: 'tool_use', origin: tool, tokens: tokens(bytes(p.arguments ?? p.input), 'tool_use'), entersContext: true });
      } else if (results.has(p.type) && typeof p.call_id === 'string') {
        const tool = ids.tool(p.call_id);
        window.added.push({ key, kind: 'tool_result', origin: created.has(tool) ? tool : agent ?? null, tokens: outputTokens(p.output, rules).tokens });
        const pending = pendingSkills.get(p.call_id);
        const text = typeof p.output === 'string' ? p.output : textOf(p.output);
        if (pending && markerShown(text, pending.marker, { anyLine: true })) confirmSkill(p.call_id);
      } else if (p.type === 'agent_message') {
        // A message from another agent: its text, not the JSON item around it; encrypted parts by ciphertext size.
        window.added.push({ key, kind: 'system', group: 'agent_message', origin: null, tokens: messageTokens(p.content, rules) });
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
      instructionTokens: 0,
      added: window.added.map((s) => ({ ...s, key: `${id}/${s.key}` })), removed: null, compaction: window.compaction,
      output: window.output.map((s) => ({ ...s, key: `${id}/${s.key}` })), order: null,
    });
    window = { added: [], output: [], compaction: false };
  }
  for (const prompt of requested) { const n = byId.get(prompt); if (n) n.tags = { ...n.tags, telemetryWork: 'requested' }; }
  return { thread, parent, ids, nodes, requests, instructions };
}
