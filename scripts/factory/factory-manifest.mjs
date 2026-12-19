import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { privateFile } from './execution-store.mjs';
import { reconcileCanonical } from './canonical-accounting.mjs';
import { openLedger, recordLive, recordManifest, transaction } from './evolution-ledger.mjs';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const paths = ['AGENTS.md', '.codex/config.toml', '.codex/hooks.json', '.codex/agents', '.codex/factory',
  '.agents/skills', '.agents/context', 'scripts/factory', 'schemas/factory-execution-v1.0.0.schema.json'];

export function captureManifest(root) {
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  const tracked = new Set(git('ls-files', '-z', '--', ...paths).split('\0').filter(Boolean));
  const files = Object.fromEntries([...tracked].sort().map((file) => {
    const source = path.join(root, file);
    const stat = fs.lstatSync(source, { throwIfNoEntry: false });
    return [file, stat?.isFile() ? hash(fs.readFileSync(source)) : null];
  }));
  return {
    version: 1, repositoryCommit: git('rev-parse', 'HEAD').trim(),
    evidence: 'checkout_files_at_submission', files,
    policies: {
      orchestration: '.codex/factory/routing.json', modelsAndReasoning: '.codex/config.toml',
      learning: '.codex/factory/PROJECT-LEARNING.md', contextRetrieval: 'AGENTS.md',
      qualityGates: '.codex/factory/VALIDATION-STRATEGY.md',
      toolConfiguration: '.codex/hooks.json', captureSchema: 'schemas/factory-execution-v1.0.0.schema.json',
      taxonomy: 'native-archive-phase-v1',
    },
    limitations: ['Runtime configuration overrides, external tool settings and actual skill activation require separate evidence.'],
  };
}

export function canonicalDocument(execution, workflow) {
  const root = reconcileCanonical(execution).get(execution.id);
  const usage = root?.exclusive;
  const inputs = execution.requests.map(({ usage }) => usage.input_tokens);
  const served = new Set(execution.requests.map(({ served_model }) => served_model));
  return {
    id: execution.id, workflow, started: execution.started_at, finished: execution.finished_at,
    cutoff: execution.coverage.cutoff, outcome: execution.outcome, provider: 'codex',
    configuredModel: execution.configured_model,
    servedModel: served.size === 1 ? [...served][0] : null, reasoning: execution.configured_effort,
    duration: execution.elapsed_ms, usage,
    contextFootprint: usage && inputs.length && inputs.every(Number.isSafeInteger) ? Math.max(...inputs) : null,
    requests: usage ? inputs.length : null,
    delegates: execution.coverage.delegates === 'observed_links_only' ? execution.delegates.length : null,
    tools: execution.tools.length || null,
    hierarchy: execution.delegates.map(({ id, parent_id: parent }) => ({ id, parent })),
  };
}

export function indexCapture(store, file, session, manifest) {
  const db = openLedger(path.join(store, 'evolution'));
  try {
    const execution = privateFile(file);
    transaction(db, () => {
      const id = manifest ? recordManifest(db, manifest) : null;
      recordLive(db, canonicalDocument(execution, hash(JSON.stringify(['workflow', session]))), id);
    });
  } finally {
    db.close();
  }
}
