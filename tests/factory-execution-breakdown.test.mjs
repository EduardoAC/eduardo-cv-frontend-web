import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';
import { capabilityHistory } from '../scripts/factory/capability-history.mjs';
import { fromPublishedExecution } from '../scripts/factory/execution-breakdown.mjs';
import { projectApprovedTrace } from '../scripts/factory/execution-breakdown-projection.mjs';
import { validateApprovedBreakdown, validatePublication } from '../scripts/factory/execution-breakdown-schema.mjs';

const started = '2026-12-01T10:00:00.000Z';
const cutoff = '2026-12-01T10:01:00.000Z';
const digest = trace => createHash('sha256').update(JSON.stringify(trace)).digest('hex');

function fixture() {
  const trace = { schema_version: '1.0.0', id: 'private-id', prompt_id: 'private-prompt', session_ref: 'private-session',
    task_ref: null, root_span_id: 'prompt', boundary: { status: 'verified', evidence_ref: 'private-boundary' },
    spans: [], scopes: [], usage_events: [], raw_prompt: 'customer-secret-token' };
  const span = (id, kind, parent_id, stream, amount) => {
    const attributes = { trace_id: trace.id, status: 'completed', attempt: 1, retry_of: null,
      capability: null, runtime: null, evidence_ref: 'private-proof', started_at: started, finished_at: cutoff,
      coverage: { status: amount ? 'complete' : 'empty', evidence_ref: 'private-proof' } };
    trace.spans.push({ ...attributes, id, kind, parent_id });
    if (kind === 'agent' || kind === 'prompt') trace.scopes.push({ id: stream, stream_span_id: id, evidence_ref: 'private-window', started_at: started, cutoff });
    if (!amount) return;
    const request = 'request-' + id;
    trace.spans.push({ ...attributes, coverage: { status: 'empty', evidence_ref: 'private-proof' },
      id: request, kind: 'model_request', parent_id: id });
    const usage = { input_tokens: amount - 1, cache_write_input_tokens: 0, cached_input_tokens: 0, output_tokens: 1,
      reasoning_output_tokens: 0, total_tokens: amount };
    trace.usage_events.push({ owner_span_id: id, request_span_id: request, scope_id: stream,
      provider: 'private-provider', counter_semantics: 'fixture', evidence_ref: 'private-proof',
      identity: { kind: 'provider_request', value: request }, observed_at: cutoff, method: kind === 'shared' ? 'shared_unattributed' : 'scoped_allocation',
      raw_counters: usage, usage, associated_span_ids: [] });
  };
  span('prompt', 'prompt', null, 'root', 0);
  span('one', 'agent', 'prompt', 'one-scope', 0);
  span('deep-skill', 'skill', 'one', 'one-scope', 160_000);
  span('other-skill', 'skill', 'one', 'one-scope', 120_000);
  span('one-tool', 'tool', 'deep-skill', 'one-scope', 40_000);
  span('one-direct', 'direct', 'one', 'one-scope', 80_000);
  span('two', 'agent', 'prompt', 'two-scope', 0);
  span('two-first', 'skill', 'two', 'two-scope', 120_000);
  span('two-second', 'skill', 'two', 'two-scope', 70_000);
  span('two-direct', 'direct', 'two', 'two-scope', 30_000);
  span('three', 'agent', 'prompt', 'three-scope', 150_000);
  span('root-skill', 'skill', 'prompt', 'root', 100_000);
  span('root-tool', 'tool', 'prompt', 'root', 50_000);
  span('root-direct', 'direct', 'prompt', 'root', 60_000);
  span('root-shared', 'shared', 'prompt', 'root', 20_000);
  const execution = { id: 'example-prompt', started, cutoff, finished: cutoff, outcome: 'completed', streams: [{ exclusive: { total_tokens: 230_000 } }],
    charges: trace.usage_events.filter(event => event.scope_id === 'root').map(event => ({ owner: 'example-prompt', usage: event.usage })) };
  const approval = { execution: execution.id, cutoff, traceDigest: digest(trace),
    capabilities: [{ span: 'root-skill', slug: 'software-factory' }, { span: 'one-tool', slug: 'shell' }] };
  return { trace, approval, execution };
}

test('projects the approved million-token fixture with exact recursive arithmetic and privacy', () => {
  const { trace, approval, execution } = fixture();
  const view = projectApprovedTrace(trace, approval, execution);
  assert.equal(view.rootScope, 230_000);
  assert.equal(view.nodes[0].inclusive, 1_000_000);
  assert.equal(view.nodes[0].exclusive, 0);
  const agents = view.nodes.filter(node => node.kind === 'agent');
  assert.deepEqual(agents.map(node => node.inclusive), [400_000, 220_000, 150_000]);
  const nestedTool = view.nodes.find(node => node.capability === 'shell');
  const parent = view.nodes.find(node => node.id === nestedTool.parent);
  assert.equal(parent.kind, 'skill');
  assert.equal(parent.inclusive, 200_000);
  assert.equal(parent.coverage, 'complete');
  assert.deepEqual(parent.methods, ['scoped_allocation']);
  assert.deepEqual(view, projectApprovedTrace(trace, approval, execution));
  assert.doesNotMatch(JSON.stringify(view), /private-|customer-secret|raw_counters|request-/);
  assert.equal(validatePublication(view, execution, digest(view)), view);
  assert.throws(() => validatePublication(view, execution, undefined), /publication digest/);
  const fabricated = structuredClone(view);
  fabricated.nodes[0].exclusive = 1;
  fabricated.nodes[0].coverage = 'complete';
  fabricated.nodes[0].inclusive += 1;
  assert.equal(validateApprovedBreakdown(fabricated, execution), fabricated);
  assert.throws(() => validatePublication(fabricated, execution, digest(view)), /publication digest/);
});

test('preserves unresolved inclusion and rejects unapproved scopes, disclosure fields and inconsistent children', () => {
  const { trace, approval, execution } = fixture();
  trace.boundary = { status: 'unverified', reason: 'overlap-unresolved' };
  approval.traceDigest = digest(trace);
  assert.equal(projectApprovedTrace(trace, approval, execution).nodes[0].inclusive, null);
  assert.throws(() => projectApprovedTrace(trace, { ...approval, traceDigest: 'wrong' }, execution), /outside the approved/);
  assert.throws(() => projectApprovedTrace(trace, { ...approval, capabilities: [
    { span: 'root-skill', slug: 'private-secret' },
  ] }, execution), /capability/);
  const original = structuredClone(execution);
  original.charges[0].usage.input_tokens -= 1;
  assert.throws(() => projectApprovedTrace(trace, approval, original), /root requests differ/);
  const view = projectApprovedTrace(trace, approval, execution);
  view.nodes[0].inclusive = 999_999;
  assert.throws(() => validateApprovedBreakdown(view, execution), /reconcile/);
  view.nodes[0].raw_prompt = 'private-secret';
  assert.throws(() => validateApprovedBreakdown(view, execution));
  assert.throws(() => validateApprovedBreakdown({ ...view, nodes: [] }, execution), /Missing public breakdown/);
});

test('adapts the existing complete and partial public receipts without guessing allocations', () => {
  const dir = new URL('../content/factory/prompt-receipts/', import.meta.url);
  const receipts = fs.readdirSync(dir).map(name => JSON.parse(fs.readFileSync(new URL(name, dir), 'utf8')));
  const hook = JSON.parse(fs.readFileSync(new URL('../content/factory/evolution-v1.1.0.json', import.meta.url), 'utf8')).executions[0];
  for (const execution of [hook, ...receipts]) {
    const view = fromPublishedExecution(execution);
    const root = view.nodes[0];
    assert.equal(root.exclusive, execution.streams[0].exclusive.total_tokens);
    assert.equal(root.inclusive, execution.executionComplete ? root.exclusive : null);
    assert.equal(view.cutoff, execution.cutoff);
    assert(view.nodes.some(node => node.kind === 'direct' && node.exclusive === null));
    assert(view.nodes.some(node => node.kind === 'shared'));
  }
});

test('downgrades claimed complete coverage when a direct request counter is missing', () => {
  const { trace, approval, execution } = fixture();
  trace.usage_events = trace.usage_events.filter(event => event.request_span_id !== 'request-deep-skill');
  approval.traceDigest = digest(trace);
  const view = projectApprovedTrace(trace, approval, execution);
  const tool = view.nodes.find(node => node.capability === 'shell');
  const affected = view.nodes.find(node => node.id === tool.parent);
  assert.equal(affected.coverage, 'partial');
  assert.equal(affected.exclusive, null);
  assert.equal(affected.inclusive, null);
  affected.coverage = 'complete';
  assert.throws(() => validateApprovedBreakdown(view, execution), /differs from reconciled usage/);
});

test('capability profiles project the same approved rows without summing inclusive usage or naming unknown activity', () => {
  const { trace, approval, execution } = fixture();
  approval.capabilities.push({ span: 'one', slug: 'engineering-quality-reviewer' },
    { span: 'deep-skill', slug: 'frontend-architecture' });
  const view = projectApprovedTrace(trace, approval, execution);
  const profiles = capabilityHistory(new Map([[execution.id, view]]));
  const [agent] = profiles.get('agents/engineering-quality-reviewer');
  const [skill] = profiles.get('skills/frontend-architecture');
  const [tool] = profiles.get('tools/shell');
  const measuredSkill = view.nodes.find(node => node.capability === 'frontend-architecture');
  assert.equal(agent.inclusive, 400_000);
  assert.equal(agent.exclusive, 0);
  assert.equal(skill.exclusive, measuredSkill.exclusive);
  assert.equal(skill.exclusive, 160_000);
  assert.equal(skill.coverage, 'complete');
  assert.deepEqual(skill.methods, ['scoped_allocation']);
  assert.deepEqual(skill.related, ['agents/engineering-quality-reviewer', 'tools/shell']);
  assert.equal(tool.duration, 60_000);
  assert.equal(tool.cutoff, execution.cutoff);
  assert.equal(profiles.size, 4);
  assert.doesNotMatch(JSON.stringify([...profiles]), /private-|customer-secret|raw_counters|request-/);
});

test('capability history keeps legacy timing and unknown attribution within each published window', () => {
  const execution = JSON.parse(fs.readFileSync(new URL('../content/factory/evolution-v1.1.0.json', import.meta.url), 'utf8')).executions[0];
  const view = fromPublishedExecution(execution);
  const [shell] = capabilityHistory(new Map([[execution.id, view]])).get('tools/shell');
  assert.equal(shell.exclusive, null);
  assert.equal(shell.inclusive, null);
  assert.equal(shell.coverage, null);
  assert.equal(shell.duration, view.nodes.find(node => node.capability === 'shell').duration);
  assert.equal(shell.execution, execution.id);
  assert.equal(shell.legacyTool.invocations, 11);
  const launch = JSON.parse(fs.readFileSync(new URL('../content/factory/prompt-receipts/seo-migration-launch.json', import.meta.url), 'utf8'));
  const launchView = fromPublishedExecution(launch);
  const [launchShell] = capabilityHistory(new Map([[launch.id, launchView]])).get('tools/shell');
  assert.deepEqual(launchShell.legacyTool, { invocations: 112, outcomes: 112, failures: 10 });
});
