// Claude Code transcript parsing for the trace contract: prompts with their deduplicated responses, tools and
// models, and subagent transcripts. Usage is canonical (input = uncached + cache reads + cache writes; total =
// input + output). Prompt text is reduced to digests; tool inputs only to the skill name and subagent type.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { foldedPrompt, foldRow, newFold } from '../adapters/claude-turns.mjs';

const sha = (value) => createHash('sha256').update(value).digest('hex');
const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;
const modelLabel = (value) => typeof value === 'string' && /^[\w.:-]{1,96}$/.test(value) ? value : null;
// A configured model may carry a context-window suffix such as "[1m]". The model identity is the label before it.
const configuredLabel = (value) => modelLabel(typeof value === 'string' ? value.replace(/\[[\w.-]{1,16}\]$/, '') : value);
const instant = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;

function canonical({ input, cached, written, output, reasoning }) {
  if ([input, cached, output].some(value => value === null)) return null;
  const uncached = input - cached - (written ?? 0);
  if (uncached < 0 || (reasoning !== null && reasoning > output)) return null;
  return { input_tokens: input, cached_input_tokens: cached, cache_write_input_tokens: written,
    uncached_input_tokens: uncached, output_tokens: output, reasoning_output_tokens: reasoning,
    total_tokens: input + output };
}

// Anthropic: input_tokens excludes cache reads and cache writes, so all three are added.
// Thinking tokens are billed within output. They count as reasoning only where the response reports them.
function anthropicUsage(raw) {
  const base = count(raw?.input_tokens);
  const reads = count(raw?.cache_read_input_tokens) ?? 0;
  const writes = count(raw?.cache_creation_input_tokens) ?? 0;
  if (base === null) return null;
  return canonical({ input: base + reads + writes, cached: reads, written: writes, output: count(raw?.output_tokens),
    reasoning: count(raw?.output_tokens_details?.thinking_tokens) });
}

export function toolCategory(name) {
  if (typeof name !== 'string') return 'unknown';
  if (name.startsWith('mcp__')) return 'mcp';
  if (name === 'Bash') return 'shell';
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(name)) return 'edit';
  if (['Read', 'Glob', 'Grep', 'LS'].includes(name)) return 'read';
  if (['WebSearch', 'WebFetch'].includes(name)) return 'search';
  return 'dynamic';
}

// Parse one JSONL transcript. Responses are deduplicated by message ID: a streamed response repeats on
// several lines, and the line with the largest counters is kept, so a partial line never undercounts.
// Each response belongs to the prompt reached through its parent chain. Harness turns fold into the owner's prompt
// (see claude-turns.mjs); `folded` maps each folded native promptId to the prompt that took its work.
export function parseTranscript(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); } catch { /* A partially written final line is read next time. */ }
  }
  const byUuid = new Map(rows.filter(row => typeof row.uuid === 'string').map(row => [row.uuid, row]));
  const owner = new Map();
  const fold = newFold();
  const promptOf = (row) => {
    const trail = [];
    let current = row;
    for (let hops = 0; current && hops < 10_000; hops++) {
      if (owner.has(current.uuid)) { const found = owner.get(current.uuid); trail.forEach(id => owner.set(id, found)); return found; }
      if (current.type === 'user' && typeof current.promptId === 'string') {
        const found = foldedPrompt(fold, current.promptId);
        trail.forEach(id => owner.set(id, found)); owner.set(current.uuid, found); return found;
      }
      trail.push(current.uuid);
      current = byUuid.get(current.parentUuid);
    }
    return null;
  };
  const prompts = new Map();
  const promptFor = (id) => {
    if (!prompts.has(id)) prompts.set(id, { id, started: null, last: null, interrupted: false, digests: new Set(),
      responses: new Map(), tools: new Map(), models: new Set(), configuredModel: null, effort: null });
    return prompts.get(id);
  };
  let session = null;
  for (const row of rows) {
    session ??= typeof row.sessionId === 'string' ? row.sessionId : null;
    const at = instant(row.timestamp);
    if (row.type === 'user' && typeof row.promptId === 'string') {
      const folded = foldRow(fold, row);
      const prompt = promptFor(folded.prompt);
      if (at && folded.own && (!prompt.started || at < prompt.started)) prompt.started = at;
      // Only an interruption of the prompt's own turn interrupts it: cancelling a folded follow-up does not.
      if (row.interruptedByCancel && folded.own) prompt.interrupted = true;
      // Only text the owner typed is digested: a harness row's text is not the owner's submission.
      if (folded.kind === 'owner' && typeof row.message?.content === 'string') prompt.digests.add(sha(row.message.content));
      for (const block of Array.isArray(row.message?.content) ? row.message.content : []) {
        if (block?.type === 'tool_result' && prompt.tools.has(block.tool_use_id)) {
          const tool = prompt.tools.get(block.tool_use_id);
          tool.finished = at; tool.outcome = block.is_error ? 'failed' : 'completed';
        }
      }
      // A folded row's own time does not extend the owner's prompt; the responses it leads to do.
      if (at && folded.own && (!prompt.last || at > prompt.last)) prompt.last = at;
      continue;
    }
    if (row.type !== 'assistant' || !row.message || typeof row.message.id !== 'string') continue;
    // Client-generated error messages are not model responses: no request, model or usage to count.
    if (row.isApiErrorMessage || row.message.model === '<synthetic>') continue;
    const id = promptOf(row);
    if (!id) continue;
    const prompt = promptFor(id);
    if (at && (!prompt.last || at > prompt.last)) prompt.last = at;
    prompt.configuredModel ??= configuredLabel(row.requestedModel);
    prompt.effort ??= typeof row.effort === 'string' ? row.effort : null;
    const usage = anthropicUsage(row.message.usage);
    const known = prompt.responses.get(row.message.id);
    if (!known) {
      prompt.responses.set(row.message.id, { id: row.message.id, model: modelLabel(row.message.model), at,
        requestedModel: configuredLabel(row.requestedModel), effort: typeof row.effort === 'string' ? row.effort : null,
        tier: typeof row.message.usage?.service_tier === 'string' ? row.message.usage.service_tier : null,
        usage, raw: row.message.usage ?? null, stop: row.message.stop_reason ?? null });
      if (modelLabel(row.message.model)) prompt.models.add(row.message.model);
    } else {
      if (row.message.stop_reason) known.stop = row.message.stop_reason;
      if (usage && (!known.usage || usage.total_tokens > known.usage.total_tokens)) {
        known.usage = usage;
        known.raw = row.message.usage;
      }
    }
    for (const block of Array.isArray(row.message.content) ? row.message.content : []) {
      if (block?.type !== 'tool_use' || prompt.tools.has(block.id)) continue;
      prompt.tools.set(block.id, { id: block.id, name: block.name, started: at, finished: null, outcome: 'open',
        skill: block.name === 'Skill' ? block.input?.skill ?? block.input?.command ?? null : null,
        agentType: ['Agent', 'Task'].includes(block.name) ? block.input?.subagent_type ?? null : null });
    }
  }
  return { session, prompts, folded: new Map(Object.entries(fold.alias)) };
}

// Subagent transcripts are agent executions under the prompt that ran them. Their usage is
// exclusive to the agent and never added to the parent prompt.
export function readSubagents(transcriptPath) {
  const directory = path.join(transcriptPath.replace(/\.jsonl$/, ''), 'subagents');
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory).filter(name => /^agent-[\w-]+\.jsonl$/.test(name)).map(name => {
    const agent = name.slice(6, -6);
    const metaFile = path.join(directory, 'agent-' + agent + '.meta.json');
    let meta = {};
    try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch { /* Type stays unknown. */ }
    return { agent, type: typeof meta.agentType === 'string' ? meta.agentType : null, toolUseId: meta.toolUseId ?? null,
      finished: meta.finished === true,
      parsed: parseTranscript(fs.readFileSync(path.join(directory, name), 'utf8')) };
  });
}
