// Claude Code provider adapter. Reads the native session transcript (and subagent transcripts),
// derives one ledger prompt per native prompt ID and writes through the shared ledger, so the API,
// exports and public projections treat both providers alike. No model calls, and no prompt or tool
// content leaves this module: only digests, counts, timings, model labels and usage.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { anthropicUsage, sumUsage } from './provider-usage.mjs';
import { getPrompt, openLedger, recordInvocations, recordLive, recordManifest, recordOriginalDigest, transaction } from './evolution-ledger.mjs';

const sha = (value) => createHash('sha256').update(value).digest('hex');
export const claudePromptId = (session, prompt) => sha(JSON.stringify(['claude-code', session, prompt]));
const opaque = (...parts) => sha(JSON.stringify(['claude-code', ...parts]));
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

// Parse one JSONL transcript. Responses are deduplicated by message ID: streamed responses repeat
// identical usage on several lines. Each response belongs to the prompt reached through its parent chain.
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
    prompt.configuredModel ??= typeof row.requestedModel === 'string' ? row.requestedModel : null;
    prompt.effort ??= typeof row.effort === 'string' ? row.effort : null;
    if (!prompt.responses.has(row.message.id)) {
      prompt.responses.set(row.message.id, { id: row.message.id, model: row.message.model ?? null, at,
        usage: anthropicUsage(row.message.usage), stop: row.message.stop_reason ?? null });
      if (row.message.model) prompt.models.add(row.message.model);
    } else if (row.message.stop_reason) prompt.responses.get(row.message.id).stop = row.message.stop_reason;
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

// Build ledger documents and invocations for every prompt in the session.
export function claudeRecords({ transcriptPath, terminalPrompt = null, capture = 'automatic', receipts = [] }) {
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
  return ordered.map((prompt, index) => {
    const id = claudePromptId(session, prompt.id);
    const later = index < ordered.length - 1;
    const lastStop = [...prompt.responses.values()].at(-1)?.stop;
    const finished = later || prompt.id === terminalPrompt || lastStop === 'end_turn';
    const outcome = prompt.interrupted ? 'interrupted' : finished ? 'completed' : 'stop_observed';
    const usage = responseUsage(prompt.responses);
    const invocations = [];
    for (const tool of prompt.tools.values()) {
      if (tool.agentType !== null || ['Agent', 'Task'].includes(tool.name)) continue;
      const kind = tool.name === 'Skill' ? 'skill' : 'tool';
      invocations.push({ id: opaque(session, 'tool', tool.id), parent: id, kind,
        capability: kind === 'skill' ? 'skills/' + (slug(tool.skill) || 'unknown') : 'tools/' + toolCategory(tool.name),
        version: null, outcome: tool.outcome, ...span(tool.started, tool.finished), estimatedCost: null });
    }
    for (const sub of subagents) {
      if (spawnedBy.get(sub.agent) !== prompt.id) continue;
      const own = [...sub.parsed.prompts.values()];
      if (!own.length) continue;
      const responses = new Map(own.flatMap(row => [...row.responses]));
      const started = own.map(row => row.started).filter(Boolean).sort()[0] ?? null;
      const finishedAt = own.map(row => row.last).filter(Boolean).sort().at(-1) ?? null;
      const models = [...new Set([...responses.values()].map(({ model }) => model).filter(Boolean))];
      const agentId = opaque(session, 'agent', sub.agent);
      invocations.push({ id: agentId, parent: id, kind: 'agent', capability: 'agents/' + (slug(sub.type) || 'unknown'),
        version: null, outcome: sub.finished ? 'completed' : 'open', ...span(started, finishedAt), model: models.length === 1 ? models[0] : null,
        exclusiveUsage: responseUsage(responses), inclusiveUsage: null });
      for (const row of own) for (const tool of row.tools.values()) {
        if (['Agent', 'Task'].includes(tool.name)) continue;
        const kind = tool.name === 'Skill' ? 'skill' : 'tool';
        invocations.push({ id: opaque(session, 'tool', tool.id), parent: agentId, kind,
          capability: kind === 'skill' ? 'skills/' + (slug(tool.skill) || 'unknown') : 'tools/' + toolCategory(tool.name),
          version: null, outcome: tool.outcome, ...span(tool.started, tool.finished), estimatedCost: null });
      }
    }
    const models = [...prompt.models];
    const agents = invocations.filter(row => row.kind === 'agent');
    const digest = [...prompt.digests].find(value => receipts.includes(value)) ?? null;
    const document = {
      id, workflow, started: prompt.started, finished: outcome === 'stop_observed' ? null : prompt.last,
      cutoff: prompt.last, outcome, provider: 'anthropic', client: 'claude-code', capture,
      servedModel: models.length === 1 ? models[0] : null, reportedModel: models.length === 1 ? models[0] : null,
      configuredModel: prompt.configuredModel, reasoning: prompt.effort,
      duration: prompt.started && prompt.last ? Date.parse(prompt.last) - Date.parse(prompt.started) : null,
      usage: usage ?? {}, requests: prompt.responses.size || null,
      contextFootprint: Math.max(0, ...[...prompt.responses.values()].map(({ usage: u }) => u?.input_tokens ?? 0)) || null,
      delegates: agents.length || null, tools: invocations.filter(row => row.kind === 'tool').length || null,
      skills: invocations.filter(row => row.kind === 'skill').length || null,
      capabilities: [...new Set(invocations.map(row => row.capability).filter(value => !value.endsWith('/unknown')))],
      hierarchy: agents.map(row => ({ id: row.id, parent: id })),
    };
    return { document, invocations, digest, nativePrompt: prompt.id };
  });
}

// Persist all prompts of one session. Idempotent: replaying the same transcript changes nothing,
// and a terminal record is never replaced by an older, less complete one.
// Manifests are keyed by native prompt ID and attach only to the prompt whose submit recorded them.
export function indexClaudeSession(store, options, manifests = new Map()) {
  const records = claudeRecords(options);
  const db = openLedger(path.join(store, 'evolution'));
  let written = 0;
  try {
    transaction(db, () => {
      for (const { document, invocations, digest, nativePrompt } of records) {
        const previous = getPrompt(db, document.id);
        // The first capture's provenance is kept; a later replay never relabels it.
        if (previous?.capture) document.capture = previous.capture;
        const manifest = manifests.get(nativePrompt);
        const manifestId = manifest ? recordManifest(db, manifest) : null;
        if (recordLive(db, document, manifestId).changes) {
          written++;
          recordInvocations(db, document.id, invocations);
          if (digest) recordOriginalDigest(db, document.id, digest);
        }
      }
    });
  } finally { db.close(); }
  return { prompts: records.length, written };
}

// Backfill: index a past Claude Code session from its transcript with provenance "backfill".
// Usage: claude-capture.mjs <transcript.jsonl>
if (process.argv[1] && import.meta.url === new URL('file://' + path.resolve(process.argv[1])).href) {
  const os = await import('node:os');
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  const transcriptPath = fs.realpathSync(process.argv[2]);
  console.log(JSON.stringify(indexClaudeSession(store, { transcriptPath, capture: 'backfill' })));
}
