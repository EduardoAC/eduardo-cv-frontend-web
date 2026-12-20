// Telemetry self-cost through the ai-execution-telemetry CLI (aiet.mjs): the engine's telemetry view of a prompt
// (aiet self-cost prompt, the same selection as rollup --tag telemetry). Rules come from .ai-execution-telemetry.json
// plus the package defaults; telemetry.sqlite and the gate live in the package, reached only through the CLI. This
// repo adds one check the package cannot make: each gated prompt's summary equals its evolution ledger row exactly.
// Usage:
//   self-cost.mjs instructions                 telemetry instruction bytes and tokens per client
//   self-cost.mjs gate [--prompts N] [--since ISO] [--exclude id,id]   gate over telemetry.sqlite and the ledger
//   self-cost.mjs codex-closeout --id <ledger id> [--rollout f --thread id --turn id]   Codex Stop, detached: index, summarise
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { aiet } from './aiet.mjs';
import { claudePromptId } from './claude-capture.mjs';
import { getPrompt, openLedger } from './evolution-ledger.mjs';
import { summaryFiles, writeStopSummary } from './prompt-summary.mjs';

const terminal = new Set(['completed', 'interrupted', 'failed']);
const failed = (reason) => ({ method: 'estimate', reason });

// Engine prompt ids (<client>:<session>:<native prompt>) to ledger ids, for the clients the engine indexes.
export function ledgerId(enginePrompt) {
  const match = /^(claude-code|codex):([\w-]+):([\w-]+)$/.exec(enginePrompt);
  if (!match) return null;
  return match[1] === 'claude-code' ? claudePromptId(match[2], match[3])
    : createHash('sha256').update(JSON.stringify([match[2], match[3]])).digest('hex');
}

// Stop (Claude Code), after aiet capture indexed the session: the prompt's engine self-cost for the summary.
// Never throws; stored is false when the prompt is not indexed.
export function engineSelfCost(store, project, { session, nativePrompt }) {
  const run = aiet(['self-cost', 'prompt', '--prompt', `claude-code:${session}:${nativePrompt}`], { home: store, project });
  return run.ok ? { stored: true, cost: run.result.cost } : { stored: false, cost: failed('not-indexed') };
}

// Stop (Codex), detached: index the rollout, then read the turn's engine self-cost. Tool arguments are not read,
// so telemetry calls stay unverifiable (reason arguments_encrypted). Without a rollout the summary says so.
export function codexSelfCost(store, project, { rollout = null, thread = null, turn = null } = {}) {
  if (!rollout || !thread || !turn) return { stored: null, cost: { method: 'apportioned', coverage: 'none', reason: 'codex_not_indexed' } };
  const indexed = aiet(['capture', '--client', 'codex', '--transcript', rollout], { home: store, project });
  if (!indexed.ok) return { stored: false, cost: failed('codex-capture-failed') };
  const run = aiet(['self-cost', 'prompt', '--prompt', `codex:${thread}:${turn}`], { home: store, project });
  return run.ok ? { stored: true, cost: run.result.cost } : { stored: false, cost: failed('not-indexed') };
}

// The summary's self-cost is recorded only for a terminal prompt, as a function of its ledger row.
export function selfCostForSummary(record) {
  let stored = null;
  const selfCost = (document) => {
    if (!terminal.has(document.outcome)) return null;
    const outcome = record(document);
    stored = outcome.stored;
    return outcome.cost;
  };
  return { selfCost, stored: () => stored };
}

function latestSummaries(store) {
  const latest = new Map();
  const file = path.join(store, summaryFiles.log);
  if (!fs.existsSync(file)) return latest;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { const row = JSON.parse(line); latest.set(row.id, row); } catch { /* skip a partial line */ }
  }
  return latest;
}

// The package gate (aiet gate --json), plus the ledger match of each gated prompt's latest summary.
export function gate(store, options = {}, project) {
  const args = ['gate'];
  if (options.prompts !== undefined) args.push('--prompts', String(options.prompts));
  if (options.since) args.push('--since', options.since);
  if (options.exclude?.length) args.push('--exclude', options.exclude.join(','));
  const run = aiet(args, { home: store, project });
  if (!run.result) throw Error(run.error?.message ?? 'aiet gate failed');
  const result = run.result;
  const summaries = latestSummaries(store);
  const mismatches = [];
  if (result.ids.length) {
    const ledger = openLedger(path.join(store, 'evolution'), true);
    try {
      for (const prompt of result.ids) {
        const id = ledgerId(prompt);
        const row = id && summaries.get(id);
        const usage = (id && getPrompt(ledger, id)?.usage) ?? {};
        if (!row || Object.entries(row.usage).some(([name, value]) => (usage[name] ?? null) !== value)) mismatches.push((id ?? prompt).slice(0, 12));
      }
    } finally { ledger.close(); }
  }
  return { ...result, mismatches, pass: result.pass && !mismatches.length };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [command, ...args] = process.argv.slice(2);
  const flag = (name) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  if (command === 'instructions') {
    const run = aiet(['self-cost', 'instructions'], { home: store });
    for (const share of run.result?.shares ?? []) {
      console.log(`${share.client}: ${share.bytes} B ≈ ${share.tokens} tokens per request (estimate) · `
        + share.files.map((entry) => `${entry.file} ${entry.lines} lines ${entry.bytes} B`).join(' · '));
    }
    process.exitCode = run.ok ? 0 : 3;
  } else if (command === 'gate') {
    const result = gate(store, { prompts: flag('--prompts') ? Number(flag('--prompts')) : undefined,
      since: flag('--since') ?? null, exclude: (flag('--exclude') ?? '').split(',').filter(Boolean) });
    const average = result.average;
    console.log(`Self-cost gate: ${result.pass ? 'PASS' : 'FAIL'} · ${result.prompts}/${result.required} prompts · skipped `
      + `${result.skipped.telemetryWork} telemetry-work, ${result.skipped.requested ?? 0} requested, ${result.skipped.excluded} excluded`);
    console.log(`Average telemetry self-cost per prompt (engine ${result.estimator}): `
      + ['uncached', 'cache_write', 'cache_read', 'output'].map((name) => `${name} ${average[name]}`).join(' · ')
      + ` · input-equivalent ${average.weighted} · instruction read per request ${result.perRequest.instructions}`);
    if (result.over.length) console.log(`Over limit: ${result.over.slice(0, 10).join(', ')}`);
    console.log(`Ledger match: ${result.mismatches.length ? 'MISMATCH ' + result.mismatches.join(', ') : 'exact'}`);
    process.exitCode = result.pass ? 0 : 1;
  } else if (command === 'codex-closeout' && flag('--id')) {
    // Detached from the Codex Stop hook, so the hook returns {} at once. Failures are counted, never shown.
    const { countCaptureFailure } = await import('./capture-prompt.mjs');
    try {
      const summary = selfCostForSummary(() => codexSelfCost(store, undefined,
        { rollout: flag('--rollout') ?? null, thread: flag('--thread') ?? null, turn: flag('--turn') ?? null }));
      writeStopSummary(store, flag('--id'), { selfCost: summary.selfCost });
      if (summary.stored() === false) countCaptureFailure('codex-closeout-failed', store);
    } catch { countCaptureFailure('summary-failed', store); }
  } else {
    console.error('Usage: self-cost.mjs instructions | gate [--prompts N] [--since ISO] [--exclude id,id] | codex-closeout --id <id>');
    process.exitCode = 2;
  }
}
