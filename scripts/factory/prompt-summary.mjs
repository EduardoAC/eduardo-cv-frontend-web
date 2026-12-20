// Zero-token closeout. After Stop has written a prompt's ledger row, the hook writes a short summary of
// that row outside the model's context: last-prompt.txt (overwritten) and prompt-summaries.jsonl
// (append-only, one line per prompt revision). The totals are copied from the ledger, never recomputed,
// so they equal the Stop total by construction. Self-cost is the engine's attribution from self-cost.mjs.
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getPrompt, openLedger } from './evolution-ledger.mjs';
import { privateDirectory } from './execution-store.mjs';

const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const terminal = new Set(['completed', 'interrupted', 'failed']);
const usageNames = ['total_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'uncached_input_tokens',
  'output_tokens', 'reasoning_output_tokens'];

export const summaryFiles = { text: 'last-prompt.txt', log: 'prompt-summaries.jsonl' };

// A summary is written only for a terminal prompt whose ledger row carries a total.
export function promptSummary(document, selfCost = null) {
  if (!document || !terminal.has(document.outcome) || !Number.isSafeInteger(document.usage?.total_tokens)) return null;
  const usage = Object.fromEntries(usageNames.map((name) => [name, document.usage[name] ?? null]));
  const input = document.usage.input_tokens;
  return {
    id: document.id, workflow: document.workflow, client: document.client ?? null, provider: document.provider ?? null,
    model: document.servedModel ?? document.reportedModel ?? null, outcome: document.outcome,
    started: document.started ?? null, finished: document.finished ?? null, duration: document.duration ?? null,
    requests: document.requests ?? null, usage,
    cacheHitRatio: Number.isSafeInteger(input) && input > 0 && Number.isSafeInteger(usage.cached_input_tokens)
      ? Math.round(10_000 * usage.cached_input_tokens / input) / 10_000 : null,
    selfCost,
  };
}

const n = (value) => Number.isSafeInteger(value) ? value.toLocaleString('en-GB') : 'n/a';
const minutes = (ms) => Number.isSafeInteger(ms) ? Math.floor(ms / 60_000) + 'm' + String(Math.round(ms / 1000) % 60).padStart(2, '0') + 's' : 'n/a';

// At most five lines, plain text, no prompt content.
export function formatSummary(summary) {
  const u = summary.usage;
  const lines = [
    `Prompt ${summary.started ?? 'n/a'} · ${summary.client ?? 'unknown'} · ${summary.model ?? 'unknown'} · ${summary.outcome} · `
      + `${n(summary.requests)} requests · ${minutes(summary.duration)}`,
    `Tokens ${n(u.total_tokens)} = cache read ${n(u.cached_input_tokens)} · cache write ${n(u.cache_write_input_tokens)} · `
      + `uncached ${n(u.uncached_input_tokens)} · output ${n(u.output_tokens)}`
      + (Number.isSafeInteger(u.reasoning_output_tokens) ? ` (reasoning ${n(u.reasoning_output_tokens)})` : ''),
    `Cache hit ${summary.cacheHitRatio === null ? 'n/a' : (100 * summary.cacheHitRatio).toFixed(1) + '%'}`
      + (summary.selfCost?.prompt?.weighted != null ? ` · input-equivalent ${n(summary.selfCost.prompt.weighted)}` : ''),
  ];
  const c = summary.selfCost?.telemetry;
  lines.push(c
    ? `Telemetry self-cost (attributed): cache read ${n(c.cache_read)} · cache write ${n(c.cache_write)} · uncached ${n(c.uncached)}`
      + ` · output ${n(c.output)}` + (c.weighted != null ? ` · input-equivalent ${n(c.weighted)}` : '')
    : 'Telemetry self-cost: unavailable' + (summary.selfCost?.reason ? ` (${summary.selfCost.reason})` : ''));
  return lines.join('\n') + '\n';
}

function writeText(file, text) {
  const temporary = path.join(path.dirname(file), '.write-' + randomUUID());
  fs.writeFileSync(temporary, text, { mode: 0o600, flag: 'wx' });
  try { fs.renameSync(temporary, file); } finally { fs.rmSync(temporary, { force: true }); }
}

// The newest line for a prompt decides whether this revision is new. Only the file's tail is read.
function lastRevision(file, id) {
  if (!fs.existsSync(file)) return null;
  const size = fs.statSync(file).size;
  const length = Math.min(size, 262_144);
  const buffer = Buffer.alloc(length);
  const handle = fs.openSync(file, 'r');
  try { fs.readSync(handle, buffer, 0, length, size - length); } finally { fs.closeSync(handle); }
  const lines = buffer.toString('utf8').split('\n').filter(Boolean).reverse();
  for (const line of lines) {
    try { const row = JSON.parse(line); if (row.id === id) return row.revision; } catch { /* A cut first line. */ }
  }
  return null;
}

// Reads the prompt's ledger row and writes the summary. Returns the summary, or null when the prompt
// is not terminal yet. selfCost is a value, or a function of the ledger document. A replay of the same revision rewrites the text file but appends nothing.
export function writeStopSummary(store, promptId, { selfCost = null, now = () => new Date().toISOString() } = {}) {
  const db = openLedger(path.join(store, 'evolution'), true);
  let document;
  try { document = getPrompt(db, promptId); } finally { db.close(); }
  const summary = promptSummary(document, typeof selfCost === 'function' && document ? selfCost(document) : selfCost);
  if (!summary) return null;
  privateDirectory(store);
  const revision = digest({ ...summary, selfCost: undefined });
  const log = path.join(store, summaryFiles.log);
  if (lastRevision(log, summary.id) !== revision) {
    fs.appendFileSync(log, JSON.stringify({ at: now(), revision, ...summary }) + '\n', { mode: 0o600 });
  }
  writeText(path.join(store, summaryFiles.text), formatSummary(summary));
  return summary;
}
