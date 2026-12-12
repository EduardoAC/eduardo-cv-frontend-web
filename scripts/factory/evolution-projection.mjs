import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { findCapture } from './verify-capture.mjs';
import { reconcileCanonical } from './canonical-accounting.mjs';
import { privateFile } from './execution-store.mjs';
import { externalPath } from '../factory-telemetry.mjs';
import { reviewedAllocations } from './prompt-breakdown.mjs';

const counters = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens',
  'reasoning_output_tokens', 'total_tokens'];
const observedTools = new Map([['shell', 'shell']]);
const publishedSkills = JSON.parse(fs.readFileSync(new URL('../../content/factory/inventory-v1.1.0.json', import.meta.url), 'utf8'))
  .entities.filter(({ kind }) => kind === 'skills').map(({ slug }) => slug);
const outcomes = new Set(['completed', 'failed', 'interrupted']);
const positiveCount = (value) => Number.isSafeInteger(value) && value >= 0;
const publicId = (value) => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const publicModel = (value) => typeof value === 'string' && /^[\w.-]{1,80}$/.test(value) ? value : null;
const utc = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString() === value;
const strictKeys = (record, keys) => assert.deepEqual(Object.keys(record).sort(), keys.slice().sort());
const reviewers = new Map([
  ['Engineering quality reviewer', 'engineering-quality-reviewer'],
  ['Design style reviewer', 'design-style-reviewer'],
  ['Editorial content reviewer', 'editorial-content-reviewer'],
  ['SEO release reviewer', 'seo-release-reviewer'],
  ['Factory learning reviewer', 'factory-learning-reviewer'],
]);

export function publicUsage(value) {
  if (value === null) return null;
  return Object.fromEntries(counters.map((key) => [key, positiveCount(value[key]) ? value[key] : null]));
}

export function projectPublicExecution(execution, id, { verifiedRootOnly = false, attribution } = {}) {
  assert.ok(publicId(id) && execution.finished_at && outcomes.has(execution.outcome));
  const accounting = reconcileCanonical(execution);
  const nodes = [execution, ...execution.delegates];
  const partitions = reviewedAllocations(execution, attribution, publishedSkills);
  const identities = new Map(nodes.map((node, index) => [node.id, index ? id + '-agent-' + index : id]));
  const charges = [];
  const streams = nodes.map((node) => {
    const id = identities.get(node.id);
    const exclusive = accounting.get(node.id).exclusive;
    const toolIds = new Map();
    const tools = node.tools.flatMap((tool, index) => {
      const slug = observedTools.get(tool.category);
      if (!slug) return [];
      const publicTool = id + '-tool-' + (index + 1);
      toolIds.set(tool.id, publicTool);
      return [{ id: publicTool, slug, finished: tool.finished_at, duration: tool.elapsed_ms, outcome: tool.outcome }];
    });
    const allocations = new Map();
    for (const { kind, name, toolId, chargeIds } of partitions.get(node.id) ?? []) {
      const publishedName = kind === 'tool' ? toolIds.get(toolId) : name;
      if (publishedName === undefined) continue;
      for (const chargeId of chargeIds) allocations.set(chargeId, { kind, name: publishedName });
    }
    node.requests.forEach((request, index) => {
      const allocation = allocations.get(request.id);
      charges.push({ id: id + '-request-' + (index + 1), owner: id, usage: publicUsage(request.usage),
        estimate: null, ...(allocation ? { allocation } : {}) });
    });
    return { id, parent: identities.get(node.parent_id) ?? null,
      exclusive: publicUsage(exclusive), inclusive: null, tools,
      model: publicModel(node.configured_model), effort: publicModel(node.configured_effort),
      outcome: node.outcome ?? null, finished: node.finished_at ?? null };
  });
  return { id, started: execution.started_at, finished: execution.finished_at, cutoff: execution.coverage.cutoff,
    duration: execution.elapsed_ms, outcome: execution.outcome, streamComplete: streams[0].exclusive !== null,
    executionComplete: streams[0].exclusive !== null && streams.length === 1 && verifiedRootOnly,
    streams, charges };
}

function validUsage(usage) {
  if (usage === null) return;
  strictKeys(usage, counters);
  assert.ok(counters.every((key) => usage[key] === null || positiveCount(usage[key])));
  if (counters.every((key) => usage[key] !== null)) {
    assert.ok(usage.cached_input_tokens <= usage.input_tokens && usage.reasoning_output_tokens <= usage.output_tokens
      && usage.total_tokens === usage.input_tokens + usage.output_tokens, 'Invalid token composition.');
  }
}

export function projectDeliveryEvidence(feature, receipt) {
  const preflight = receipt.phase_and_change_partition.find(({ phase }) => phase === 'preflight/setup');
  const implementation = receipt.phase_and_change_partition.find(({ phase }) => phase === 'shared/unallocated delivery');
  assert.ok(receipt.feature_id === feature.id && receipt.status === 'partial' && receipt.finished_at_utc
    && receipt.total.unique_total_tokens === null && receipt.total.actual_expenditure === null,
  'Expected the reconciled delivery receipt with separate accounting boundaries.');
  assert.deepEqual(publicUsage(preflight.root_usage), feature.setupUsage, 'Preflight usage differs from the published evidence.');
  const delivery = {
    through: receipt.cutoff_utc,
    roots: receipt.coverage.measured_roots,
    rootTokens: receipt.total.observed_disjoint_subset_tokens,
    executionTokens: implementation.root_usage.total_tokens,
    reviewers: receipt.separate_unreconciled_streams.map(({ role, measured, exclusive, inclusive }) => {
      assert.ok(reviewers.has(role) && inclusive === null, 'Expected a separately measured reviewer stream.');
      return { slug: reviewers.get(role), role, windows: measured, tokens: exclusive.total_tokens };
    }),
    closeout: {
      elapsedMs: receipt.deterministic_overhead.elapsed_ms,
      cpuMs: receipt.deterministic_overhead.cpu_ms,
      modelRequests: receipt.deterministic_overhead.extra_model_requests,
    },
  };
  validateDelivery(feature, delivery);
  return delivery;
}

function validateDelivery(feature, delivery) {
  strictKeys(delivery, ['through', 'roots', 'rootTokens', 'executionTokens', 'reviewers', 'closeout',
    ...(delivery.details ? ['details'] : [])]);
  if (delivery.details) validateDeliveryDetails(feature, delivery);
  assert.ok(utc(delivery.through) && delivery.through > feature.setupThrough && delivery.roots === feature.setupRoots + 1,
    'Expected the preflight roots and one delivery execution.');
  assert.ok(positiveCount(delivery.rootTokens) && positiveCount(delivery.executionTokens)
    && positiveCount(feature.setupUsage?.total_tokens)
    && delivery.rootTokens === feature.setupUsage.total_tokens + delivery.executionTokens,
  'Delivery root tokens do not reconcile.');
  assert.equal(delivery.reviewers.length, reviewers.size);
  assert.equal(new Set(delivery.reviewers.map(({ slug }) => slug)).size, reviewers.size);
  for (const reviewer of delivery.reviewers) {
    strictKeys(reviewer, ['slug', 'role', 'windows', 'tokens']);
    assert.ok(reviewers.get(reviewer.role) === reviewer.slug && positiveCount(reviewer.windows)
      && reviewer.windows > 0 && positiveCount(reviewer.tokens));
  }
  strictKeys(delivery.closeout, ['elapsedMs', 'cpuMs', 'modelRequests']);
  assert.ok([delivery.closeout.elapsedMs, delivery.closeout.cpuMs].every((value) => Number.isFinite(value) && value >= 0));
  assert.equal(delivery.closeout.modelRequests, 0);
}

function validateDeliveryDetails(feature, delivery) {
  const { prompts, started, finished, quality, registeredReviewers } = delivery.details;
  strictKeys(delivery.details, ['prompts', 'started', 'finished', 'quality', 'registeredReviewers']);
  assert.ok(utc(started) && utc(finished) && started < delivery.through && finished >= delivery.through);
  assert.ok(prompts.length === delivery.roots && new Set(prompts.map(({ id }) => id)).size === delivery.roots);
  const preflight = prompts.filter(({ role }) => role === 'preflight');
  const implementation = prompts.filter(({ role }) => role === 'delivery');
  assert.ok(preflight.length === feature.setupRoots && implementation.length === 1);
  for (const [index, prompt] of prompts.entries()) {
    strictKeys(prompt, ['id', 'role', 'provenance', 'cutoff', 'usage']);
    assert.ok(publicId(prompt.id) && ['recovered-native', 'canonical'].includes(prompt.provenance)
      && utc(prompt.cutoff) && prompt.cutoff > (prompts[index - 1]?.cutoff ?? started) && prompt.cutoff <= finished);
    validUsage(prompt.usage);
    assert.ok(counters.every((key) => positiveCount(prompt.usage[key])));
  }
  for (const key of counters) {
    assert.equal(preflight.reduce((sum, prompt) => sum + prompt.usage[key], 0), feature.setupUsage[key]);
  }
  assert.equal(preflight.at(-1).cutoff, feature.setupThrough);
  assert.equal(implementation[0].cutoff, delivery.through);
  assert.equal(implementation[0].usage.total_tokens, delivery.executionTokens);
  strictKeys(quality, ['score', 'hardGates']);
  assert.ok(Number.isFinite(quality.score) && quality.score >= 0 && quality.score <= 100
    && quality.hardGates.length && quality.hardGates.every((result) => result === 'PASS'));
  strictKeys(registeredReviewers, delivery.reviewers.map(({ slug }) => slug));
  for (const { slug, windows } of delivery.reviewers) {
    assert.ok(positiveCount(registeredReviewers[slug]) && registeredReviewers[slug] >= windows);
  }
}

export function validateEvolution(data) {
  strictKeys(data, ['version', 'feature', 'executions']);
  assert.equal(data.version, '1.1.0');
  strictKeys(data.feature, ['id', 'status', 'setupThrough', 'setupRoots', 'setupUsage', 'cost', 'delivery']);
  assert.equal(data.feature.id, 'software-factory-evolution-v1.1.0');
  assert.equal(data.feature.status, data.feature.delivery === null ? 'feature-total-pending' : 'root-reconciled-review-coverage-partial');
  assert.ok(utc(data.feature.setupThrough) && positiveCount(data.feature.setupRoots));
  assert.equal(data.feature.cost, null);
  validUsage(data.feature.setupUsage);
  if (data.feature.delivery !== null) validateDelivery(data.feature, data.feature.delivery);
  const executionIds = new Set();
  const chargeIds = new Set();
  for (const execution of data.executions) {
    const labelFields = Object.hasOwn(execution, 'label') ? ['label'] : [];
    strictKeys(execution, ['id', 'started', 'finished', 'cutoff', 'duration', 'outcome', 'streamComplete',
      'executionComplete', 'streams', 'charges', ...labelFields]);
    if (labelFields.length) assert.match(execution.label, /^[\p{L}\p{N}][\p{L}\p{N} ()-]{0,99}$/u, 'Use a public task label.');
    assert.ok(publicId(execution.id) && !executionIds.has(execution.id) && outcomes.has(execution.outcome));
    executionIds.add(execution.id);
    assert.ok([execution.started, execution.finished, execution.cutoff].every(utc));
    assert.ok(execution.started <= execution.cutoff && execution.cutoff <= execution.finished);
    assert.ok(positiveCount(execution.duration));
    assert.ok(typeof execution.streamComplete === 'boolean' && typeof execution.executionComplete === 'boolean');
    assert.ok(execution.streams[0]?.id === execution.id && execution.streams[0].parent === null,
      'Missing root stream.');
    const streams = new Set();
    for (const stream of execution.streams) {
      strictKeys(stream, ['id', 'parent', 'exclusive', 'inclusive', 'tools', 'model', 'effort', 'outcome', 'finished']);
      assert.ok(publicId(stream.id) && !streams.has(stream.id) && stream.id.startsWith(execution.id));
      assert.ok(stream.parent ? streams.has(stream.parent) : stream.id === execution.id);
      assert.ok(stream.model === publicModel(stream.model) && stream.effort === publicModel(stream.effort));
      assert.ok(stream.finished === null || utc(stream.finished));
      assert.ok(stream.outcome === null || outcomes.has(stream.outcome) || ['open', 'stop_observed'].includes(stream.outcome));
      streams.add(stream.id);
      validUsage(stream.exclusive);
      assert.equal(stream.inclusive, null);
      const toolIds = new Set();
      for (const tool of stream.tools) {
        strictKeys(tool, ['id', 'slug', 'finished', 'duration', 'outcome']);
        assert.ok(publicId(tool.id) && tool.id.startsWith(stream.id + '-tool-') && !toolIds.has(tool.id));
        toolIds.add(tool.id);
        assert.ok([...observedTools.values()].includes(tool.slug) && (tool.duration === null || positiveCount(tool.duration)));
        assert.ok(tool.finished === null || utc(tool.finished));
        assert.ok([null, 'completed', 'failed', 'declined', 'inProgress'].includes(tool.outcome));
      }
    }
    assert.ok(!execution.executionComplete || (execution.streamComplete && streams.size === 1));
    assert.ok(!execution.streamComplete || execution.streams[0]?.exclusive !== null);
    for (const charge of execution.charges) {
      const allocationFields = Object.hasOwn(charge, 'allocation') ? ['allocation'] : [];
      strictKeys(charge, ['id', 'owner', 'usage', 'estimate', ...allocationFields]);
      assert.ok(publicId(charge.id) && charge.id.startsWith(charge.owner + '-request-')
        && !chargeIds.has(charge.id) && streams.has(charge.owner), 'Duplicate or unowned public charge.');
      chargeIds.add(charge.id);
      validUsage(charge.usage);
      assert.equal(charge.estimate, null, 'No reviewed public historical rate card for this release.');
      if (allocationFields.length) {
        strictKeys(charge.allocation, ['kind', 'name']);
        const { kind, name } = charge.allocation;
        assert.ok((kind === 'prompt' && name === null) || (kind === 'skill' && publishedSkills.includes(name))
          || (kind === 'tool' && execution.streams.find(({ id }) => id === charge.owner).tools.some(({ id }) => id === name)),
        'Invalid public prompt allocation.');
      }
    }
    for (const stream of execution.streams.filter((stream) => stream.exclusive)) {
      const own = execution.charges.filter((charge) => charge.owner === stream.id);
      assert.ok(own.length && counters.every((key) => own.every((charge) => charge.usage?.[key] !== null)
        && own.reduce((sum, charge) => sum + charge.usage[key], 0) === stream.exclusive[key]),
      'Public stream totals do not reconcile to their charges.');
    }
  }
  return data;
}

export function requirePublishedEvolution(data) {
  validateEvolution(data);
  assert.ok(data.feature.delivery?.details, 'Published Evolution requires its reconciled featured prompt cohort.');
  return data;
}

export function retainPublishedEvolution(pending, previous) {
  validateEvolution(pending);
  if (!previous?.feature.delivery?.details) return pending;
  requirePublishedEvolution(previous);
  assert.deepEqual(pending.feature, {
    ...previous.feature, status: 'feature-total-pending', delivery: null,
  }, 'Preflight replay differs from the published Evolution boundary.');
  assert.deepEqual(pending.executions, previous.executions, 'Preflight replay differs from the published execution evidence.');
  return previous;
}

export function appendPublishedPrompt(data, execution, id, label, attribution) {
  requirePublishedEvolution(data);
  assert.ok(execution.outcome !== 'open' && execution.coverage.cutoff, 'A public prompt requires a captured terminal boundary.');
  const record = { ...projectPublicExecution(execution, id, { attribution }), label };
  assert.ok(record.streamComplete, 'A public prompt requires reconciled root counters.');
  const previous = data.executions.find((item) => item.id === id || item.started === record.started);
  if (previous) {
    assert.deepEqual(record, previous, 'Conflicting public prompt identity or observation boundary.');
    return data;
  }
  return requirePublishedEvolution({ ...data, executions: [...data.executions, record] });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const target = new URL('../../content/factory/evolution-v1.1.0.json', import.meta.url);
  const prompts = new URL('../../content/factory/prompt-receipts/', import.meta.url);
  const combined = () => {
    const data = JSON.parse(fs.readFileSync(target, 'utf8'));
    if (!fs.existsSync(prompts)) return data;
    for (const name of fs.readdirSync(prompts).sort()) {
      if (!name.endsWith('.json')) continue;
      const record = JSON.parse(fs.readFileSync(new URL(name, prompts), 'utf8'));
      assert.equal(name, record.id + '.json', 'Prompt receipt filename must match its public identity.');
      assert.ok(!data.executions.some(({ started }) => started === record.started), 'Duplicate public prompt boundary.');
      data.executions.push(record);
    }
    return data;
  };
  if (process.argv[2] === '--check') {
    requirePublishedEvolution(combined());
  } else if (process.argv[2] === '--prompt-receipt') {
    const [, , , file, id, label, evidenceFile] = process.argv;
    const data = combined();
    const attribution = evidenceFile ? privateFile(externalPath(evidenceFile)) : undefined;
    const reviewed = appendPublishedPrompt(data, privateFile(externalPath(file)), id, label, attribution);
    if (reviewed !== data) {
      fs.mkdirSync(prompts, { recursive: true });
      fs.writeFileSync(new URL(id + '.json', prompts), JSON.stringify(reviewed.executions.at(-1), null, 2) + '\n', { flag: 'wx' });
    }
  } else if (process.argv[2] === '--delivery-receipt') {
    const data = validateEvolution(JSON.parse(fs.readFileSync(target, 'utf8')));
    const receipt = privateFile(process.argv[3]);
    const details = data.feature.delivery?.details;
    data.feature.delivery = projectDeliveryEvidence(data.feature, receipt);
    if (details) data.feature.delivery.details = details;
    data.feature.status = 'root-reconciled-review-coverage-partial';
    fs.writeFileSync(target, JSON.stringify(validateEvolution(data), null, 2) + '\n');
  } else {
    const [directory, store] = process.argv.slice(2);
    const receipt = privateFile(path.join(directory, 'preflight-receipt.json'));
    const manifest = privateFile(path.join(directory, 'manifest.json'));
    const usage = privateFile(path.join(directory, 'preflight-usage.json'));
    assert.ok(receipt.core_ready && usage.feature_id === manifest.feature_id);
    const observed = manifest.root_executions.find((root) => root.native_turn === manifest.preflight_verification_turn);
    const execution = findCapture(store, observed.canonical_id);
    assert.equal(execution.outcome, 'completed');
    assert.equal(execution.coverage.cutoff, receipt.verification_cutoff_utc);
    // The preflight registry contains only the primary for this turn, with no delegates.
    const record = projectPublicExecution(execution, 'factory-evolution-hook-verification', {
      verifiedRootOnly: manifest.participants.filter((participant) => participant.activity === 'preflight/setup').length === 1,
    });
    assert.deepEqual(record.streams[0].exclusive, publicUsage(usage.turns.at(-1).usage));
    const data = validateEvolution({ version: '1.1.0', feature: { id: manifest.feature_id, status: 'feature-total-pending',
      setupThrough: usage.cutoff, setupRoots: usage.turns.length, setupUsage: publicUsage(usage.usage), cost: null, delivery: null },
    executions: [record] });
    const previous = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, 'utf8')) : null;
    fs.writeFileSync(target, JSON.stringify(retainPublishedEvolution(data, previous), null, 2) + '\n');
  }
}
