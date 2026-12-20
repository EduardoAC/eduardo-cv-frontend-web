import fs from 'node:fs';
import { exportCapability, fromPublishedExecution, fromTelemetryExport } from './execution-breakdown.mjs';
import { capabilities as approvedCapabilities, readApprovedBreakdowns, validateExportBreakdown } from './execution-breakdown-schema.mjs';
import { promptRows } from './evolution-ledger.mjs';
import { classify, loadRules } from './classify-history.mjs';
import { belongsToProvider } from './model-registry.mjs';
import { dominantModel } from './model-usage.mjs';

export const publicVersion = /^(?:[a-f0-9]{64}|\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)$/;

const contents = new URL('../../content/factory/', import.meta.url);
const read = file => JSON.parse(fs.readFileSync(new URL(file, contents), 'utf8'));
const archive = read('archive-v1.json');
const inventory = read('inventory-v1.1.0.json');
const evidence = read('evolution-evidence-v1.json');
const evolution = read('evolution-v1.1.0.json');
const receiptFiles = new URL('prompt-receipts/', contents);
const promptReceipts = [...evolution.executions, ...fs.readdirSync(receiptFiles).sort()
  .filter(file => file.endsWith('.json')).map(file => read('prompt-receipts/' + file))];
const date = value => value?.slice(0, 10) ?? null;
const number = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
const total = usage => number(usage?.total_tokens);
const historicalModels = new Set(archive.models.map(row => row.model).filter(model => model !== 'Unattributed'));
const terminal = new Set(['completed', 'failed', 'interrupted']);
const classificationRules = loadRules();
const kinds = ['agents', 'skills', 'tools'];
const bucketTypes = ['day', 'week', 'month'];
const entityById = new Map(inventory.entities.map(entity => [entity.kind + '/' + entity.slug, entity]));
const taxonomyLabels = new Set(['Discovery', 'Implementation', 'Testing', 'Review', 'Corrective work',
  'Telemetry development', 'Planning', 'engineering', 'documentation', 'architecture', 'frontend',
  'research', 'small', 'medium', 'large', 'factory', 'website', 'editorial']);
const coverage = (eligibleCount, measuredCount, provisionalCount = 0) => ({
  eligibleCount, measuredCount, provisionalCount, unknownCount: eligibleCount - measuredCount - provisionalCount,
});
const emptyCoverage = coverage(0, 0);
const sum = values => {
  const known = values.filter(value => value !== null);
  return known.length ? known.reduce((accumulated, value) => accumulated + value, 0) : null;
};
const by = (rows, key) => {
  const groups = new Map();
  for (const row of rows) {
    const name = key(row);
    const list = groups.get(name) ?? [];
    if (!groups.has(name)) groups.set(name, list);
    list.push(row);
  }
  return groups;
};
const range = dates => {
  const sorted = dates.filter(Boolean).sort();
  return { from: sorted[0] ?? null, through: sorted.at(-1) ?? null };
};
const usageObject = value => ({
  totalTokens: total(value), inputTokens: number(value?.input_tokens), cachedInputTokens: number(value?.cached_input_tokens),
  uncachedInputTokens: number(value?.uncached_input_tokens)
    ?? (number(value?.input_tokens) !== null && number(value?.cached_input_tokens) !== null
      && value.cached_input_tokens <= value.input_tokens ? value.input_tokens - value.cached_input_tokens : null),
  outputTokens: number(value?.output_tokens), reasoningTokens: number(value?.reasoning_output_tokens),
});

function bucket(day, period) {
  const start = new Date(day + 'T00:00:00.000Z');
  if (period === 'month') start.setUTCDate(1);
  if (period === 'week') start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  const end = new Date(start);
  if (period === 'month') end.setUTCMonth(start.getUTCMonth() + 1);
  else end.setUTCDate(start.getUTCDate() + (period === 'week' ? 7 : 1));
  return { bucketStartUtc: start.toISOString(), bucketEndUtc: end.toISOString() };
}

function periods(rows, project) {
  return Object.fromEntries(bucketTypes.map(period => {
    const grouped = by(rows, row => bucket(row.day, period).bucketStartUtc);
    return [period, Array.from(grouped).sort(([a], [b]) => a.localeCompare(b))
      .map(([day, group]) => ({ ...bucket(day.slice(0, 10), period), ...project(group) }))];
  }));
}

// A model slice (see modelCohorts) may carry another model's share of a prompt's tokens without
// counting the prompt itself: countsPrompt false adds tokens but no prompt to the denominators.
function tokenPoint(rows) {
  const prompts = rows.filter(row => row.countsPrompt !== false);
  const measured = prompts.filter(row => total(row.usage) !== null).length;
  const tokenSum = sum(rows.map(row => total(row.usage)));
  return {
    trackedPromptCount: prompts.length, measuredPromptCount: measured, tokenSum,
    meanTokens: measured ? tokenSum / measured : null, coverage: coverage(prompts.length, measured),
  };
}

// Provider is part of the model identity, so Claude and OpenAI models never share a cohort.
const providerLabels = { codex: 'Codex', anthropic: 'Claude Code' };

// A model is public only when it is permitted (historical archive models or owner-approved labels) and is
// not registered to another provider, so an approved Claude label never names a Codex row or the reverse.
// A prompt served by several models belongs to its dominant model.
const permitted = (row, model, permittedModels) => typeof model === 'string' && Object.hasOwn(providerLabels, row.provider)
  && belongsToProvider(row.provider, model) && permittedModels.has(model);
const cohortOf = (row, model, permittedModels) => permitted(row, model, permittedModels) ? row.provider + ':' + model : 'unknown';

function modelId(row, permittedModels) {
  const dominant = dominantModel(row.modelUsage);
  if (dominant && (permitted(row, dominant, permittedModels) || Object.keys(row.modelUsage).length > 1)) {
    return cohortOf(row, dominant, permittedModels);
  }
  // A single-model record keeps the earlier choice: the served model, else the reported model.
  const choice = ['servedModel', 'reportedModel'].map(key => row[key]).find(value => permitted(row, value, permittedModels));
  return cohortOf(row, choice, permittedModels);
}

// Model cohorts without double counting: each prompt counts once, in its dominant model's cohort, and its
// tokens are split across the models that served them (an unattributed remainder stays in "unknown").
// The slices of one prompt sum exactly to its total, so every model cohort adds up to the all-models total.
export function modelCohorts(rows, permittedModels) {
  const cohorts = new Map();
  const put = (id, row) => {
    if (!cohorts.has(id)) cohorts.set(id, []);
    cohorts.get(id).push(row);
  };
  for (const row of rows) {
    const home = modelId(row, permittedModels);
    const entries = Object.entries(row.modelUsage ?? {});
    if (!entries.length || total(row.usage) === null) {
      put(home, row);
      continue;
    }
    const slices = new Map();
    for (const [model, entry] of entries) {
      const id = model === 'unattributed' ? 'unknown' : cohortOf(row, model, permittedModels);
      slices.set(id, (slices.get(id) ?? 0) + (total(entry.usage) ?? 0));
    }
    if (!slices.has(home)) slices.set(home, 0);
    for (const [id, tokens] of slices) put(id, { ...row, usage: { total_tokens: tokens }, countsPrompt: id === home });
  }
  return cohorts;
}

const modelLabel = id => {
  const split = id.indexOf(':');
  return id === 'unknown' ? 'Model unavailable' : id.slice(split + 1) + ' (' + providerLabels[id.slice(0, split)] + ')';
};

function approvedPromptDatasets(disclosures, cutoff) {
  const breakdowns = readApprovedBreakdowns(promptReceipts);
  return promptReceipts.filter(execution => Date.parse(execution.cutoff) <= Date.parse(cutoff)).map(execution => {
    const report = breakdowns.get(execution.id) ?? fromPublishedExecution(execution);
    const root = report.nodes.find(row => row.kind === 'prompt' && row.parent === null);
    if (!root) throw Error('Approved execution projection is missing its root.');
    const nodes = by(report.nodes, row => row.parent);
    const models = new Map(execution.streams.map((stream, index) => ['b' + index, stream.model]));
    const actual = (row, kind) => {
      const entity = entityById.get(kind + '/' + row.capability);
      return { slug: entity?.slug ?? null, name: entity?.label ?? 'Unattributed ' + kind.slice(0, -1),
        invocationCount: kind === 'tools' ? report.legacyTools?.[row.id]?.invocations ?? 1 : 1,
        duration: row.duration ?? null, attributionBasis: 'published execution receipt',
        exclusiveTokens: row.exclusive ?? null, estimatedCost: null };
    };
    const picks = (entries, kind) => (entries ?? []).filter(row => row.kind === kind)
      .map(row => actual(row, kind + 's'));
    const summary = kind => Array.from(by(picks(report.nodes, kind), row => row.name), ([name, found]) => ({
      name, slug: found[0].slug, invocationCount: found.reduce((accumulated, row) => accumulated + row.invocationCount, 0),
      duration: sum(found.map(row => row.duration)), estimatedCost: null,
    }));
    const rootStream = execution.streams.find(stream => stream.parent === null);
    const usage = usageObject(rootStream?.exclusive);
    // Same rule as the published execution breakdown: tokens allocated to children with measured usage.
    // Children without measured usage allocate nothing, so their share stays within the unallocated total.
    const attributedRoot = (nodes.get(root.id) ?? []).filter(row => ['direct', 'skill', 'tool'].includes(row.kind))
      .map(row => number(row.exclusive)).filter(value => value !== null).reduce((total, value) => total + value, 0);
    const disjoint = root.exclusive !== null && attributedRoot !== null && attributedRoot <= root.exclusive
      ? attributedRoot : null;
    const detailCoverage = coverage(1, usage.totalTokens === null ? 0 : 1);
    const detail = {
      publicSlug: execution.id, workflow: null, workflowVersion: null,
      // Published receipts are written only by the Codex capture pipeline, so a receipt without a provider is Codex.
      // A provider value that is present but not recognised is shown as unknown.
      orchestrator: { provider: providerLabels[execution.provider ?? 'codex'] ?? 'Unknown', model: rootStream?.model ?? null },
      usage, duration: execution.duration ?? null, outcome: execution.outcome ?? null,
      originalPromptDisclosure: disclosures.get(execution.id) ?? { status: 'withheld' },
      directInvocations: { skills: picks(nodes.get(root.id), 'skill'), tools: picks(nodes.get(root.id), 'tool') },
      agentExecutions: report.nodes.filter(row => row.kind === 'agent').map(row => ({
        ...actual(row, 'agents'), id: row.id, parent: row.parent === root.id ? null : row.parent,
        version: null, model: models.get(row.id) ?? null, outcome: row.status, duration: row.duration,
        exclusiveTokens: row.exclusive, inclusiveTokens: row.inclusive, exclusiveEstimatedCost: null, inclusiveEstimatedCost: null,
        skills: picks(nodes.get(row.id), 'skill'), tools: picks(nodes.get(row.id), 'tool'),
      })),
      skillsSummary: summary('skill'), toolsSummary: summary('tool'),
      reconciliation: { totalTokens: root.exclusive, exclusiveTokens: disjoint,
        unallocatedTokens: disjoint === null ? null : root.exclusive - disjoint,
        estimatedCost: null, exclusiveEstimatedCost: null, unallocatedEstimatedCost: null,
        costMethod: 'No approved rate evidence for this receipt' },
      coverage: detailCoverage,
    };
    return { detail, record: { slug: execution.id, title: execution.label ?? 'Automatic hook verification',
      approvedDate: date(execution.cutoff), category: null, workflow: null, modelId: rootStream?.model ?? null,
      usage, estimatedCost: null, coverage: detailCoverage, outcome: execution.outcome ?? null } };
  });
}

function addOriginalEvidence(put, published) {
  const delivery = evolution.feature.delivery;
  const rows = delivery.details.prompts;
  const scope = 'Original Evolution delivery root prompt cohort';
  const sourceCutoffUtc = new Date(delivery.through).toISOString();
  const coverage = { eligibleCount: rows.length, measuredCount: rows.length, provisionalCount: 0, unknownCount: 0 };
  const views = [
    ['Cached input', row => row.usage.cached_input_tokens],
    ['Uncached input', row => row.usage.input_tokens - row.usage.cached_input_tokens],
    ['Output', row => row.usage.output_tokens],
  ];
  const slices = views.map(([label, accessor]) => ({
    label, attributionBasis: 'disjoint root counter', value: rows.reduce((accumulated, row) => accumulated + accessor(row), 0),
  }));
  const total = rows.reduce((accumulated, row) => accumulated + row.usage.total_tokens, 0);
  if (slices.reduce((accumulated, row) => accumulated + row.value, 0) !== total) throw Error('Original Evolution root usage differs.');
  const approvedPromptRefs = published.filter(row => rows.some(prompt => date(prompt.cutoff) === row.approvedDate
    && prompt.usage.total_tokens === row.usage.totalTokens)).map(row => row.slug);
  put('overview/original-evolution-consumption.json', { scope, sourceCutoffUtc, total, unit: 'tokens', slices, unallocated: 0, coverage }, { scope, coverage });
  put('overview/original-evolution-agents.json', { scope, sourceCutoffUtc,
    agents: delivery.reviewers.map(row => ({ slug: row.slug, name: row.role, invocationCount: row.windows,
      distinctPromptCount: null, measuredUsage: { totalTokens: row.tokens }, estimatedCost: null,
      attributionBasis: 'Separate reviewer windows; possible overlap with root usage', coverage: emptyCoverage })),
    orchestration: null, unallocated: null, coverage,
  }, { scope, coverage });
  put('overview/original-evolution-prompts.json', { scope, sourceCutoffUtc, trackedPromptCount: rows.length, measuredPromptCount: rows.length,
    approvedPromptRefs, reconciliation: { totalTokens: total, basis: 'approved root-only receipt counters' } }, { scope, coverage });
}

function categoryData(promptCohort, allowedModels) {
  const dimensions = [...classificationRules.dimensions, 'category', 'workflow', 'version'];
  const enriched = promptCohort.map(row => ({ row, derived: classify(row, classificationRules).dimensions }));
  const safeLabel = (dimension, { row, derived }) => {
    // Opaque workflow and execution-manifest keys do not identify a public workflow or release.
    if (dimension === 'workflow' || dimension === 'version') return 'Unknown';
    if (dimension === 'outcome') return row.outcome;
    return [row[dimension], derived[dimension]?.value].find(value => taxonomyLabels.has(value)) ?? 'Unknown';
  };
  const categories = dimensions.flatMap(dimension => Array.from(by(enriched, entry => safeLabel(dimension, entry)),
    ([label, entries]) => {
      const records = entries.map(({ row }) => row);
      return { id: dimension + ':' + label, dimension, label, ...tokenPoint(records), periods: periods(records, tokenPoint) };
    }));
  const modelPosition = categories.findIndex(row => row.dimension === 'workflow');
  const models = Array.from(modelCohorts(promptCohort, allowedModels), ([id, records]) => {
    const label = id === 'unknown' ? 'Unknown' : modelLabel(id);
    return { id: 'model:' + label, dimension: 'model', label, ...tokenPoint(records), periods: periods(records, tokenPoint) };
  });
  categories.splice(modelPosition < 0 ? categories.length : modelPosition, 0, ...models);
  return { taxonomyVersion: classificationRules.taxonomyVersion, categories,
    periods: periods(promptCohort, tokenPoint), coverage: tokenPoint(promptCohort).coverage };
}

function addComparisonEvidence(put, cutoff) {
  const { reviewedThroughUtc, provider, model, effort, pairs } = evidence.matchedExecution;
  const comparisons = cutoff >= reviewedThroughUtc ? pairs.map(pair => ({
    id: pair.id, title: pair.title, sampleSize: 1, provider, model, effort,
    cache: pair.cachedInputTokens + ' cached input tokens in each arm',
    rubric: pair.rubric, quality: pair.quality, status: 'Independently accepted',
    basis: 'Baseline planning versus combined guidance on the same engineering case and starting state',
    baseline: { meanTokens: pair.baseline, cachedInputTokens: pair.cachedInputTokens },
    candidate: { meanTokens: pair.candidate, cachedInputTokens: pair.cachedInputTokens },
    tokensSavedPerAcceptedExecution: pair.baseline - pair.candidate, estimatedSavings: null, currency: null,
  })) : [];
  put('analytics/efficiency-evidence.json', { comparisons, coverage: coverage(comparisons.length, comparisons.length),
    methodology: comparisons.length
      ? 'Three bounded matched cases compare baseline planning with combined guidance. Token differences include input and output. Recurring savings, individual effects and expenditure remain unavailable.'
      : 'No matched execution comparison has been approved for this snapshot.' });
  const improvements = evidence.recordedChanges.filter(row => row.changedOn <= date(cutoff)).map(row => ({
    ...row, investmentTokens: null, tokensSavedPerAcceptedExecution: null, executionsToRecover: null,
  }));
  const releaseDate = date(evolution.feature.setupThrough);
  const versions = releaseDate <= date(cutoff) ? [{
    version: evolution.version, changedOn: releaseDate, label: 'Published evolution evidence',
    basis: 'Recorded evidence checkpoint. Execution-time versions cannot be inferred from this release.',
  }] : [];
  put('analytics/evolution.json', { versions, improvements, comparisons: [],
    coverage: coverage(improvements.length, 0) });
}

function capabilityRelationships(invocations) {
  const relationships = new Map();
  const crossKind = (left, right) => entityById.get(left).kind !== entityById.get(right).kind;
  const pairKey = (left, right) => left < right ? left + '|' + right : right + '|' + left;
  const addLink = (source, target, relationshipBasis, direction, evidence) => {
    const key = source + '|' + target;
    const group = relationships.get(key) ?? new Map();
    const type = relationshipBasis + '|' + direction;
    const link = group.get(type) ?? { relationshipBasis, direction, evidence: [] };
    link.evidence.push(...evidence);
    group.set(type, link);
    relationships.set(key, group);
  };
  for (const promptInvocations of by(invocations, row => row.prompt).values()) {
    const indexed = new Map(promptInvocations.map(row => [row.id, row]));
    const known = promptInvocations.filter(row => entityById.has(row.capability));
    const linkedPairs = new Set();
    for (const child of known) {
      const visited = new Set([child.id]);
      const related = new Set();
      let ancestor = indexed.get(child.parent);
      while (ancestor && !visited.has(ancestor.id)) {
        visited.add(ancestor.id);
        const capability = ancestor.capability;
        if (entityById.has(capability) && crossKind(capability, child.capability) && !related.has(capability)) {
          related.add(capability);
          linkedPairs.add(pairKey(capability, child.capability));
          const basis = ancestor.id === child.parent ? 'Direct invocation' : 'Delegated invocation';
          addLink(capability, child.capability, basis, 'outbound', [child]);
          addLink(child.capability, capability, basis, 'inbound', [child]);
        }
        ancestor = indexed.get(ancestor.parent);
      }
    }
    const capabilities = [...by(known, row => row.capability)].sort(([left], [right]) => left.localeCompare(right));
    for (const [index, [left, leftInvocations]] of capabilities.entries()) {
      for (const [right, rightInvocations] of capabilities.slice(index + 1)) {
        if (!crossKind(left, right) || linkedPairs.has(pairKey(left, right))) continue;
        const evidence = [...leftInvocations, ...rightInvocations];
        const basis = 'Co-occurrence in the same prompt';
        addLink(left, right, basis, 'shared', evidence);
        addLink(right, left, basis, 'shared', evidence);
      }
    }
  }
  return relationships;
}

function addCapabilities(db, put, cohort, published, cutoff) {
  const ids = new Map(cohort.map(row => [row.id, row]));
  const indexed = db.prepare('PRAGMA user_version').get().user_version >= 2;
  const indexedInvocations = indexed ? db.prepare('SELECT prompt, document FROM prompt_invocations ORDER BY prompt, id').all()
    .flatMap(({ prompt, document }) => {
      const parent = ids.get(prompt);
      const row = JSON.parse(document);
      return parent && (row.started ?? parent.started) <= cutoff
        ? [{ ...row, prompt, day: date(row.started) ?? parent.day }] : [];
    }) : [];
  const invocationRows = indexedInvocations.filter(row => entityById.has(row.capability));
  const relationships = capabilityRelationships(indexedInvocations);
  const archiveByEntity = by(archive.capabilities, row => row.capability);
  const calls = by(invocationRows, row => row.capability);
  const recordedPrompts = new Map();
  for (const row of cohort) for (const capability of row.capabilities ?? []) {
    const group = recordedPrompts.get(capability) ?? new Set();
    if (!recordedPrompts.has(capability)) recordedPrompts.set(capability, group);
    group.add(row.id);
  }
  const catalogue = { agents: [], skills: [], tools: [] };
  for (const entity of inventory.entities) {
    const id = entity.kind + '/' + entity.slug;
    const observed = calls.get(id) ?? [];
    const earliestObservedDay = range(observed.map(row => row.day)).from;
    const historical = (archiveByEntity.get(id) ?? []).filter(row =>
      row.day + 'T23:59:59.999Z' <= cutoff && (!earliestObservedDay || row.day < earliestObservedDay));
    const stored = new Set([...recordedPrompts.get(id) ?? [], ...observed.map(row => row.prompt)]);
    const invocationCount = observed.length + historical.reduce((n, row) => n + row.count, 0);
    const amounts = observed.map(row => total(row.exclusiveUsage));
    const known = amounts.filter(value => value !== null).length;
    const seen = coverage(invocationCount, known);
    const times = range([...observed.map(row => row.day), ...historical.map(row => row.day)]);
    const label = { slug: entity.slug, name: entity.label, version: inventory.version,
      distinctPromptCount: stored.size > 0 ? stored.size : invocationCount ? null : 0, invocationCount,
      dateRange: times, observedUsage: { totalTokens: sum(amounts) }, estimatedCost: null, coverage: seen };
    catalogue[entity.kind].push(label);
    const versions = Array.from(new Set(observed.flatMap(row => publicVersion.test(row.version ?? '') ? [row.version] : []))).sort()
      .map(version => ({ version }));
    const base = id + '/';
    const combined = [...historical.map(row => ({ day: row.day, count: row.count, prompt: null, value: null })),
      ...observed.map(row => ({ day: row.day, count: 1, prompt: row.prompt, value: total(row.exclusiveUsage) }))];
    put(base + 'overview.json', { ...label, duration: sum(observed.map(row => number(row.duration))),
      usage: label.observedUsage, versions, directInvocationCount: observed.length ? observed.filter(row => row.parent === row.prompt).length : null,
      failureCount: observed.length ? observed.filter(row => row.outcome === 'failed').length : null,
      retryCount: observed.length ? observed.filter(row => row.retryOf).length : null,
      approvedPromptRefs: published.filter(row => row.detail[{
        agents: 'agentExecutions', skills: 'skillsSummary', tools: 'toolsSummary',
      }[entity.kind]].some(item => item.slug === entity.slug)).map(row => row.record.slug) }, { coverage: seen });
    const timePoints = group => {
      const invocationCount = group.reduce((n, row) => n + row.count, 0);
      const measuredCount = group.filter(row => row.value !== null).length;
      const distinct = new Set(group.flatMap(row => row.prompt ? [row.prompt] : [])).size;
      return { invocationCount, distinctPromptCount: distinct || null, measuredCount, coverage: coverage(invocationCount, measuredCount) };
    };
    put(base + 'activity.json', { periods: periods(combined, timePoints), coverage: seen }, { coverage: seen });
    put(base + 'cost.json', { periods: periods(combined, group => ({
      ...timePoints(group), observedTokens: sum(group.map(row => row.value)),
      estimatedCost: null, perMeasuredExecutionCost: null, attributionBasis: 'exclusive observed requests',
    })), costMethod: 'Unavailable', coverage: seen }, { coverage: seen });
    for (const kind of kinds.filter(group => group !== entity.kind)) {
      const related = inventory.entities.filter(entry => entry.kind === kind).flatMap(entry => {
        const links = relationships.get(id + '|' + entry.kind + '/' + entry.slug);
        return [...(links?.values() ?? [])].map(({ relationshipBasis, direction, evidence }) => {
          const dates = range(evidence.map(row => row.day));
          const attributed = direction === 'shared' ? [] : evidence;
          const tokens = attributed.map(row => total(row.exclusiveUsage));
          return { slug: entry.slug, name: entry.label, relationshipBasis, direction,
            invocationCount: evidence.length, distinctPromptCount: new Set(evidence.map(row => row.prompt)).size,
            firstUseBucket: dates.from, lastUseBucket: dates.through, duration: sum(attributed.map(row => number(row.duration))),
            observedUsage: { totalTokens: sum(tokens) },
            attributionBasis: direction === 'shared' ? 'No costs attributed to co-occurrence' : 'Exclusive child observations. Relationships can overlap.',
            estimatedCost: null, coverage: coverage(evidence.length, tokens.filter(value => value !== null).length) };
        });
      });
      put(base + kind + '.json', { relationships: related, coverage: coverage(related.length,
        related.filter(row => row.coverage.measuredCount > 0).length) });

    }
  }
  for (const kind of kinds) put(kind + '/index.json', { capabilities: catalogue[kind], coverage: coverage(catalogue[kind].length, 0) });
  put('analytics/capability-breakdown.json', { ...catalogue, unallocated: null, coverage: coverage(inventory.entities.length, 0) });
}

// Token attribution from the public telemetry export (readTelemetryExport), mapped onto the breakdown model:
// per client, native totals (exact), cache-hit ratio, cache rebuilds by reason, telemetry self-cost, the shared
// share against its ceiling and calibration uncertainty, and origins by agent, skill and tool. Shares by origin
// are apportioned estimates; Codex context carry is labelled a low-confidence estimate.
const clientLabels = { 'claude-code': 'Claude Code', codex: 'Codex' };
const ratio = (part, whole) => whole ? Math.round(10_000 * part / whole) / 10_000 : null;
const percent = value => value === null || value === undefined ? 'unavailable' : (100 * value).toFixed(1) + '%';
// Self-cost steps the trend is read against, by UTC day: public analytics carry days, never a time of day. The
// export carries the day only too, so the step's own day holds prompts from both sides and is reported apart.
export const selfCostStep = { label: 'Step 1', day: '2026-12-20' };
const telemetryClasses = ['tokens.cache_read', 'tokens.cache_write', 'tokens.uncached', 'tokens.output'];
const classTotal = measures => telemetryClasses.reduce((n, measure) => n + (measures?.[measure]?.value ?? 0), 0);
const middle = values => {
  if (!values.length) return null;
  const sorted = [...values].sort((x, y) => x - y);
  return sorted[Math.floor((sorted.length - 1) / 2)];
};
const upper = values => values.length ? [...values].sort((x, y) => x - y)[Math.min(values.length - 1, Math.floor(0.9 * (values.length - 1) + 0.5))] : null;

/** Per-prompt public rows (export/v1.2 rollup-prompt.json) as a daily self-cost trend and periods around the step. */
export function selfCostTrend(prompts, step = selfCostStep) {
  const stepDay = step.day;
  const rows = prompts.filter(row => typeof row.key.day === 'string').map(row => ({ provider: clientLabels[row.key.client] ?? row.key.client,
    day: row.key.day, total: classTotal(row.measures), self: classTotal(row.telemetry) }));
  const summary = list => {
    const totalTokens = list.reduce((n, row) => n + row.total, 0);
    const selfCostTokens = list.reduce((n, row) => n + row.self, 0);
    return { prompts: list.length, totalTokens, selfCostTokens, share: ratio(selfCostTokens, totalTokens),
      medianPromptShare: middle(list.filter(row => row.total).map(row => ratio(row.self, row.total))) };
  };
  const days = [];
  const periods = [];
  for (const provider of [...new Set(rows.map(row => row.provider))].sort()) {
    const own = rows.filter(row => row.provider === provider);
    for (const day of [...new Set(own.map(row => row.day))].sort()) {
      const { medianPromptShare: _, ...totals } = summary(own.filter(row => row.day === day));
      days.push({ provider, day, ...totals });
    }
    for (const [period, test] of [['before', day => day < stepDay], ['step-day', day => day === stepDay], ['after', day => day > stepDay]]) {
      const list = own.filter(row => test(row.day));
      periods.push({ provider, period, from: list[0] ? [...list].sort((x, y) => x.day.localeCompare(y.day))[0].day : null,
        through: list.length ? [...list].sort((x, y) => y.day.localeCompare(x.day))[0].day : null, ...summary(list) });
    }
  }
  return { step: { label: step.label, day: stepDay },
    basis: 'Telemetry self-cost over all attributed tokens, per UTC day. The export has no time of day: the step day mixes prompts from before and after the step.',
    days, periods };
}

/** Cost by workflow (opaque in the export, ranked here): per client, the spread of workflow totals and the costliest. */
export function workflowCost(prompts, top = 10) {
  const workflows = new Map();
  for (const row of prompts) {
    const id = row.key.client + '\u0000' + row.key.workflow;
    const entry = workflows.get(id) ?? { provider: clientLabels[row.key.client] ?? row.key.client, days: [], prompts: 0, total: 0, self: 0 };
    entry.prompts += 1;
    entry.total += classTotal(row.measures);
    entry.self += classTotal(row.telemetry);
    if (row.key.day) entry.days.push(row.key.day);
    workflows.set(id, entry);
  }
  const list = [...workflows.values()];
  return [...new Set(list.map(entry => entry.provider))].sort().map(provider => {
    const own = list.filter(entry => entry.provider === provider).sort((x, y) => y.total - x.total);
    const totals = own.map(entry => entry.total);
    return { provider, count: own.length, prompts: own.reduce((n, entry) => n + entry.prompts, 0), totalTokens: totals.reduce((n, v) => n + v, 0),
      medianTokens: middle(totals), p90Tokens: upper(totals), maxTokens: totals[0] ?? null,
      selfCostTokens: own.reduce((n, entry) => n + entry.self, 0),
      top: own.slice(0, top).map((entry, index) => ({ rank: index + 1, from: entry.days.sort()[0] ?? null, through: entry.days.at(-1) ?? null,
        prompts: entry.prompts, totalTokens: entry.total, selfCostTokens: entry.self })) };
  });
}

export function tokenAttribution(telemetry) {
  const { manifest } = telemetry;
  const clients = [];
  const rows = [];
  for (const client of [...new Set(telemetry.rollups.client.map(row => row.key.client))].sort()) {
    const view = validateExportBreakdown(fromTelemetryExport(telemetry, client, (kind, name) => exportCapability(kind, name, approvedCapabilities)));
    const [root, ...origins] = view.nodes;
    const native = root.measures;
    const calibration = manifest.calibration.clients.find(row => row.client === client) ?? null;
    const shared = manifest.sharedShare.clients.find(row => row.client === client) ?? null;
    const lowConfidence = client === 'codex';
    const telemetryRows = telemetry.rollups.kind.filter(row => row.key.client === client && row.key.telemetry === true);
    const selfCost = origins.length ? telemetryRows.reduce((sum, row) => sum + Object.entries(row.measures)
      .filter(([measure]) => ['tokens.cache_read', 'tokens.cache_write', 'tokens.uncached', 'tokens.output'].includes(measure))
      .reduce((n, [, m]) => n + (m.value ?? 0), 0), 0) : 0;
    clients.push({ provider: clientLabels[client] ?? client, totalTokens: native.total, cachedInputTokens: native.cache_read,
      cacheWriteTokens: native.cache_write, uncachedInputTokens: native.uncached, outputTokens: native.output,
      cacheHitRatio: ratio(native.cache_read, native.cache_read + native.cache_write + native.uncached),
      cacheRebuild: origins.filter(node => node.name?.startsWith('cache_rebuild:'))
        .map(node => ({ reason: node.name.slice(14), totalTokens: node.exclusive })),
      selfCost: { totalTokens: selfCost, share: ratio(selfCost, native.total) },
      sharedShare: shared && { p50: shared.p50, p90: shared.p90, max: shared.max, ceiling: manifest.sharedShare.ceiling, enforced: shared.enforced },
      calibration: calibration && { p50: calibration.p50, p90: calibration.p90, sampleSize: calibration.steps,
        kinds: calibration.kinds.map(kind => ({ kind: kind.kind, p50: kind.p50, p90: kind.p90, sampleSize: kind.steps })) },
      confidence: lowConfidence ? 'Native totals and output are exact. Context carry by origin is a low-confidence estimate (calibration error p90 '
        + percent(calibration?.p90) + ').' : 'Native totals are exact. Shares by origin are apportioned estimates (calibration error p90 '
        + percent(calibration?.p90) + ').',
      basis: 'Origin totals sum exactly to native usage; cache-hit ratio is cache reads over all input.' });
    for (const node of origins) {
      rows.push({ provider: clientLabels[client] ?? client, kind: node.kind, name: node.name, slug: node.capability,
        totalTokens: node.exclusive, contextTokens: node.measures.cache_read + node.measures.cache_write + node.measures.uncached,
        outputTokens: node.measures.output, estimatedShare: ratio(node.measures.estimated, node.exclusive),
        confidence: lowConfidence ? 'low-confidence estimate' : 'estimate' });
    }
  }
  // The export's own time stays private: the source names its UTC day only.
  return { source: { schema: manifest.schema, generatedOn: manifest.generatedAt.slice(0, 10), exportDigest: telemetry.digest,
    basis: 'Public ai-execution-telemetry export: aggregates by client, origin kind, agent type, skill and tool.' },
  clients, capabilities: rows, selfCostTrend: selfCostTrend(telemetry.rollups.prompt), workflows: workflowCost(telemetry.rollups.prompt),
  coverage: coverage(clients.length, clients.length) };
}

export function publicationRows(db, cutoff, disclosures, approvedModels = [], telemetry = null) {
  const selected = [...promptRows(db)].filter(row =>
    row.started <= cutoff && (row.source !== 'history' || !row.cutoff || row.cutoff <= cutoff));
  const cohort = selected.filter(row => terminal.has(row.outcome) && (!row.finished || row.finished <= cutoff) && (!row.cutoff || row.cutoff <= cutoff))
    .map(row => ({ ...row, day: date(row.finished ?? row.started) }));
  const aggregate = tokenPoint(cohort);
  const publicRecords = approvedPromptDatasets(disclosures, cutoff);
  const published = publicRecords.map(row => row.record);
  const output = new Map();
  const put = (key, payload, options = {}) => output.set(key, { payload, ...options });
  put('overview/average-tokens.json', {
    totalTrackedPromptCount: aggregate.trackedPromptCount, totalMeasuredPromptCount: aggregate.measuredPromptCount,
    coverage: aggregate.coverage, periods: periods(cohort, tokenPoint),
  });
  addOriginalEvidence(put, published);
  const imported = db.prepare('SELECT document FROM imports').all().map(({ document }) => JSON.parse(document))
    .filter(receipt => !receipt.cutoff || Date.parse(receipt.cutoff) <= Date.parse(cutoff))
    .flatMap(receipt => receipt.retiredOrUnmatchedCanonical ?? []);
  const tracked = new Set(selected.map(row => row.id));
  const pending = selected.length - selected.filter(row => terminal.has(row.outcome) && (!row.finished || row.finished <= cutoff) && (!row.cutoff || row.cutoff <= cutoff)).length;
  const measures = cohort.map(row => usageObject(row.usage));
  const counters = Object.keys(usageObject(null));
  const usage = Object.fromEntries(counters.map(key => [key, sum(measures.map(row => row[key]))]));
  const metricCoverage = Object.fromEntries(counters.map(key => [key, coverage(cohort.length,
    measures.filter(row => row[key] !== null).length)]));
  put('analytics/measured-archive.json', { trackedPromptCount: cohort.length,
    reconciledPromptCount: aggregate.measuredPromptCount, workflowCount: new Set(cohort.map(row => row.workflow)).size,
    approvedPublicPromptCount: published.length, openPendingCount: pending + new Set(imported.filter(id => !tracked.has(id))).size,
    dateRange: range(cohort.map(row => row.day)), usage, metricCoverage, coverage: aggregate.coverage,
    sourceCoverage: 'Tracked terminal prompts in the local historical and canonical index. Open receipts and incomplete counters remain separate.',
  });
  const allowed = new Set([...historicalModels, ...approvedModels]);
  const grouped = modelCohorts(cohort, allowed);
  grouped.set('all', cohort);
  const modelOptions = [{ id: 'all', label: 'All models' }, ...Array.from(grouped.keys()).filter(id => id !== 'all').sort()
    .map(id => ({ id, label: modelLabel(id) }))];
  const history = Object.fromEntries(bucketTypes.map(period => [period, modelOptions.flatMap(({ id }) =>
    periods(grouped.get(id), tokenPoint)[period].map(point => ({
      ...point, modelId: id, estimatedCostSum: null, meanEstimatedCost: null,
      costCoverage: coverage(point.trackedPromptCount, 0), currency: null,
    })))]));
  put('analytics/historical-consumption.json', { modelOptions, periods: history, coverage: aggregate.coverage,
    method: 'Sum of reconciled root tokens divided by measured prompts in each UTC period. Historical estimates unavailable.'
      + ' By model, each prompt counts once, under the model that served most of its tokens, and its tokens are split'
      + ' across the models that served them. Model totals therefore add up to the all-models total without double counting.' });
  put('analytics/published-prompts.json', { approvedPromptCount: published.length, prompts: published });
  for (const { record, detail } of publicRecords) put('prompts/' + record.slug + '/detail.json', detail, { coverage: detail.coverage });
  put('analytics/categories.json', categoryData(cohort, allowed));
  addComparisonEvidence(put, cutoff);
  addCapabilities(db, put, cohort, publicRecords, cutoff);
  if (telemetry) {
    const attribution = tokenAttribution(telemetry);
    put('analytics/token-attribution.json', attribution, { coverage: attribution.coverage });
  }
  return { output, sourceRows: cohort.length, coverage: aggregate.coverage };
}

export const existingPublicSlugs = new Set(promptReceipts.map(row => row.id));

export function matchesPublishedRoot(slug, prompt) {
  const execution = promptReceipts.find(row => row.id === slug);
  const root = execution?.streams.find(stream => stream.parent === null);
  return !!root && prompt.started === execution.started && prompt.finished === execution.finished
    && total(prompt.usage) !== null && total(prompt.usage) === total(root.exclusive);
}

export function approvedPromptSlugsThrough(cutoff) {
  return new Set(promptReceipts.filter(receipt => Date.parse(receipt.cutoff) <= Date.parse(cutoff)).map(receipt => receipt.id));
}
