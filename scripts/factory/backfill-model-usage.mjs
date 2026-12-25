// Refines per-model usage after the v3 ledger migration. Idempotent: a second run changes nothing.
//
// Codex: each prompt with a private agent trace gets modelUsage per request (served or reported model),
// for the prompt and each agent, with any difference from the reconciled total as "unattributed".
// Claude Code: this checkout's transcripts are replayed through the capture adapter, which keeps the
// first capture's provenance and adds modelUsage, history and agent traces.
// Output contains counts only.
//
// Usage: backfill-model-usage.mjs [--dry-run]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { finalizeHistory, openLedger, recordHistory, recordInvocations, recordLive, transaction } from './evolution-ledger.mjs';
import { codexModelUsage } from './factory-manifest.mjs';
import { indexClaudeSession } from './claude-capture.mjs';
import { readReceipts } from './claude-receipts.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The most complete version of a prompt's trace: most usage events, then the latest finish.
export function latestTrace(directory) {
  const versions = fs.readdirSync(directory).filter((name) => /^[a-f0-9]{64}\.json$/.test(name))
    .map((name) => JSON.parse(fs.readFileSync(path.join(directory, name), 'utf8')));
  const finish = (evidence) => evidence.trace.spans.find((span) => span.id === evidence.trace.root_span_id)?.finished_at ?? '';
  return versions.sort((a, b) => b.trace.usage_events.length - a.trace.usage_events.length
    || finish(b).localeCompare(finish(a)))[0] ?? null;
}

export function backfillCodex(store, { dryRun = false } = {}) {
  const traces = path.join(store, 'agent-traces');
  const result = { traces: 0, prompts: 0, agents: 0 };
  if (!fs.existsSync(traces)) return result;
  const db = openLedger(path.join(store, 'evolution'), dryRun);
  try {
    const row = db.prepare('SELECT live, history FROM prompts WHERE id = ?');
    const agents = db.prepare("SELECT document FROM prompt_invocations WHERE prompt = ? AND kind = 'agent'");
    const work = () => {
      for (const id of fs.readdirSync(traces).filter((name) => /^[a-f0-9]{64}$/.test(name))) {
        const evidence = latestTrace(path.join(traces, id));
        if (!evidence || evidence.trace.spans.some((span) => span.runtime && span.runtime.provider !== 'codex')) continue;
        result.traces++;
        const stored = row.get(id);
        if (!stored) continue;
        for (const column of ['live', 'history']) {
          const document = JSON.parse(stored[column] ?? 'null');
          if (!document || document.provider !== 'codex') continue;
          const modelUsage = codexModelUsage(evidence, id, document.usage, document.requests);
          if (modelUsage === undefined || same(modelUsage, document.modelUsage)) continue;
          result.prompts++;
          if (dryRun) continue;
          if (column === 'live') {
            recordLive(db, { ...document, modelUsage });
            finalizeHistory(db, { ...document, modelUsage });
          } else recordHistory(db, { ...document, modelUsage });
        }
        for (const { document } of agents.all(id)) {
          const agent = JSON.parse(document);
          const requests = evidence.trace.usage_events.filter((event) => event.owner_span_id === agent.id).length;
          const modelUsage = codexModelUsage(evidence, agent.id, agent.exclusiveUsage ?? null, requests);
          if (modelUsage === undefined || same(modelUsage, agent.modelUsage)) continue;
          result.agents++;
          if (!dryRun) recordInvocations(db, id, [{ ...agent, modelUsage }]);
        }
      }
    };
    if (dryRun) work(); else transaction(db, work);
  } finally { db.close(); }
  return result;
}

export function backfillClaude(store, { claudeHome, project, dryRun = false }) {
  const directory = path.join(claudeHome, 'projects', project.replace(/[^A-Za-z0-9]/g, '-'));
  const result = { transcripts: 0, prompts: 0, written: 0, finalized: 0, traces: 0, traceFailures: 0, failedTranscripts: 0 };
  if (!fs.existsSync(directory)) return result;
  for (const name of fs.readdirSync(directory).filter((file) => /^[\w-]+\.jsonl$/.test(file))) {
    result.transcripts++;
    if (dryRun) continue;
    // Prompts the hooks receipted keep their automatic provenance.
    const submits = readReceipts(store, name.slice(0, -6)).filter((row) => row.event === 'UserPromptSubmit');
    let outcome;
    // One unreadable transcript is counted and the rest are still processed.
    try {
      outcome = indexClaudeSession(store, { transcriptPath: path.join(directory, name), capture: 'backfill',
        receipts: submits.map((row) => row.digest).filter(Boolean), submits });
    } catch { result.failedTranscripts++; continue; }
    for (const key of ['prompts', 'written', 'finalized', 'traces', 'traceFailures']) result[key] += outcome[key];
  }
  return result;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const dryRun = process.argv.includes('--dry-run');
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  const project = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
  const claudeHome = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude');
  console.log(JSON.stringify({ dryRun, codex: backfillCodex(store, { dryRun }),
    claude: backfillClaude(store, { claudeHome, project, dryRun }) }, null, 2));
}
