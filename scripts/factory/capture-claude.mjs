// Claude Code hook entry. Runs asynchronously through run-node.sh and never writes to stdout, so
// nothing reaches the model's context. A submit stores only a digest of the prompt and the checkout
// manifest; Stop, SubagentStop and SessionEnd index the session from its native transcript, write
// per-request agent traces, finalize terminal prompts into history and sweep aged stop_observed roots.
// SubagentStop also records a link from the parent prompt to the agent, with the model that served it.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { countCaptureFailure } from './capture-prompt.mjs';
import { atomicWrite, privateDirectory } from './execution-store.mjs';
import { readReceipts, receiptFile } from './claude-receipts.mjs';

export { readReceipts, receiptFile };

const sha = (value) => createHash('sha256').update(value).digest('hex');
const handled = new Set(['UserPromptSubmit', 'Stop', 'SubagentStop', 'SessionEnd', 'PreCompact']);

const failure = (reason, message) => Object.assign(Error(message), { reason });

// A session the desktop app relocated can reach a hook with the transcript path it had before. Its transcript is
// still the one file named after the session in a project folder of the Claude Code store; any other match is none.
export function findTranscript(claudeHome, session) {
  if (!/^[\w-]{1,100}$/.test(session)) return null;
  const projects = path.join(claudeHome, 'projects');
  if (!fs.existsSync(projects)) return null;
  const found = fs.readdirSync(projects).map((dir) => path.join(projects, dir, session + '.jsonl')).filter((file) => fs.existsSync(file));
  return found.length === 1 ? fs.realpathSync(found[0]) : null;
}

// The link names the parent prompt and the agent by opaque ledger identity, with the model(s) that served
// the agent. When the agent is not yet in its transcript nothing is written: an empty link is never stored.
export function recordAgentLink(store, prompt, agent) {
  if (!/^[a-f0-9]{64}$/.test(prompt) || !/^[a-f0-9]{64}$/.test(agent?.id ?? '')) return null;
  const directory = path.join(store, 'links', prompt);
  for (const part of [store, path.join(store, 'links'), directory]) privateDirectory(part);
  const file = path.join(directory, agent.id + '.json');
  const value = { source: 'SubagentStop', provider: 'anthropic', parentPrompt: prompt, agent: agent.id,
    model: agent.model ?? null, models: agent.models ?? [] };
  if (fs.existsSync(file) && JSON.stringify(JSON.parse(fs.readFileSync(file, 'utf8'))) === JSON.stringify(value)) return file;
  atomicWrite(file, value, true);
  return file;
}

export async function handle(event, { store, project, claudeHome, now = () => new Date().toISOString() }) {
  if (!handled.has(event?.hook_event_name) || typeof event.session_id !== 'string') return null;
  const clock = performance.now();
  let cwd;
  try { cwd = fs.realpathSync(event.cwd); } catch { return null; }
  if (cwd !== project && !cwd.startsWith(project + path.sep)) return null;
  let transcript = null;
  try { transcript = fs.realpathSync(event.transcript_path); }
  catch (error) {
    // The first submit of a new session can arrive before Claude Code creates the transcript. The
    // receipt needs no transcript; indexing waits for Stop. Any other event looks the session up by
    // its id; without a transcript it is a loss.
    transcript = error.code === 'ENOENT' && event.hook_event_name !== 'UserPromptSubmit' ? findTranscript(claudeHome, event.session_id) : null;
    if (!transcript && (error.code !== 'ENOENT' || event.hook_event_name !== 'UserPromptSubmit')) {
      throw failure('transcript-missing', 'Transcript unavailable.');
    }
  }
  const projects = fs.realpathSync(path.join(claudeHome, 'projects'));
  if (transcript && (path.relative(projects, transcript).startsWith('..')
    || path.basename(transcript) !== event.session_id + '.jsonl')) {
    throw failure('transcript-scope', 'Transcript outside the Claude Code projects store.');
  }
  privateDirectory(store);
  privateDirectory(path.join(store, 'claude'));
  privateDirectory(path.join(store, 'claude', 'receipts'));
  if (event.hook_event_name === 'UserPromptSubmit' || event.hook_event_name === 'PreCompact') {
    const receipt = { event: event.hook_event_name, at: now(), promptId: event.prompt_id ?? null };
    // The opaque ledger identity lets the health check find receipts whose prompt was never indexed.
    if (typeof event.prompt_id === 'string') {
      const { claudePromptId } = await import('./claude-capture.mjs');
      receipt.ledgerId = claudePromptId(event.session_id, event.prompt_id);
    }
    if (event.hook_event_name === 'UserPromptSubmit') {
      if (typeof event.prompt === 'string') receipt.digest = sha(event.prompt);
      const { captureManifest } = await import('./factory-manifest.mjs');
      receipt.manifest = captureManifest(project);
    }
    fs.appendFileSync(receiptFile(store, event.session_id), JSON.stringify(receipt) + '\n', { mode: 0o600 });
    return receipt.event;
  }
  const receipts = readReceipts(store, event.session_id);
  const submits = receipts.filter(row => row.event === 'UserPromptSubmit');
  const manifests = new Map(submits.filter(row => typeof row.promptId === 'string' && row.manifest)
    .map(row => [row.promptId, row.manifest]));
  const { indexClaudeSession } = await import('./claude-capture.mjs');
  let records = [];
  // A prompt is automatic when the hook saw its submit live or this Stop names it. Earlier prompts of a
  // session that predates the hooks are indexed now, so they are reconciled.
  const options = { transcriptPath: transcript, capture: 'reconciled',
    terminalPrompt: event.hook_event_name === 'Stop' ? event.prompt_id ?? null : null,
    receipts: submits.map(row => row.digest).filter(Boolean), submits, onRecords: (value) => { records = value; } };
  let result;
  try { result = indexClaudeSession(store, options, manifests); }
  catch (error) { throw Object.assign(error, { reason: error.reason ?? 'index-failed' }); }
  if (event.hook_event_name === 'SubagentStop' && typeof event.agent_id === 'string') {
    const agentId = sha(JSON.stringify(['claude-code', event.session_id, 'agent', event.agent_id]));
    result.link = false;
    for (const { document, invocations } of records) {
      const agent = invocations.find(row => row.kind === 'agent' && row.id === agentId);
      if (agent) { result.link = !!recordAgentLink(store, document.id, agent); break; }
    }
  }
  if (event.hook_event_name === 'Stop' && typeof event.prompt_id === 'string' && transcript) {
    // A Stop can end a harness turn (a task notification, a subagent hand-back): its work belongs to the owner's
    // prompt, which the cost tree, the self-cost and the summary then name.
    const nativePrompt = records.folded?.get(event.prompt_id) ?? event.prompt_id;
    // Cost attribution first: index what is new in the session (incremental, per-file checkpoints) and refresh the
    // prompt's cost tree view. Through the aiet CLI; a failure is counted, never fatal.
    try {
      const { aiet } = await import('./aiet.mjs');
      const indexed = aiet(['capture', '--transcript', transcript], { home: store, project });
      result.costIndexed = indexed.ok === true;
      if (indexed.ok) aiet(['tree', '--prompt', nativePrompt, '--out', path.join(path.dirname(store), 'cache', 'cost-trees')], { home: store, project });
      else countCaptureFailure('cost-capture-failed', store, 'claude-code');
    } catch {
      result.costIndexed = false;
      countCaptureFailure('cost-capture-failed', store, 'claude-code');
    }
    // Zero-token closeout: the finished prompt's ledger totals and its telemetry self-cost (the engine's
    // rollup --tag telemetry of the prompt) go to a private summary file, never to stdout. This hook runs
    // asynchronously, so it waits for the CLI. A summary failure is counted but never loses the capture.
    try {
      const { claudePromptId } = await import('./claude-capture.mjs');
      const { writeStopSummary } = await import('./prompt-summary.mjs');
      const { engineSelfCost, selfCostForSummary } = await import('./self-cost.mjs');
      const id = claudePromptId(event.session_id, nativePrompt);
      const closeout = selfCostForSummary(() => engineSelfCost(store, project, { session: path.basename(transcript, '.jsonl'), nativePrompt }));
      const summary = writeStopSummary(store, id, { selfCost: closeout.selfCost, now });
      result.summary = !!summary;
      if (summary) {
        result.selfCostIndexed = closeout.stored() === true;
        if (!result.selfCostIndexed && result.costIndexed) countCaptureFailure('self-cost-not-indexed', store, 'claude-code');
      }
    } catch {
      result.summary = false;
      countCaptureFailure('summary-failed', store, 'claude-code');
    }
  }
  // Hook overhead (O18): wall time of this indexing pass, recorded privately with counts only.
  atomicWrite(path.join(store, 'claude', 'last-index.json'), { at: now(), event: event.hook_event_name, ...result,
    durationMs: Math.round(performance.now() - clock) }, true);
  if (result.traceFailures) throw Object.assign(Error('Agent trace failed validation.'), { reason: 'trace-invalid' });
  return result;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  try {
    const event = JSON.parse(fs.readFileSync(0, 'utf8'));
    await handle(event, { store, project: fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url))),
      claudeHome: process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude') });
  } catch (error) {
    // The reason is a fixed token, never a message, path or content.
    const reason = /^[a-z-]{1,32}$/.test(error?.reason ?? '') ? error.reason : 'unclassified';
    countCaptureFailure('capture-failed:' + reason, store, 'claude-code');
  }
}
