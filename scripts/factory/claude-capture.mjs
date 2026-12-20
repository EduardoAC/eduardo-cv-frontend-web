// Claude Code provider adapter. Reads the native session transcript (and subagent transcripts),
// derives one ledger prompt per native prompt ID and writes through the shared ledger, so the API,
// exports and public projections treat both providers alike. No model calls, and no prompt or tool
// content leaves this module: only digests, counts, timings, model labels and usage.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { anthropicUsage, sumUsage } from './provider-usage.mjs';
import { finalizeHistory, getPrompt, openLedger, promptDocument, recordInvocations, recordLive, recordManifest, recordOriginalDigest,
  sweepStopObserved, transaction } from './evolution-ledger.mjs';
import { modelUsageFromRequests } from './model-usage.mjs';
import { estimateRequest, loadRateCards } from './pricing.mjs';
import { traceFromClaudePrompt } from './claude-trace-adapter.mjs';
import { reconcileTrace } from './trace-accounting.mjs';
import { appendAgentTrace } from './codex-agent-trace.mjs';

const sha = (value) => createHash('sha256').update(value).digest('hex');
export const claudePromptId = (session, prompt) => sha(JSON.stringify(['claude-code', session, prompt]));
const opaque = (...parts) => sha(JSON.stringify(['claude-code', ...parts]));
const modelLabel = (value) => typeof value === 'string' && /^[\w.:-]{1,96}$/.test(value) ? value : null;
// A configured model may carry a context-window suffix such as "[1m]". The model identity is the label before it.
const configuredLabel = (value) => modelLabel(typeof value === 'string' ? value.replace(/\[[\w.-]{1,16}\]$/, '') : value);
const slug = (value) => typeof value === 'string' ? value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '';
const instant = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
const span = (started, finished) => ({ started, finished,
  duration: started && finished && finished >= started ? Date.parse(finished) - Date.parse(started) : null });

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
// Each response belongs to the prompt reached through its parent chain.
export function parseTranscript(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); } catch { /* A partially written final line is read next time. */ }
  }
  const byUuid = new Map(rows.filter(row => typeof row.uuid === 'string').map(row => [row.uuid, row]));
  const owner = new Map();
  const promptOf = (row) => {
    const trail = [];
    let current = row;
    for (let hops = 0; current && hops < 10_000; hops++) {
      if (owner.has(current.uuid)) { const found = owner.get(current.uuid); trail.forEach(id => owner.set(id, found)); return found; }
      if (current.type === 'user' && typeof current.promptId === 'string') {
        trail.forEach(id => owner.set(id, current.promptId)); owner.set(current.uuid, current.promptId); return current.promptId;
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
      const prompt = promptFor(row.promptId);
      if (at && (!prompt.started || at < prompt.started)) prompt.started = at;
      if (row.interruptedByCancel) prompt.interrupted = true;
      if (!row.isMeta && typeof row.message?.content === 'string') prompt.digests.add(sha(row.message.content));
      for (const block of Array.isArray(row.message?.content) ? row.message.content : []) {
        if (block?.type === 'tool_result' && prompt.tools.has(block.tool_use_id)) {
          const tool = prompt.tools.get(block.tool_use_id);
          tool.finished = at; tool.outcome = block.is_error ? 'failed' : 'completed';
        }
      }
      if (at && (!prompt.last || at > prompt.last)) prompt.last = at;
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
  return { session, prompts };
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

function responseUsage(responses) {
  const list = [...responses.values()];
  return list.length ? sumUsage(list.map(({ usage }) => usage)) : null;
}

// Cost is estimated per request, and only from an approved rate card for the exact provider, served model
// and service tier. Without one the estimate stays null with the reason "No approved rate evidence".
function priced(responses, cards) {
  return [...responses.values()].map((response) => ({ model: response.model, usage: response.usage,
    estimate: response.usage ? estimateRequest({ provider: 'anthropic', served_model: response.model, tier: response.tier,
      observed_at: response.at, usage: response.usage,
      cache_write_1h_input_tokens: response.raw?.cache_creation?.ephemeral_1h_input_tokens ?? 0 }, cards) : null }));
}

function scopeCost(modelUsage) {
  const entries = Object.values(modelUsage ?? {});
  const currency = new Set(entries.map((entry) => entry.currency));
  return entries.length && entries.every((entry) => entry.estimatedCost !== null) && currency.size === 1
    ? { estimatedCost: entries.reduce((total, entry) => total + entry.estimatedCost, 0), currency: [...currency][0] }
    : { estimatedCost: null, currency: null };
}

const toolRecord = (session, parent, tool) => {
  const kind = tool.name === 'Skill' ? 'skill' : 'tool';
  return { id: opaque(session, 'tool', tool.id), parent, kind,
    capability: kind === 'skill' ? 'skills/' + (slug(tool.skill) || 'unknown') : 'tools/' + toolCategory(tool.name),
    version: null, outcome: tool.outcome, ...span(tool.started, tool.finished), estimatedCost: null };
};
const traceTool = (row) => ({ id: row.id, kind: row.kind, capability: row.capability.split('/')[1],
  started: row.started, finished: row.finished, outcome: row.outcome });

// Build ledger documents and invocations for every prompt in the session.
// A submit receipt proves the hook observed a prompt live when it carries the prompt's native ID and was
// written within a minute of the prompt's start. Such a prompt was captured automatically, whichever pass
// indexes it first; a later receipt for an older prompt proves nothing.
const LIVE_SUBMIT_MS = 60_000;

export function claudeRecords({ transcriptPath, terminalPrompt = null, capture = 'automatic', receipts = [], cards = [],
  submits = [] }) {
  const { session, prompts } = parseTranscript(fs.readFileSync(transcriptPath, 'utf8'));
  if (!session) return [];
  const subagents = readSubagents(transcriptPath);
  const ordered = [...prompts.values()].filter(prompt => prompt.started).sort((a, b) => a.started.localeCompare(b.started));
  const workflow = sha(JSON.stringify(['workflow', 'claude-code', session]));
  // A subagent belongs to the prompt whose Agent tool call spawned it, even when a background
  // subagent keeps running after the owner submits the next prompt.
  const spawnedBy = new Map(subagents.map(sub => {
    const parent = ordered.find(prompt => sub.toolUseId && prompt.tools.has(sub.toolUseId));
    const earliest = [...sub.parsed.prompts.values()].filter(row => row.started).sort((a, b) => a.started.localeCompare(b.started))[0];
    return [sub.agent, parent?.id ?? earliest?.id ?? null];
  }));
  // Each native message and tool call has exactly one owner: the main transcript first, in prompt order,
  // then subagents in a stable order. A copy of an owned message or tool call in a later stream (for
  // example a subagent that starts from its parent's history) is skipped, never counted twice.
  const ownedMessages = new Set();
  const ownedTools = new Set();
  for (const prompt of ordered) {
    for (const key of [...prompt.responses.keys()]) {
      if (ownedMessages.has(key)) prompt.responses.delete(key); else ownedMessages.add(key);
    }
    for (const key of [...prompt.tools.keys()]) {
      if (ownedTools.has(key)) prompt.tools.delete(key); else ownedTools.add(key);
    }
    prompt.models = new Set([...prompt.responses.values()].map(({ model }) => model).filter(Boolean));
  }
  const streams = new Map();
  // A parent agent claims before any agent its own tool call spawned, so a nested fork that copies the
  // parent's history never takes the parent's messages. Then the first answer and the agent ID decide.
  const spawner = new Map(subagents.map(sub => [sub.agent, subagents.find(other => other !== sub && sub.toolUseId
    && [...other.parsed.prompts.values()].some(row => row.tools.has(sub.toolUseId)))?.agent ?? null]));
  const depth = (agent, seen = new Set()) => {
    const up = spawner.get(agent);
    return up && !seen.has(up) ? 1 + depth(up, seen.add(agent)) : 0;
  };
  // An agent spawned by another agent belongs to the prompt that owns its spawner.
  for (const sub of subagents) {
    if (ordered.some(prompt => sub.toolUseId && prompt.tools.has(sub.toolUseId))) continue;
    let up = spawner.get(sub.agent);
    for (const seen = new Set(); up && spawner.get(up) && !seen.has(up); seen.add(up)) up = spawner.get(up);
    if (up && spawnedBy.get(up)) spawnedBy.set(sub.agent, spawnedBy.get(up));
  }
  const firstAnswer = (sub) => [...sub.parsed.prompts.values()].flatMap(row => [...row.responses.values()])
    .map(({ at }) => at).filter(Boolean).sort()[0] ?? '\uffff';
  const claimOrder = [...subagents].sort((a, b) => depth(a.agent) - depth(b.agent)
    || firstAnswer(a).localeCompare(firstAnswer(b)) || (a.agent < b.agent ? -1 : a.agent > b.agent ? 1 : 0));
  for (const sub of claimOrder) {
    const own = [...sub.parsed.prompts.values()];
    const responses = new Map();
    for (const row of own) for (const [key, response] of row.responses) {
      if (ownedMessages.has(key) && !responses.has(key)) continue;
      const known = responses.get(key);
      // Within one agent, the copy with the largest counters is the complete one.
      if (!known || (response.usage && (!known.usage || response.usage.total_tokens > known.usage.total_tokens))) responses.set(key, response);
    }
    for (const key of responses.keys()) ownedMessages.add(key);
    const tools = [];
    for (const row of own) for (const tool of row.tools.values()) {
      if (ownedTools.has(tool.id)) continue;
      ownedTools.add(tool.id);
      tools.push(tool);
    }
    streams.set(sub.agent, { own, responses, tools });
  }
  return ordered.map((prompt, index) => {
    const id = claudePromptId(session, prompt.id);
    const digest = [...prompt.digests].find(value => receipts.includes(value)) ?? null;
    const observedLive = submits.some(row => row.promptId === prompt.id
      && Math.abs(Date.parse(row.at) - Date.parse(prompt.started)) <= LIVE_SUBMIT_MS);
    const later = index < ordered.length - 1;
    const lastStop = [...prompt.responses.values()].at(-1)?.stop;
    const finished = later || prompt.id === terminalPrompt || lastStop === 'end_turn';
    const outcome = prompt.interrupted ? 'interrupted' : finished ? 'completed' : 'stop_observed';
    const usage = responseUsage(prompt.responses);
    const modelUsage = modelUsageFromRequests(priced(prompt.responses, cards));
    const invocations = [];
    const traceAgents = [];
    const promptTools = [];
    for (const tool of prompt.tools.values()) {
      if (tool.agentType !== null || ['Agent', 'Task'].includes(tool.name)) continue;
      const row = toolRecord(session, id, tool);
      invocations.push(row);
      promptTools.push(traceTool(row));
    }
    for (const sub of subagents) {
      if (spawnedBy.get(sub.agent) !== prompt.id) continue;
      const { own, responses, tools } = streams.get(sub.agent);
      if (!own.length) continue;
      // Timing comes from what the agent itself did, not from history copied from its parent.
      const owned = [...[...responses.values()].map(({ at }) => at), ...tools.flatMap(({ started: a, finished: b }) => [a, b])]
        .filter(Boolean).sort();
      const started = owned[0] ?? own.map(row => row.started).filter(Boolean).sort()[0] ?? null;
      const finishedAt = owned.at(-1) ?? own.map(row => row.last).filter(Boolean).sort().at(-1) ?? null;
      const models = [...new Set([...responses.values()].map(({ model }) => model).filter(Boolean))];
      const agentId = opaque(session, 'agent', sub.agent);
      const agentModelUsage = modelUsageFromRequests(priced(responses, cards));
      const agent = { id: agentId, parent: id, kind: 'agent', capability: 'agents/' + (slug(sub.type) || 'unknown'),
        version: null, outcome: sub.finished ? 'completed' : 'open', ...span(started, finishedAt), model: models.length === 1 ? models[0] : null,
        models, exclusiveUsage: responseUsage(responses), inclusiveUsage: null, modelUsage: agentModelUsage,
        ...scopeCost(agentModelUsage) };
      invocations.push(agent);
      const agentTools = [];
      for (const tool of tools) {
        if (['Agent', 'Task'].includes(tool.name)) continue;
        const record = toolRecord(session, agentId, tool);
        invocations.push(record);
        agentTools.push(traceTool(record));
      }
      traceAgents.push({ id: agentId, capability: slug(sub.type) || null, started, finished: sub.finished ? finishedAt : null,
        outcome: agent.outcome, responses: [...responses.values()], tools: agentTools });
    }
    const models = [...prompt.models];
    const agents = invocations.filter(row => row.kind === 'agent');
    const document = {
      id, workflow, started: prompt.started, finished: outcome === 'stop_observed' ? null : prompt.last,
      cutoff: prompt.last, outcome, provider: 'anthropic', client: 'claude-code',
      capture: observedLive || prompt.id === terminalPrompt ? 'automatic' : capture,
      // One serving model sets the single-model fields. Several leave them null and modelUsage splits them.
      servedModel: models.length === 1 ? models[0] : null, reportedModel: models.length === 1 ? models[0] : null,
      configuredModel: prompt.configuredModel, reasoning: prompt.effort, ...scopeCost(modelUsage),
      duration: prompt.started && prompt.last ? Date.parse(prompt.last) - Date.parse(prompt.started) : null,
      usage: usage ?? {}, requests: prompt.responses.size || null,
      contextFootprint: Math.max(0, ...[...prompt.responses.values()].map(({ usage: u }) => u?.input_tokens ?? 0)) || null,
      delegates: agents.length || null, tools: invocations.filter(row => row.kind === 'tool').length || null,
      skills: invocations.filter(row => row.kind === 'skill').length || null,
      capabilities: [...new Set(invocations.map(row => row.capability).filter(value => !value.endsWith('/unknown')))],
      hierarchy: agents.map(row => ({ id: row.id, parent: id })),
      modelUsage,
    };
    const trace = traceFromClaudePrompt({ id, session, started: prompt.started, finished: document.finished,
      cutoff: prompt.last, outcome, configuredModel: prompt.configuredModel, effort: prompt.effort,
      responses: [...prompt.responses.values()], tools: promptTools, agents: traceAgents });
    return { document, invocations, digest, observedLive, nativePrompt: prompt.id, trace };
  });
}

// Persist all prompts of one session. Idempotent: replaying the same transcript changes nothing,
// and a terminal record is never replaced by an older, less complete one.
// Manifests are keyed by native prompt ID and attach only to the prompt whose submit recorded them.
export function indexClaudeSession(store, options, manifests = new Map()) {
  const records = claudeRecords({ cards: loadRateCards(store).filter((card) => card.provider === 'anthropic'), ...options });
  options.onRecords?.(records);
  const db = openLedger(path.join(store, 'evolution'));
  let written = 0;
  let finalized = 0;
  let swept = 0;
  const changed = [];
  try {
    const invocationState = db.prepare('SELECT document FROM prompt_invocations WHERE prompt = ? ORDER BY id');
    transaction(db, () => {
      for (const record of records) {
        const { document, invocations, digest, observedLive, nativePrompt } = record;
        const previous = getPrompt(db, document.id);
        // The first capture's provenance is kept; a later replay never relabels it. A prompt the hook observed
        // live was first captured automatically, even if a backfill indexed it before the hook's Stop.
        if (previous?.capture && !(previous.capture === 'backfill' && observedLive)) document.capture = previous.capture;
        const manifest = manifests.get(nativePrompt);
        const manifestId = manifest ? recordManifest(db, manifest) : null;
        const stored = db.prepare('SELECT live, manifest FROM prompts WHERE id = ?').get(document.id);
        // An identical replay is a no-op: no write, no history update and no new trace version. Agents and
        // tools can still finish after their prompt, so their invocations are compared on their own.
        if (stored?.live === JSON.stringify(promptDocument(document)) && (stored.manifest || !manifestId)) {
          const before = invocationState.all(document.id).map(row => row.document).join('\n');
          recordInvocations(db, document.id, invocations);
          if (invocationState.all(document.id).map(row => row.document).join('\n') !== before) changed.push(record);
          if (!JSON.parse(db.prepare('SELECT history IS NOT NULL AS frozen FROM prompts WHERE id = ?').get(document.id).frozen)
            && finalizeHistory(db, getPrompt(db, document.id))) finalized++;
          continue;
        }
        if (recordLive(db, document, manifestId).changes) {
          written++;
          changed.push(record);
          recordInvocations(db, document.id, invocations);
          if (digest) recordOriginalDigest(db, document.id, digest);
          if (finalizeHistory(db, getPrompt(db, document.id))) finalized++;
        }
      }
      if (options.sweep !== false) swept = sweepStopObserved(db, { now: options.now });
    });
  } finally { db.close(); }
  // Traces are content addressed, so a replay rewrites nothing. A prompt gets one the first time it is
  // captured and a new version only when its evidence changes.
  let traces = 0;
  let traceFailures = 0;
  if (options.traces !== false) {
    for (const { document, trace } of records) {
      if (!changed.some((row) => row.document.id === document.id) && fs.existsSync(path.join(store, 'agent-traces', document.id))) continue;
      try {
        appendAgentTrace(store, { schema_version: '1.0.0', trace, usage: reconcileTrace(trace) });
        traces++;
      } catch { traceFailures++; }
    }
  }
  // The ledger is already consistent. A trace that fails validation is still a capture loss: callers count it.
  return { prompts: records.length, written, finalized, swept, traces, traceFailures };
}

// Backfill: index a past Claude Code session from its transcript with provenance "backfill".
// Usage: claude-capture.mjs <transcript.jsonl>
if (process.argv[1] && import.meta.url === new URL('file://' + path.resolve(process.argv[1])).href) {
  const os = await import('node:os');
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  const transcriptPath = fs.realpathSync(process.argv[2]);
  console.log(JSON.stringify(indexClaudeSession(store, { transcriptPath, capture: 'backfill', sweep: false })));
}
