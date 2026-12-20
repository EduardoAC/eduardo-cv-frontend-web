import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { privateFile } from './execution-store.mjs';
import { reconcileCanonical } from './canonical-accounting.mjs';
import { finalizeHistory, getPrompt, openLedger, recordInvocations, recordLive, recordManifest, recordOriginalDigest,
  sweepStopObserved, transaction } from './evolution-ledger.mjs';
import { modelUsageFromTrace, withRemainder } from './model-usage.mjs';
import { openaiUsage } from './provider-usage.mjs';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const paths = ['AGENTS.md', 'CLAUDE.md', '.ai-execution-telemetry.json', '.codex/config.toml', '.codex/hooks.json', '.codex/agents', '.codex/factory',
  '.claude/settings.json', '.claude/agents', '.claude/skills',
  '.agents/skills', '.agents/context', 'scripts/factory', 'packages/ai-execution-telemetry',
  'schemas/factory-execution-v1.0.0.schema.json'];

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
      toolConfiguration: '.codex/hooks.json', claudeHooks: '.claude/settings.json', captureSchema: 'schemas/factory-execution-v1.0.0.schema.json',
      taxonomy: 'native-archive-phase-v1',
    },
    limitations: ['Runtime configuration overrides, external tool settings and actual skill activation require separate evidence.'],
  };
}

// Per-model usage of one Codex stream from its agent trace: each request is keyed by its served (or
// reported) model, and any difference from the reconciled stream total is the "unattributed" remainder.
// Without trace evidence the ledger falls back to the single-model form.
export function codexModelUsage(evidence, streamId, total, requestCount) {
  if (!evidence?.trace) return undefined;
  const measured = modelUsageFromTrace(evidence.trace, streamId, (event) => openaiUsage(event.usage));
  if (!measured && !Number.isSafeInteger(total?.total_tokens)) return null;
  return withRemainder(total, measured ?? {}, requestCount);
}

const slug = (value) => typeof value === 'string' ? value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '';
const instant = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
const timeline = (started, finished) => ({
  started: instant(started), finished: instant(finished),
  duration: instant(started) && instant(finished) && Date.parse(finished) >= Date.parse(started)
    ? Date.parse(finished) - Date.parse(started) : null,
});

export function observedInvocations(execution, evidence, manifest) {
  const byId = new Map((evidence?.trace?.spans ?? []).map(span => [span.id, span]));
  const selected = reconcileCanonical(execution);
  const nodes = execution.delegates.map(stream => {
    const observed = byId.get(stream.id);
    const role = slug(observed?.capability?.id);
    const definition = role ? manifest?.files?.['.codex/agents/' + role + '.toml'] : null;
    const usage = selected.get(stream.id);
    return { id: stream.id, parent: stream.parent_id, kind: 'agent', capability: 'agents/' + (role || 'unknown'),
      version: observed?.capability?.version ?? definition ?? null, outcome: stream.outcome,
      ...timeline(stream.started_at, stream.finished_at), model: observed?.runtime?.reported_model ?? null,
      exclusiveUsage: usage?.exclusive ?? null, inclusiveUsage: usage?.inclusive ?? null,
      modelUsage: codexModelUsage(evidence, stream.id, usage?.exclusive ?? null, stream.requests.length) };
  });
  const tools = [execution, ...execution.delegates].flatMap(stream => stream.tools.map(tool => ({
    id: tool.id, parent: stream.id, kind: 'tool', capability: 'tools/' + (slug(tool.category) || 'unknown'),
    version: null, outcome: tool.outcome, ...timeline(tool.started_at, tool.finished_at), retryOf: tool.retry_of ?? null,
    estimatedCost: null,
  })));
  const skills = (evidence?.skill_evidence?.invocations ?? []).map(skill => ({
    id: skill.id, parent: skill.parent_invocation_id ?? skill.owner_span_id, kind: 'skill',
    owner: skill.owner_span_id, capability: 'skills/' + (slug(skill.skill) || 'unknown'),
    version: skill.version ?? null, started: instant(skill.observed_at), outcome: skill.event,
    duration: null, exclusiveUsage: null, contextFootprint: null, estimatedCost: null,
  }));
  return [...nodes, ...tools, ...skills];
}

export function canonicalDocument(execution, workflow, evidence, invocations = observedInvocations(execution, evidence)) {
  const root = reconcileCanonical(execution).get(execution.id);
  const usage = root?.exclusive;
  const inputs = execution.requests.map(({ usage }) => usage.input_tokens);
  const spans = evidence?.trace.spans ?? [];
  const rootSpan = spans.find(({ id }) => id === execution.id);
  const models = new Map(spans.filter(({ kind }) => kind === 'model_request')
    .map(({ id, runtime }) => [id, runtime?.reported_model ?? null]));
  const reported = new Set(execution.requests.map(({ id }) => models.get(id) ?? null));
  const served = new Set(execution.requests.map(({ served_model }) => served_model));
  const rootSkills = (evidence?.skill_evidence?.invocations ?? []).filter(({ owner_span_id }) => owner_span_id === execution.id);
  const capabilities = invocations.map(({ capability }) => capability).filter(value => !value.endsWith('/unknown'));
  return {
    id: execution.id, workflow, started: execution.started_at, finished: execution.finished_at,
    cutoff: execution.coverage.cutoff, outcome: rootSpan?.status === 'failed' ? 'failed' : execution.outcome, provider: 'codex',
    reportedModel: reported.size === 1 ? [...reported][0] : null,
    configuredModel: execution.configured_model,
    servedModel: served.size === 1 ? [...served][0] : null, reasoning: execution.configured_effort,
    duration: execution.elapsed_ms, usage,
    contextFootprint: usage && inputs.length && inputs.every(Number.isSafeInteger) ? Math.max(...inputs) : null,
    requests: usage ? inputs.length : null,
    delegates: execution.coverage.delegates === 'observed_links_only' ? execution.delegates.length : null,
    tools: execution.tools.length || null, skills: rootSkills.length || null, capabilities,
    hierarchy: execution.delegates.map(({ id, parent_id: parent }) => ({ id, parent })),
    modelUsage: codexModelUsage(evidence, execution.id, usage, inputs.length),
  };
}

export function indexCapture(store, file, session, manifest, evidence, firstPrompt) {
  const db = openLedger(path.join(store, 'evolution'));
  let indexed = null;
  try {
    const execution = privateFile(file);
    indexed = execution.id;
    transaction(db, () => {
      const id = manifest ? recordManifest(db, manifest) : null;
      const previous = getPrompt(db, execution.id)?.manifest;
      const storedDefinition = !manifest && previous
        ? db.prepare('SELECT document FROM manifests WHERE id = ?').get(previous) : null;
      const invocations = observedInvocations(execution, evidence,
        manifest ?? (storedDefinition ? JSON.parse(storedDefinition.document) : null));
      const document = canonicalDocument(execution, hash(JSON.stringify(['workflow', session])), evidence, invocations);
      // Hook captures are automatic; a replay by capture-health or verify-capture --reconcile is reconciled.
      // The first capture's provenance is kept, as for Claude Code.
      document.capture = getPrompt(db, execution.id)?.capture
        ?? (process.env.FACTORY_CAPTURE_SOURCE === 'reconciled' ? 'reconciled' : 'automatic');
      if (recordLive(db, document, id).changes) {
        recordInvocations(db, document.id, invocations);
        if (typeof firstPrompt === 'string' && firstPrompt.length) recordOriginalDigest(db, document.id, hash(firstPrompt));
        finalizeHistory(db, getPrompt(db, document.id));
      }
      sweepStopObserved(db);
    });
  } finally {
    db.close();
  }
  return indexed;
}
