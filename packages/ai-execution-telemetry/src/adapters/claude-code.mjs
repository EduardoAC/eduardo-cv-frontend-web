// Claude Code transcripts (JSONL): rows, prompt ownership and per-response native usage.
// A response belongs to the prompt of the nearest user row with a promptId up its parentUuid chain, after harness
// turns are folded into the owner's prompt (claude-turns.mjs).
// Streamed rows repeat a message id; the usage with the largest total wins.
import { foldedPrompt, foldRow, newFold } from './claude-turns.mjs';
import { markerShown, phaseSignal, skillNodeTags, skillSignal, skillWindowTags } from './signals.mjs';

export function parseRows(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); } catch { /* a partial last line is read next time */ }
  }
  return rows;
}

const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;

// Native Anthropic usage as token classes. input = uncached + cache_read + cache_write.
export function anthropicUsage(raw) {
  const uncached = count(raw?.input_tokens);
  const output = count(raw?.output_tokens);
  if (uncached === null || output === null) return null;
  const cacheRead = count(raw?.cache_read_input_tokens) ?? 0;
  const cacheWrite = count(raw?.cache_creation_input_tokens) ?? 0;
  const write1h = count(raw?.cache_creation?.ephemeral_1h_input_tokens);
  const write5m = count(raw?.cache_creation?.ephemeral_5m_input_tokens);
  return { input: uncached + cacheRead + cacheWrite, uncached, cacheRead, cacheWrite, output,
    write1h: write1h ?? 0, ttlReported: write1h !== null || write5m !== null, total: uncached + cacheRead + cacheWrite + output };
}

export function parseClaudeTranscript(text) {
  const rows = parseRows(text);
  const byUuid = new Map(rows.filter((row) => typeof row.uuid === 'string').map((row) => [row.uuid, row]));
  const owner = new Map();
  const fold = newFold();
  const promptOf = (row) => {
    const trail = [];
    let current = row;
    for (let hops = 0; current && hops < 10_000; hops++) {
      if (owner.has(current.uuid)) { const found = owner.get(current.uuid); trail.forEach((id) => owner.set(id, found)); return found; }
      if (current.type === 'user' && typeof current.promptId === 'string') {
        const found = foldedPrompt(fold, current.promptId);
        trail.forEach((id) => owner.set(id, found)); owner.set(current.uuid, found); return found;
      }
      trail.push(current.uuid);
      current = byUuid.get(current.parentUuid);
    }
    return null;
  };
  const prompts = new Map();
  const promptFor = (id) => {
    if (!prompts.has(id)) prompts.set(id, { id, started: null, responses: new Map() });
    return prompts.get(id);
  };
  let session = null;
  for (const row of rows) {
    session ??= typeof row.sessionId === 'string' ? row.sessionId : null;
    const at = typeof row.timestamp === 'string' && Number.isFinite(Date.parse(row.timestamp)) ? new Date(row.timestamp).toISOString() : null;
    if (row.type === 'user' && typeof row.promptId === 'string') {
      const folded = foldRow(fold, row);
      const prompt = promptFor(folded.prompt);
      if (at && folded.own && (!prompt.started || at < prompt.started)) prompt.started = at;
      continue;
    }
    if (row.type !== 'assistant' || typeof row.message?.id !== 'string') continue;
    if (row.isApiErrorMessage || row.message.model === '<synthetic>') continue;
    const id = promptOf(row);
    if (!id) continue;
    const usage = anthropicUsage(row.message.usage);
    const responses = promptFor(id).responses;
    const known = responses.get(row.message.id);
    if (!known) responses.set(row.message.id, { id: row.message.id, model: row.message.model ?? null, at, usage });
    else if (usage && (!known.usage || usage.total > known.usage.total)) known.usage = usage;
  }
  return { session, rows, prompts, folded: new Map(Object.entries(fold.alias)) };
}

// Native reasoning: Anthropic reports thinking tokens in output_tokens_details when it reports them at all.
export const reasoningOf = (raw) => count(raw?.output_tokens_details?.thinking_tokens);

const bytes = (value) => Buffer.byteLength(typeof value === 'string' ? value : JSON.stringify(value ?? ''));

// Content-aware token estimate (estimator context/1): letter runs one token per 5 letters (at least one), digit
// runs one per 3 digits, each other symbol and each non-ASCII character one, whitespace runs with a line break
// one. Online calibration scales it per stream and kind; framing adds a fixed overhead per block.
export const blockOverhead = 8;

// Image tokens from the image header: about width x height / 750 after the provider's downscaling (long edge at
// most 1568 px, about 1.15 megapixels). Unknown formats fall back to the configured flat estimate.
export function imageTokens(block, fallback) {
  const data = typeof block?.source?.data === 'string' ? Buffer.from(block.source.data.slice(0, 87_384), 'base64') : null;
  let w = 0;
  let h = 0;
  if (data?.length > 24 && data.readUInt32BE(0) === 0x89504e47) { w = data.readUInt32BE(16); h = data.readUInt32BE(20); }
  else if (data?.length > 4 && data[0] === 0xff && data[1] === 0xd8) {
    for (let i = 2; i + 9 < data.length;) {
      if (data[i] !== 0xff) { i++; continue; }
      const marker = data[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) { h = data.readUInt16BE(i + 5); w = data.readUInt16BE(i + 7); break; }
      i += 2 + data.readUInt16BE(i + 2);
    }
  }
  if (!w || !h) return fallback;
  let scale = Math.min(1, 1568 / Math.max(w, h));
  scale = Math.min(scale, Math.sqrt(1_150_000 / (w * h * scale * scale)) * scale);
  return Math.ceil((w * scale) * (h * scale) / 750);
}
export function estimateTokens(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  let n = 0;
  for (const [run] of text.matchAll(/[A-Za-z]+|\d+|\s+|[^\sA-Za-z\d]/g)) {
    const c = run.charCodeAt(0);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) n += Math.ceil(run.length / 5);
    else if (c >= 48 && c <= 57) n += Math.ceil(run.length / 3);
    else if (c <= 32) n += run.includes('\n') ? 1 : 0;
    else n += 1;
  }
  return n;
}
const instructionAttachments = new Set(['instructions', 'nested_memory']);

// Incremental Claude Code stream: rows in, normalised requests out (see attribution/context.mjs). One stream per
// transcript file. State is plain JSON (ids, sizes and flags; never content), so a checkpoint can resume it.
//   ids: { workflow, agent(promptNode) -> agent node, prompt(nativeId) -> prompt node, request(msgId), tool(useId) }
//   spawn: for a subagent file, { prompt, agent, origin } (the prompt it belongs to, its agent node, its brief's origin)
export function claudeStream({ ids, spawn = null, rules, isTelemetryTool, isTelemetryWork = null, instructionTokens = 0, owned, state = null }) {
  const s = state ?? { ownerTail: {}, lastPrompt: spawn?.prompt ?? null, pending: [], dropThinking: false, compaction: false,
    open: null, skill: {}, firstSeen: {}, toolNames: {}, fold: newFold() };
  // A checkpoint written before folding resumes with an empty fold; the adapter version change re-indexes it.
  s.fold ??= newFold();
  const perToken = rules.bytesPerToken;
  const nodes = [];
  const requests = [];
  // Tool spans (ids and times only): a call starts at its tool_use row and ends at the row of its result.
  const ends = [];
  const created = new Set();
  const node = (n) => { if (!created.has(n.id)) { created.add(n.id); nodes.push(n); } };
  const byUuid = new Map();
  // The owner's prompt text is matched against the project's patterns in memory and dropped: only the boolean
  // outcome is kept (in the stream state, and as the prompt node's telemetryWork tag). A node upsert replaces
  // its tags, so every emission of a requested prompt carries the tag again.
  const requestedOf = (prompt) => s.requested?.[prompt] === true;
  const promptNode = (prompt, workflow, at) => {
    const tags = requestedOf(prompt) ? { telemetryWork: 'requested' } : undefined;
    if (!created.has(prompt)) { node({ id: prompt, parent: workflow, kind: 'prompt', client: 'claude-code', provider: 'anthropic', started: at, ...(tags && { tags }) }); return; }
    const existing = nodes.find((n) => n.id === prompt);
    if (existing && tags) existing.tags = tags;
  };
  const ownerText = (row) => {
    const content = row.message?.content;
    if (row.isMeta || row.isCompactSummary) return null;
    if (typeof content === 'string') return content;
    if (!Array.isArray(content) || content.some((block) => block?.type === 'tool_result')) return null;
    return content.filter((block) => block?.type === 'text' && typeof block.text === 'string').map((block) => block.text).join('\n');
  };
  const promptOf = (row) => {
    if (spawn) return spawn.prompt;
    for (let at = row, hops = 0; at && hops < 10_000; hops++) {
      if (at.type === 'user' && typeof at.promptId === 'string') return ids.prompt(foldedPrompt(s.fold, at.promptId));
      if (s.ownerTail[at.uuid]) return s.ownerTail[at.uuid];
      at = byUuid.get(at.parentUuid) ?? (s.ownerTail[at.parentUuid] ? { uuid: at.parentUuid } : null);
    }
    return null;
  };
  const agentOf = (prompt) => spawn ? spawn.agent : ids.agent(prompt);
  const bucketScope = spawn ? spawn.agent : ids.workflow;
  const est = (value) => estimateTokens(value) + blockOverhead;
  const toolNode = (block, agent) => {
    const id = ids.tool(block.id);
    const name = String(block.name ?? 'unknown');
    s.toolNames[block.id] = name.startsWith('mcp__') ? 'mcp' : name;
    const tags = { tool: name };
    if (isTelemetryTool(rules, name, block.input)) tags.telemetry = true;
    if (isTelemetryWork?.(rules, name, block.input)) tags.telemetryWork = true;
    if (['Agent', 'Task'].includes(name) && typeof block.input?.subagent_type === 'string') tags.agentType = block.input.subagent_type;
    // A phase marker makes the call a phase node (its next attempt when the phase was open before in this prompt);
    // later calls of the agent's prompt carry the phase as an approximate window.
    const phase = phaseSignal(rules, name, block.input);
    if (phase) {
      const attempts = ((s.attempts ??= {})[agent] ??= {});
      attempts[phase] = (attempts[phase] ?? 0) + 1;
      (s.phase ??= {})[agent] = { phase, attempt: attempts[phase] };
      // A marker inside a skill's window stays in it.
      node({ id, parent: agent, kind: 'phase', tags: { ...tags, ...(s.skill[agent] ? skillWindowTags(s.skill[agent]) : {}), phase, attempt: attempts[phase] } });
      return id;
    }
    if (s.phase?.[agent]) Object.assign(tags, { ...s.phase[agent], phaseWindow: 'approximate' });
    // A skill-load signal makes the call a skill node: at once, or when its result shows the loader's marker.
    const signal = skillSignal(rules, name, block.input);
    if (signal && !signal.marker) {
      s.skill[agent] = signal.skill;
      node({ id, parent: agent, kind: 'skill', tags: { ...tags, ...skillNodeTags(signal.skill) } });
      return id;
    }
    if (signal) (s.pendingSkill ??= {})[block.id] = { skill: signal.skill, marker: signal.marker, agent, tags: { ...tags } };
    if (s.skill[agent]) Object.assign(tags, skillWindowTags(s.skill[agent]));
    node({ id, parent: agent, kind: 'tool', tags });
    return id;
  };
  // A loader call whose result shows its marker: the tool node becomes the skill node, and the window opens.
  const confirmSkill = (useId, parts) => {
    const pending = s.pendingSkill?.[useId];
    if (!pending) return;
    delete s.pendingSkill[useId];
    const first = parts[0];
    if (!markerShown(typeof first === 'string' ? first : first?.text, pending.marker)) return;
    s.skill[pending.agent] = pending.skill;
    const id = ids.tool(useId);
    created.add(id);
    nodes.push({ id, parent: pending.agent, kind: 'skill', tags: { ...pending.tags, ...skillNodeTags(pending.skill) } });
  };
  const added = (segment) => s.pending.push(segment);
  const closeOpen = () => { if (s.open) { requests.push(s.open); s.open = null; } };

  function feed(rows) {
    for (const row of rows) if (typeof row.uuid === 'string') byUuid.set(row.uuid, row);
    for (const row of rows) {
      const at = typeof row.timestamp === 'string' && Number.isFinite(Date.parse(row.timestamp)) ? new Date(row.timestamp).toISOString() : null;
      const content = row.message?.content;
      if (row.type === 'user') {
        // A harness row of the main stream continues the owner's prompt: no prompt node, main agent or window reset.
        const folded = !spawn && typeof row.promptId === 'string' ? foldRow(s.fold, row) : null;
        const prompt = promptOf(row);
        if (prompt) { s.lastPrompt = prompt; s.ownerTail[row.uuid] = prompt; }
        if (folded?.own && prompt) {
          const workflow = ids.workflow;
          node({ id: workflow, parent: null, kind: 'workflow', client: 'claude-code', provider: 'anthropic', started: at });
          const text = rules.telemetryWorkPrompts?.length && folded.kind === 'owner' ? ownerText(row) : null;
          if (text && !requestedOf(prompt) && rules.telemetryWorkPrompts.some((regex) => regex.test(text))) (s.requested ??= {})[prompt] = true;
          promptNode(prompt, workflow, at);
          node({ id: ids.agent(prompt), parent: prompt, kind: 'agent', tags: { agentType: 'main' }, started: at });
          if (typeof content === 'string' && !row.isMeta) {
            s.skill[ids.agent(prompt)] = null;
            if (s.phase) s.phase[ids.agent(prompt)] = null;
            if (s.attempts) s.attempts[ids.agent(prompt)] = null;
          }
        }
        const agent = prompt ? agentOf(prompt) : null;
        const userOrigin = row.isMeta ? null : spawn ? spawn.origin : prompt;
        if (typeof content === 'string') {
          if (row.isCompactSummary) { s.compaction = true; added({ key: `${row.uuid}#0`, kind: 'summary', origin: agent, tokens: est(content) }); }
          else added({ key: `${row.uuid}#0`, kind: 'user', origin: userOrigin, tokens: est(content) });
        } else if (Array.isArray(content)) {
          content.forEach((block, i) => {
            const key = `${row.uuid}#${i}`;
            if (block?.type === 'tool_result') {
              if (at) ends.push({ id: ids.tool(block.tool_use_id), finished: at });
              const parts = Array.isArray(block.content) ? block.content : [block.content];
              const size = parts.reduce((sum, p) => sum + (p?.type === 'image' ? imageTokens(p, perToken.image) : estimateTokens(p?.text ?? p)), 0);
              added({ key, kind: 'tool_result', origin: ids.tool(block.tool_use_id), tokens: size + blockOverhead,
                group: `tool_result:${s.toolNames[block.tool_use_id] ?? 'unknown'}` });
              delete s.toolNames[block.tool_use_id];
              confirmSkill(block.tool_use_id, parts);
            } else if (block?.type === 'image') added({ key, kind: 'user', origin: userOrigin, tokens: imageTokens(block, perToken.image) });
            else if (block?.type === 'text') added({ key, kind: 'user', origin: userOrigin, tokens: est(block.text) });
          });
        }
        continue;
      }
      if (row.type === 'attachment') {
        if (row.attachment?.type === 'thinking_drop') s.dropThinking = true;
        const text = (Array.isArray(row.rendered) ? row.rendered : []).map((r) => (typeof r?.content === 'string' ? r.content : '')).join('');
        if (text) added({ key: `${row.uuid}#a`, kind: instructionAttachments.has(row.attachment?.type) ? 'instructions' : 'user', origin: null,
          tokens: est(text) });
        const prompt = promptOf(row);
        if (prompt && row.uuid) s.ownerTail[row.uuid] = prompt;
        continue;
      }
      if (row.type === 'system') {
        if (row.subtype === 'compact_boundary') s.compaction = true;
        continue;
      }
      if (row.type !== 'assistant' || typeof row.message?.id !== 'string') continue;
      if (row.isApiErrorMessage || row.message.model === '<synthetic>') continue;
      const prompt = promptOf(row);
      if (!prompt) continue;
      s.ownerTail[row.uuid] = prompt;
      const agent = agentOf(prompt);
      const messageId = row.message.id;
      const requestId = ids.request(messageId);
      const usage = anthropicUsage(row.message.usage);
      const reasoning = reasoningOf(row.message.usage);
      const blocks = Array.isArray(content) ? content : [];
      if (s.open?.messageId === messageId || (s.open === null && requests.at(-1)?.messageId === messageId)) {
        const request = s.open ?? requests.at(-1);
        if (usage && (!request.usage || usage.total > request.usage.total)) { request.usage = usage; request.reasoning = reasoning; }
        if (s.open) appendOutput(request, blocks, row, prompt, agent);
        continue;
      }
      if (owned(messageId) || s.firstSeen[messageId]) {
        // A copy of a message another prompt or stream owns (a fork's history): context, not a request.
        blocks.forEach((block, i) => {
          const origin = block?.type === 'tool_use' ? ids.tool(block.id) : agent;
          const size = estimateTokens(block?.type === 'tool_use' ? block.input : block?.text ?? block?.thinking ?? '');
          if (size) added({ key: `${row.uuid}#${i}`, kind: block?.type === 'tool_use' ? 'tool_use' : 'assistant', origin, tokens: size + blockOverhead });
        });
        continue;
      }
      closeOpen();
      s.firstSeen[messageId] = 1;
      s.open = { messageId, id: requestId, prompt, scope: agent, bucketScope, at, model: row.message.model ?? null, usage, reasoning,
        added: s.pending, dropThinking: s.dropThinking, compaction: s.compaction, output: [], stop: null };
      s.pending = []; s.dropThinking = false; s.compaction = false;
      appendOutput(s.open, blocks, row, prompt, agent);
    }
  }

  function appendOutput(request, blocks, row, prompt, agent) {
    if (row.message?.stop_reason) request.stop = row.message.stop_reason;
    const at = typeof row.timestamp === 'string' && Number.isFinite(Date.parse(row.timestamp)) ? new Date(row.timestamp).toISOString() : null;
    blocks.forEach((block, i) => {
      const key = `${row.uuid}#${i}`;
      if (block?.type === 'tool_use') {
        if (at) ends.push({ id: ids.tool(block.id), started: at });
        request.output.push({ key, kind: 'tool_use', origin: toolNode(block, agent), tokens: est(block.input) + estimateTokens(block.name), entersContext: true });
      } else if (block?.type === 'text') {
        request.output.push({ key, kind: 'text', origin: agent, tokens: est(block.text), entersContext: true });
      } else if (block?.type === 'thinking' || block?.type === 'redacted_thinking') {
        const text = block.thinking ?? '';
        request.output.push({ key, kind: 'thinking', origin: agent, tokens: est(text), redacted: !text, entersContext: true });
      }
    });
  }

  // Requests ready to index. A request is held back until it is complete: a later request started, it has a
  // stop reason, or the caller says the stream is final.
  function drain({ final = false } = {}) {
    if (s.open && (final || s.open.stop)) closeOpen();
    const tail = Object.entries(s.ownerTail);
    if (tail.length > 400) s.ownerTail = Object.fromEntries(tail.slice(-200));
    const out = requests.splice(0).map((r) => ({
      id: r.id, messageId: r.messageId, prompt: r.prompt, scope: r.scope, bucketScope: r.bucketScope, at: r.at, model: r.model,
      allocatable: !!r.usage, exact: false, ttlReported: r.usage?.ttlReported ?? true,
      native: r.usage ? { read: r.usage.cacheRead, write1h: r.usage.ttlReported ? r.usage.write1h : 0,
        write5m: r.usage.ttlReported ? r.usage.cacheWrite - r.usage.write1h : 0, write: r.usage.ttlReported ? 0 : r.usage.cacheWrite,
        uncached: r.usage.uncached, output: r.usage.output, reasoning: r.reasoning }
        : { read: null, write1h: null, write5m: null, write: null, uncached: null, output: null, reasoning: null },
      reasoningReason: r.output.some((b) => b.redacted) ? 'thinking_redacted' : 'reasoning_not_reported',
      added: r.added, removed: null, dropThinking: r.dropThinking, compaction: r.compaction, output: r.output,
      instructionTokens: spawn ? 0 : instructionTokens,
    }));
    for (const r of out) nodes.push({ id: r.id, parent: r.scope, kind: 'request', client: 'claude-code', provider: 'anthropic', model: r.model, started: r.at, finished: r.at });
    s.firstSeen = s.open ? { [s.open.messageId]: 1 } : {};
    return { nodes: nodes.splice(0), requests: out, ends: ends.splice(0) };
  }

  return { feed, drain, state: () => s };
}
