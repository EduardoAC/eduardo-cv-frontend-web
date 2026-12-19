// Claude Code hook entry. Runs asynchronously through run-node.sh and never writes to stdout, so
// nothing reaches the model's context. A submit stores only a digest of the prompt and the checkout
// manifest; Stop, SubagentStop and SessionEnd index the session from its native transcript.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { countCaptureFailure } from './capture-prompt.mjs';
import { atomicWrite, privateDirectory } from './execution-store.mjs';

const sha = (value) => createHash('sha256').update(value).digest('hex');
const handled = new Set(['UserPromptSubmit', 'Stop', 'SubagentStop', 'SessionEnd', 'PreCompact']);

export function receiptFile(store, session) {
  return path.join(store, 'claude', 'receipts', sha(session) + '.jsonl');
}

export function readReceipts(store, session) {
  const file = receiptFile(store, session);
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap(line => {
    try { return [JSON.parse(line)]; } catch { return []; }
  });
}

export async function handle(event, { store, project, claudeHome, now = () => new Date().toISOString() }) {
  if (!handled.has(event?.hook_event_name) || typeof event.session_id !== 'string') return null;
  let cwd;
  try { cwd = fs.realpathSync(event.cwd); } catch { return null; }
  if (cwd !== project && !cwd.startsWith(project + path.sep)) return null;
  const transcript = fs.realpathSync(event.transcript_path);
  const projects = fs.realpathSync(path.join(claudeHome, 'projects'));
  if (path.relative(projects, transcript).startsWith('..') || path.basename(transcript) !== event.session_id + '.jsonl') {
    throw Error('Transcript outside the Claude Code projects store.');
  }
  privateDirectory(store);
  privateDirectory(path.join(store, 'claude'));
  privateDirectory(path.join(store, 'claude', 'receipts'));
  if (event.hook_event_name === 'UserPromptSubmit' || event.hook_event_name === 'PreCompact') {
    const receipt = { event: event.hook_event_name, at: now(), promptId: event.prompt_id ?? null };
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
  const result = indexClaudeSession(store, { transcriptPath: transcript, capture: 'automatic',
    terminalPrompt: event.hook_event_name === 'Stop' ? event.prompt_id ?? null : null,
    receipts: submits.map(row => row.digest).filter(Boolean) }, manifests);
  atomicWrite(path.join(store, 'claude', 'last-index.json'), { at: now(), event: event.hook_event_name, ...result }, true);
  return result;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  try {
    const event = JSON.parse(fs.readFileSync(0, 'utf8'));
    await handle(event, { store, project: fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url))),
      claudeHome: process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude') });
  } catch {
    countCaptureFailure('capture-failed', store, 'claude-code');
  }
}
