import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { findCapture } from './verify-capture.mjs';
import { reconcileCanonical } from './canonical-accounting.mjs';
import { privateFile } from './execution-store.mjs';

const counters = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens',
  'reasoning_output_tokens', 'total_tokens'];
const observedTools = new Map([['shell', 'shell']]);
const outcomes = new Set(['completed', 'failed', 'interrupted']);
const positiveCount = (value) => Number.isSafeInteger(value) && value >= 0;
const publicId = (value) => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const publicModel = (value) => typeof value === 'string' && /^[\w.-]{1,80}$/.test(value) ? value : null;
const utc = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString() === value;
const strictKeys = (record, keys) => assert.deepEqual(Object.keys(record).sort(), keys.slice().sort());

export function publicUsage(value) {
  if (value === null) return null;
  return Object.fromEntries(counters.map((key) => [key, positiveCount(value[key]) ? value[key] : null]));
}

export function projectPublicExecution(execution, id, { verifiedRootOnly = false } = {}) {
  assert.ok(publicId(id) && execution.finished_at && outcomes.has(execution.outcome));
  const accounting = reconcileCanonical(execution);
  const nodes = [execution, ...execution.delegates];
  const identities = new Map(nodes.map((node, index) => [node.id, index ? id + '-agent-' + index : id]));
  const charges = [];
  const streams = nodes.map((node) => {
    const id = identities.get(node.id);
    const exclusive = accounting.get(node.id).exclusive;
    node.requests.forEach((request, index) => {
      charges.push({ id: id + '-request-' + (index + 1), owner: id, usage: publicUsage(request.usage),
        estimate: null });
    });
    const tools = node.tools.flatMap((tool, index) => {
      const slug = observedTools.get(tool.category);
      return slug ? [{ id: id + '-tool-' + (index + 1), slug, finished: tool.finished_at, duration: tool.elapsed_ms, outcome: tool.outcome }] : [];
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

export function validateEvolution(data) {
  strictKeys(data, ['version', 'feature', 'executions']);
  assert.equal(data.version, '1.1.0');
  strictKeys(data.feature, ['id', 'status', 'setupThrough', 'setupRoots', 'setupUsage', 'cost']);
  assert.equal(data.feature.id, 'software-factory-evolution-v1.1.0');
  assert.equal(data.feature.status, 'feature-total-pending');
  assert.ok(utc(data.feature.setupThrough) && positiveCount(data.feature.setupRoots));
  assert.equal(data.feature.cost, null);
  validUsage(data.feature.setupUsage);
  const executionIds = new Set();
  const chargeIds = new Set();
  for (const execution of data.executions) {
    strictKeys(execution, ['id', 'started', 'finished', 'cutoff', 'duration', 'outcome', 'streamComplete',
      'executionComplete', 'streams', 'charges']);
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
      strictKeys(charge, ['id', 'owner', 'usage', 'estimate']);
      assert.ok(publicId(charge.id) && charge.id.startsWith(charge.owner + '-request-')
        && !chargeIds.has(charge.id) && streams.has(charge.owner), 'Duplicate or unowned public charge.');
      chargeIds.add(charge.id);
      validUsage(charge.usage);
      assert.equal(charge.estimate, null, 'No reviewed public historical rate card for this release.');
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

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const target = new URL('../../content/factory/evolution-v1.1.0.json', import.meta.url);
  if (process.argv[2] === '--check') {
    validateEvolution(JSON.parse(fs.readFileSync(target, 'utf8')));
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
      setupThrough: usage.cutoff, setupRoots: usage.turns.length, setupUsage: publicUsage(usage.usage), cost: null },
    executions: [record] });
    fs.writeFileSync(target, JSON.stringify(data, null, 2) + '\n');
  }
}
