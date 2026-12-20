// Shim over packages/ai-execution-telemetry. Rules come from .ai-execution-telemetry.json plus the package
// defaults; the estimator, the store (telemetry.sqlite under the private telemetry root) and the gate live in
// the package. This repo adds one check the package cannot make: each gated prompt's summary equals its
// evolution ledger row exactly.
// Usage:
//   self-cost.mjs instructions                 telemetry instruction bytes and tokens per client
//   self-cost.mjs gate [--prompts N] [--since ISO] [--exclude id,id]   gate over telemetry.sqlite and the ledger
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadConfig } from '../../packages/ai-execution-telemetry/src/config.mjs';
import { formatGate, gate as storeGate } from '../../packages/ai-execution-telemetry/src/gate.mjs';
import { instructionShare as packageShare, recordSelfCost } from '../../packages/ai-execution-telemetry/src/self-cost.mjs';
import { openStore } from '../../packages/ai-execution-telemetry/src/store/store.mjs';
import { getPrompt, openLedger } from './evolution-ledger.mjs';
import { summaryFiles } from './prompt-summary.mjs';

export { claudeSelfCost, instructionSelfCost, isTelemetryTool, isTelemetryWork }
  from '../../packages/ai-execution-telemetry/src/self-cost.mjs';

const defaultRoot = fileURLToPath(new URL('../../', import.meta.url));

export const loadTelemetryRules = (root = defaultRoot) => loadConfig({ project: root }).rules;
export const instructionShare = (rules, client, root = defaultRoot) => packageShare(rules, client, root);

// Stop: persist one prompt's self-cost to telemetry.sqlite in the private telemetry root.
export function persistSelfCost(store, { id, client, provider = null, started = null, cost, rules }) {
  const db = openStore(store);
  try {
    recordSelfCost(db, { id, client, provider, started, cost, weights: provider ? rules.weights[provider] ?? null : null });
  } finally { db.close(); }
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

// The package gate over telemetry.sqlite, plus the ledger match of each gated prompt's latest summary.
export function gate(store, rules, options = {}) {
  const db = openStore(store, { readOnly: true });
  let result;
  try { result = storeGate(db, rules, options); } finally { db?.close(); }
  const summaries = latestSummaries(store);
  const mismatches = [];
  if (result.ids.length) {
    const ledger = openLedger(path.join(store, 'evolution'), true);
    try {
      for (const id of result.ids) {
        const row = summaries.get(id);
        const usage = getPrompt(ledger, id)?.usage ?? {};
        if (!row || Object.entries(row.usage).some(([name, value]) => (usage[name] ?? null) !== value)) mismatches.push(id.slice(0, 12));
      }
    } finally { ledger.close(); }
  }
  return { ...result, mismatches, pass: result.pass && !mismatches.length };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [command, ...args] = process.argv.slice(2);
  const flag = (name) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
  const rules = loadTelemetryRules();
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  if (command === 'instructions') {
    for (const client of ['claude-code', 'codex']) {
      const share = instructionShare(rules, client);
      console.log(`${client}: ${share.bytes} B ≈ ${share.tokens} tokens per request (estimate) · `
        + share.files.map((entry) => `${entry.file} ${entry.lines} lines ${entry.bytes} B`).join(' · '));
    }
  } else if (command === 'gate') {
    const result = gate(store, rules, { prompts: flag('--prompts') ? Number(flag('--prompts')) : undefined,
      since: flag('--since') ?? null, exclude: (flag('--exclude') ?? '').split(',').filter(Boolean) });
    console.log(formatGate(result, rules.gate));
    console.log(`Ledger match: ${result.mismatches.length ? 'MISMATCH ' + result.mismatches.join(', ') : 'exact'}`);
    process.exitCode = result.pass ? 0 : 1;
  } else {
    console.error('Usage: self-cost.mjs instructions | gate [--prompts N] [--since ISO] [--exclude id,id]');
    process.exitCode = 2;
  }
}
