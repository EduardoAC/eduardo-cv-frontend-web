import { digest, getPrompt, rowDocument, usageMetrics } from './evolution-ledger.mjs';
import { cohortValueSql, selectedPromptSql } from './ledger-migrations.mjs';

const metrics = [...usageMetrics, 'contextFootprint', 'duration', 'delegates', 'skills', 'tools', 'retries',
  'failures', 'quality', 'acceptanceCoverage', 'estimatedCost', 'actualCost'];
const dimensions = ['id', 'manifest', 'workflow', 'category', 'provider', 'servedModel', 'reportedModel', 'configuredModel',
  'reasoning', 'repositoryCommit', 'intent', 'domain', 'contentType', 'complexity', 'capability', 'capabilityVersion', 'definition', 'definitionVersion',
  'improvement', 'improvementVersion', 'purpose', 'from', 'through'];
const percentile = (values, fraction) => values.length ? values[Math.max(0, Math.ceil(values.length * fraction) - 1)] : null;
const median = (values) => values.length % 2 ? values[(values.length - 1) / 2]
  : mean(values.slice(Math.max(0, values.length / 2 - 1), values.length / 2 + 1));
const mean = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

function cohortQuery(db, filters) {
  for (const [name, value] of Object.entries(filters)) {
    if (!dimensions.includes(name) || typeof value !== 'string' || !value || value.length > 180) {
      throw Error('Invalid cohort filter.');
    }
  }
  for (const key of ['from', 'through']) {
    if (filters[key] && (!/^\d{4}-\d\d-\d\d$/.test(filters[key]) || !Number.isFinite(Date.parse(filters[key]))
      || new Date(filters[key]).toISOString().slice(0, 10) !== filters[key])) throw Error('Use UTC dates.');
  }
  const { capability, capabilityVersion, definition, definitionVersion, improvement, improvementVersion,
    purpose, from, through, ...fields } = filters;
  if (from && through && from > through) throw Error('Use an ordered date range.');
  if (Boolean(definition) !== Boolean(definitionVersion)) throw Error('Provide a definition path and version.');
  if (capabilityVersion && !capability) throw Error('Provide a capability and version.');
  if ((improvementVersion || purpose) && !improvement) throw Error('Improvement ID is required.');
  const indexed = db.prepare('PRAGMA user_version').get().user_version >= 2;
  const started = indexed ? 'started' : `json_extract(${selectedPromptSql}, '$.started')`;
  const outcome = indexed ? 'outcome' : `json_extract(${selectedPromptSql}, '$.outcome')`;
  const terms = [];
  const values = [];
  const where = (predicate, ...parameters) => { terms.push(predicate); values.push(...parameters); };
  if (from) where(started + ' >= ?', from);
  if (through) where(started + ' <= ?', through + 'T23:59:59.999Z');
  for (const [field, value] of Object.entries(fields)) where(cohortValueSql(field) + ' = ?', value);
  if (capabilityVersion && !indexed) where('0 = 1');
  else if (capabilityVersion) where('id IN (SELECT prompt FROM prompt_invocations WHERE capability = ? AND version = ?)',
    capability, capabilityVersion);
  else if (capability) where(indexed ? 'id IN (SELECT prompt FROM prompt_capabilities WHERE capability = ?)'
    : `EXISTS (SELECT 1 FROM json_each(${selectedPromptSql}, '$.capabilities') WHERE value = ?)`, capability);
  if (definition) where(indexed ? 'manifest IN (SELECT manifest FROM manifest_definitions WHERE source = ? AND version = ?)'
    : "manifest IN (SELECT manifests.id FROM manifests, json_each(manifests.document, '$.files') WHERE key = ? AND value = ?)",
  definition, definitionVersion);
  if (improvement) where(`id IN (SELECT prompt FROM improvement_prompts
    WHERE id = ? AND version = coalesce(?, (SELECT max(version) FROM improvements WHERE id = ?))
      AND (? IS NULL OR purpose = ?))`, improvement, improvementVersion ?? null, improvement, purpose ?? null, purpose ?? null);
  return { whereSql: terms.length ? ' WHERE ' + terms.join(' AND ') : '', values, started, outcome };
}

export function selectCohort(db, filters = {}) {
  const { whereSql, values, started } = cohortQuery(db, filters);
  return db.prepare('SELECT * FROM prompts' + whereSql + ' ORDER BY ' + started + ', id').all(...values).map(rowDocument);
}

export function pageCohort(db, filters, offset) {
  const { whereSql, values, started, outcome } = cohortQuery(db, filters);
  const count = db.prepare('SELECT count(*) AS count FROM prompts' + whereSql).get(...values).count;
  const prompts = db.prepare(`SELECT id, ${started} AS started, ${outcome} AS outcome, manifest FROM prompts` + whereSql
    + ' ORDER BY started, id LIMIT 100 OFFSET ?').all(...values, offset);
  return { count, nextOffset: offset + 100 < count ? offset + 100 : null, prompts };
}

export function summarize(rows) {
  const successful = rows.filter((row) => row.outcome === 'completed');
  const attribution = rows.filter((row) => row.manifest !== null).length;
  return {
    prompts: rows.length, completedPrompts: successful.length, failedPrompts: rows.filter((row) => row.outcome === 'failed').length,
    manifestsKnown: attribution, attributionCoverage: rows.length ? attribution / rows.length : null,
    currency: commonCurrency(rows),
    measures: Object.fromEntries(metrics.map((key) => {
      const getter = (row) => usageMetrics.includes(key) ? row.usage[key] : row[key];
      const money = ['estimatedCost', 'actualCost'].includes(key);
      const samples = money && !commonCurrency(rows) ? [] : rows.map(getter).filter(Number.isFinite).sort((a, b) => a - b);
      const sampleMean = mean(samples);
      // Completion is a runtime outcome. Accepted-task economics requires reviewed benchmark evidence.
      const total = samples.length ? samples.reduce((sum, value) => sum + value, 0) : null;
      return [key, {
        measured: samples.length, coverage: rows.length ? samples.length / rows.length : null,
        observedTotal: total, meanPerMeasuredPrompt: sampleMean,
        perCompletedPrompt: rows.length && samples.length === rows.length && successful.length ? total / successful.length : null,
        median: median(samples), p90: percentile(samples, 0.9),
        min: samples[0] ?? null, max: samples.at(-1) ?? null,
      }];
    })),
  };
}

function commonCurrency(rows) {
  const measured = rows.filter((row) => row.estimatedCost !== null || row.actualCost !== null);
  const currencies = new Set(measured.map(({ currency }) => currency));
  return currencies.size === 1 ? [...currencies][0] : null;
}

export function compareCohorts(db, baseline, candidate) {
  const a = summarize(selectCohort(db, baseline));
  const b = summarize(selectCohort(db, candidate));
  // Cohort comparisons are observational. Only matched benchmarks support efficiency claims.
  const scope = baseline.provider && baseline.provider === candidate.provider ? 'same-provider' : 'cross-provider-or-unscoped';
  return { confidence: 'observational', scope, baseline: a, candidate: b, differences: Object.fromEntries(metrics.map((metric) => {
    const base = a.measures[metric];
    const next = b.measures[metric];
    const comparableCurrency = !['estimatedCost', 'actualCost'].includes(metric) || (a.currency && a.currency === b.currency);
    const delta = base.coverage === 1 && next.coverage === 1 && comparableCurrency
      ? next.meanPerMeasuredPrompt - base.meanPerMeasuredPrompt : null;
    return [metric, { meanAbsolute: delta, meanPercentage: delta !== null && base.meanPerMeasuredPrompt > 0
      ? delta / base.meanPerMeasuredPrompt * 100 : null }];
  })) };
}

const matchedFields = ['benchmark', 'startingState', 'provider', 'servedModel', 'reasoning', 'cache', 'rubric'];

export function compareBenchmarks(db, pairs, { investmentTokens = null, executionsPerWeek = null } = {}) {
  const seen = new Set();
  const included = [];
  let excluded = 0;
  for (const { baseline, candidate, review } of pairs) {
    const a = getPrompt(db, baseline.prompt);
    const b = getPrompt(db, candidate.prompt);
    const overlap = seen.has(baseline.prompt) || seen.has(candidate.prompt) || baseline.prompt === candidate.prompt;
    [baseline.prompt, candidate.prompt].forEach((id) => seen.add(id));
    const reviewMatches = /^[a-f0-9]{64}$/.test(review?.evidenceDigest ?? '')
      && review?.scope === 'reviewed_complete_root_only'
      && review?.pairDigest === digest({ baseline, candidate, prompts: [a, b] });
    if (overlap || !reviewMatches || !a?.manifest || !b?.manifest || a.manifest === b.manifest
      || a.outcome !== 'completed' || b.outcome !== 'completed' || a.hierarchy.length || b.hierarchy.length
      || a.provider !== baseline.provider || b.provider !== candidate.provider
      || (a.servedModel ?? a.reportedModel) !== baseline.servedModel
      || (b.servedModel ?? b.reportedModel) !== candidate.servedModel
      || a.reasoning !== baseline.reasoning || b.reasoning !== candidate.reasoning
      || baseline.accepted !== true || candidate.accepted !== true
      || !matchedFields.every((key) => baseline[key] && baseline[key] === candidate[key])
      || !Number.isSafeInteger(a.usage.total_tokens) || !Number.isSafeInteger(b.usage.total_tokens)) {
      excluded++;
      continue;
    }
    included.push(a.usage.total_tokens - b.usage.total_tokens);
  }
  included.sort((a, b) => a - b);
  const saving = mean(included);
  const investment = Number.isFinite(investmentTokens) && investmentTokens >= 0 ? investmentTokens : null;
  const frequency = Number.isFinite(executionsPerWeek) && executionsPerWeek > 0 ? executionsPerWeek : null;
  const recovery = investment !== null && saving > 0 ? Math.ceil(investment / saving) : null;
  return {
    sampleSize: included.length, excluded, confidence: included.length ? 'review-attested-descriptive' : 'insufficient',
    tokensSavedPerAcceptedExecution: saving, median: median(included),
    range: included.length ? [included[0], included.at(-1)] : null,
    projectedWeeklyTokens: saving !== null && frequency ? saving * frequency : null,
    projectedMonthlyTokens: saving !== null && frequency ? saving * frequency * 52 / 12 : null,
    executionsToRecover: recovery, projectedPaybackWeeks: recovery !== null && frequency ? recovery / frequency : null,
    observedNetTokens: investment !== null && included.length ? included.reduce((total, value) => total + value, 0) - investment : null,
  };
}
