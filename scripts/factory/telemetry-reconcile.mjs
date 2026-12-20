// Reconcile telemetry.sqlite with the evolution ledger: each Claude Code and Codex prompt's main-agent requests
// (aiet rollup --view native --by agent) must equal the ledger row's usage per token class. Subagents (and Codex
// child threads) are excluded on both sides: the ledger keeps their usage on the agent. Reads the ledger
// read-only; calls the package via its CLI. Mismatches are reported, never forced.
// Usage: telemetry-reconcile.mjs [--backfill <claude transcripts dir>] [--home <aiet home>] [--json] [--self-cost]
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { aiet } from './aiet.mjs';
import { claudePromptId } from './claude-capture.mjs';
import { getPrompt, openLedger } from './evolution-ledger.mjs';

const classes = [['cache_read', 'cached_input_tokens'], ['cache_write', 'cache_write_input_tokens'], ['uncached', 'uncached_input_tokens'],
  ['output', 'output_tokens'], ['total', 'total_tokens']];

// Ledger prompt ids: Claude Code by session and native prompt; Codex by thread and turn.
const ledgerPromptId = (client, session, prompt) => client === 'claude-code' ? claudePromptId(session, prompt)
  : createHash('sha256').update(JSON.stringify([session, prompt])).digest('hex');

export function reconcile(store, { backfill = null, project, home = store } = {}) {
  if (backfill) {
    const run = aiet(['backfill', '--transcripts', backfill], { home, project, timeout: 600_000 });
    if (!run.ok) throw Error(run.error?.message ?? 'aiet backfill failed');
  }
  const run = aiet(['rollup', '--view', 'native', '--by', 'agent'], { home, project });
  if (!run.ok) throw Error(run.error?.message ?? 'aiet rollup failed');
  const ledger = openLedger(path.join(store, 'evolution'), true);
  const prompts = [];
  try {
    for (const group of run.result.groups) {
      const match = /^(claude-code|codex):([\w-]+):([\w-]+)\/main$/.exec(group.key);
      if (!match) continue;
      const id = ledgerPromptId(match[1], match[2], match[3]);
      const usage = getPrompt(ledger, id)?.usage ?? null;
      const classesMatched = usage ? classes.filter(([ours, theirs]) => group[ours] === usage[theirs]).map(([name]) => name) : [];
      const reasoning = usage ? (usage.reasoning_output_tokens ?? null) === group.reasoning : false;
      prompts.push({ client: match[1], id: id.slice(0, 12), native: match[3].slice(0, 8), inLedger: !!usage, total: group.total, ledgerTotal: usage?.total_tokens ?? null,
        matched: classesMatched.length === classes.length && reasoning, classesMatched: classesMatched.length + (reasoning ? 1 : 0) });
    }
  } finally { ledger.close(); }
  const inLedger = prompts.filter((p) => p.inLedger);
  const byClient = Object.fromEntries(['claude-code', 'codex'].map((client) => {
    const own = prompts.filter((p) => p.client === client);
    const ledgered = own.filter((p) => p.inLedger);
    return [client, { prompts: own.length, inLedger: ledgered.length, matched: ledgered.filter((p) => p.matched).length,
      classMatches: ledgered.reduce((n, p) => n + p.classesMatched, 0), classChecks: ledgered.length * (classes.length + 1) }];
  }));
  return { byClient, prompts: prompts.length, inLedger: inLedger.length, matched: inLedger.filter((p) => p.matched).length,
    classMatches: inLedger.reduce((n, p) => n + p.classesMatched, 0), classChecks: inLedger.length * (classes.length + 1),
    mismatches: inLedger.filter((p) => !p.matched), missing: prompts.filter((p) => !p.inLedger).map((p) => p.native) };
}

// Self-cost handover check (A4): the recorded self-cost estimate (self-cost/1) beside the attribution view of the
// same prompt (aiet rollup --tag telemetry), per token class. Different estimators: reported, not asserted equal.
export function selfCostComparison(store, { project, home = store } = {}) {
  const shown = aiet(['self-cost', 'show', '--last', '100000'], { home, project });
  const native = aiet(['rollup', '--view', 'native', '--by', 'agent'], { home, project });
  if (!shown.ok || !native.ok) throw Error('aiet failed');
  const byLedger = new Map();
  for (const group of native.result.groups) {
    const match = /^(claude-code:[\w-]+):([\w-]+)\/main$/.exec(group.key);
    if (match) byLedger.set(claudePromptId(match[1].slice(12), match[2]), `${match[1]}:${match[2]}`);
  }
  const classOf = (m = {}) => ({ uncached: m['tokens.uncached'] ?? 0, cache_read: m['tokens.cache_read'] ?? 0, output: m['tokens.output'] ?? 0,
    cache_write: (m['tokens.cache_write'] ?? 0) + (m['tokens.cache_write.5m'] ?? 0) + (m['tokens.cache_write.1h'] ?? 0) });
  return shown.result.prompts.filter((p) => p.client === 'claude-code').map((p) => {
    const prompt = byLedger.get(p.id);
    const view = prompt ? aiet(['rollup', '--tag', 'telemetry', '--by', 'kind', '--prompt', prompt], { home, project }).result?.total : null;
    return { id: p.id.slice(0, 12), telemetryWork: p.telemetryWork, selfCost: classOf(p.measures.total),
      rollup: view ? { uncached: view.uncached, cache_write: view.cache_write, cache_read: view.cache_read, output: view.output } : null };
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  if (args.includes('--self-cost')) {
    for (const row of selfCostComparison(store, { home: flag('--home') ?? store })) console.log(JSON.stringify(row));
    process.exit(0);
  }
  const result = reconcile(store, { backfill: flag('--backfill') ?? null, home: flag('--home') ?? store });
  if (args.includes('--json')) console.log(JSON.stringify(result));
  else {
    console.log(`Reconciliation: ${result.matched}/${result.inLedger} prompts exact · ${result.classMatches}/${result.classChecks} class checks`
      + ` · ${result.missing.length} prompts not in the ledger`);
    for (const [client, c] of Object.entries(result.byClient)) {
      console.log(`  ${client}: ${c.matched}/${c.inLedger} exact · ${c.classMatches}/${c.classChecks} class checks · ${c.prompts - c.inLedger} not in the ledger`);
    }
    for (const p of result.mismatches.slice(0, 10)) console.log(`Mismatch ${p.client} ${p.id} (${p.native}): ${p.total} vs ledger ${p.ledgerTotal} · ${p.classesMatched} classes match`);
  }
  process.exitCode = result.mismatches.length ? 1 : 0;
}
