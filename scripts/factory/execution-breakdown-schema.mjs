import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { breakdownKinds, breakdownStatus } from './execution-breakdown.mjs';

const inventory = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/factory/inventory-v1.1.0.json'), 'utf8'));
export const capabilities = new Set(inventory.entities.map(({ kind, slug }) => kind + ':' + slug));
export const kinds = { agent: 'agents', skill: 'skills', tool: 'tools' };
const directory = path.join(process.cwd(), 'content/factory/execution-breakdowns');
export const breakdownDigest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const keys = (record, expected) => assert.deepEqual(Object.keys(record).sort(), expected.slice().sort());
export const count = (value) => Number.isSafeInteger(value) && value >= 0;
export const total = (usage) => usage?.total_tokens ?? null;
export const publishedUsage = (execution) => total(execution.streams[0]?.exclusive);
const coverage = new Set(['complete', 'empty', 'partial', 'unavailable']);
const methods = new Set(['native_measured', 'scoped_allocation', 'shared_unattributed']);
const slug = (value) => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

/** @param {import('./execution-breakdown.mjs').Breakdown} view
 * @param {import('./prompt-breakdown.mjs').PublicExecution} execution
 */
export function validateApprovedBreakdown(view, execution) {
  keys(view, ['version', 'mode', 'execution', 'cutoff', 'rootScope', 'nodes']);
  assert.ok(view.version === '2.0.0' && view.mode === 'trace' && slug(view.execution)
    && view.execution === execution.id && view.cutoff === execution.cutoff
    && count(view.rootScope) && view.rootScope === publishedUsage(execution), 'Breakdown differs from the approved public window.');
  assert.ok(Array.isArray(view.nodes) && view.nodes.length, 'Missing public breakdown nodes.');
  const previous = new Map();
  const children = new Map();
  for (const [index, node] of view.nodes.entries()) {
    keys(node, ['id', 'parent', 'kind', 'capability', 'exclusive', 'inclusive', 'duration', 'status', 'retryOf', 'coverage', 'methods']);
    assert.ok(coverage.has(node.coverage) && Array.isArray(node.methods)
      && node.methods.every((method, index) => methods.has(method) && (index === 0 || node.methods[index - 1] < method))
      && (node.kind === 'shared' ? node.methods.every(method => method === 'shared_unattributed') : !node.methods.includes('shared_unattributed')),
    'Invalid public attribution evidence.');
    assert.ok(node.id === 'b' + index && breakdownKinds.has(node.kind)
      && (index === 0 ? node.parent === null && node.kind === 'prompt'
        : previous.has(node.parent) && node.kind !== 'prompt'), 'Invalid public hierarchy.');
    assert.ok((node.coverage === 'complete' && count(node.exclusive))
      || (node.coverage === 'empty' && node.exclusive === 0)
      || (['partial', 'unavailable'].includes(node.coverage) && node.exclusive === null),
    'Public direct coverage differs from reconciled usage.');
    assert.ok([node.exclusive, node.inclusive, node.duration].every(value => value === null || count(value)));
    assert.ok(node.status === breakdownStatus(node.status), 'Unapproved public outcome.');
    assert.ok(node.capability === null
      || (typeof node.capability === 'string' && capabilities.has(kinds[node.kind] + ':' + node.capability)),
    'Unapproved public capability.');
    previous.set(node.id, node);
    if (!children.has(node.parent)) children.set(node.parent, []);
    children.get(node.parent).push(node);
  }
  for (const node of view.nodes) {
    if (node.retryOf !== null) {
      const before = previous.get(node.retryOf);
      assert.ok(before && before.id !== node.id && before.parent === node.parent && before.kind === node.kind
        && before.capability === node.capability, 'Invalid public retry.');
      let current = before;
      const visited = new Set([node.id]);
      while (current) {
        assert.ok(!visited.has(current.id), 'Cyclic public retry.');
        visited.add(current.id);
        current = previous.get(current.retryOf);
      }
    }
    if (node.inclusive === null) continue;
    const parts = [node.exclusive, ...(children.get(node.id) ?? []).map(({ inclusive }) => inclusive)];
    const sum = parts.reduce((a, b) => a + (b ?? 0), 0);
    assert.ok(parts.every(count) && count(sum) && sum === node.inclusive, 'Public inclusive usage does not reconcile.');
  }
  const root = view.nodes[0].inclusive;
  assert.ok(root === null || root >= view.rootScope, 'Inclusive total is below the published root scope.');
  return view;
}

export function validatePublication(view, execution, digest) {
  assert.ok(typeof digest === 'string' && /^[a-f0-9]{64}$/.test(digest) && breakdownDigest(view) === digest,
    'Breakdown lacks an approved publication digest.');
  return validateApprovedBreakdown(view, execution);
}

/** @param {import('./prompt-breakdown.mjs').PublicExecution[]} executions */
export function readApprovedBreakdowns(executions) {
  /** @type {Map<string, import('./execution-breakdown.mjs').Breakdown>} */
  const result = new Map();
  const published = new Map(executions.map(execution => [execution.id, execution]));
  const approvals = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/factory/execution-breakdown-approvals.json'), 'utf8'));
  keys(approvals, ['version', 'digests']);
  assert.ok(approvals.version === '2.0.0' && approvals.digests
    && typeof approvals.digests === 'object' && !Array.isArray(approvals.digests), 'Invalid breakdown approval list.');
  const files = fs.existsSync(directory) ? fs.readdirSync(directory, { withFileTypes: true }) : [];
  for (const entry of files.filter(file => file.name.endsWith('.json'))) {
    const id = entry.name.slice(0, -5);
    assert.ok(entry.isFile() && slug(id) && published.has(id), 'Breakdown must target a published execution.');
    const data = JSON.parse(fs.readFileSync(path.join(directory, entry.name), 'utf8'));
    result.set(id, validatePublication(data, published.get(id), Object.hasOwn(approvals.digests, id) ? approvals.digests[id] : null));
  }
  assert.equal(result.size, Object.keys(approvals.digests).length, 'Approved breakdown is absent from the public catalogue.');
  return result;
}

/** An aggregate breakdown from the public telemetry export: the same node vocabulary as an approved trace
 * breakdown, with the export's names and class measures, and children that sum exactly to the native root. */
export function validateExportBreakdown(view) {
  keys(view, ['version', 'mode', 'execution', 'cutoff', 'rootScope', 'nodes']);
  assert.ok(view.version === '2.0.0' && view.mode === 'export' && typeof view.execution === 'string' && count(view.rootScope),
    'Invalid telemetry export breakdown.');
  let children = 0;
  for (const [index, node] of view.nodes.entries()) {
    keys(node, ['id', 'parent', 'kind', 'capability', 'name', 'exclusive', 'inclusive', 'duration', 'status', 'retryOf', 'coverage', 'methods', 'measures']);
    assert.ok(node.id === 'b' + index && breakdownKinds.has(node.kind) && (index === 0
      ? node.parent === null && node.kind === 'prompt' && node.exclusive === view.rootScope : node.parent === 'b0' && node.kind !== 'prompt'),
    'Invalid telemetry export hierarchy.');
    assert.ok(coverage.has(node.coverage) && node.methods.length === 1 && methods.has(node.methods[0])
      && (node.kind === 'shared') === (node.methods[0] === 'shared_unattributed') && count(node.exclusive), 'Invalid telemetry export evidence.');
    assert.ok(node.capability === null || capabilities.has(kinds[node.kind] + ':' + node.capability), 'Unapproved public capability.');
    if (index) children += node.exclusive;
  }
  assert.equal(children, view.rootScope, 'Telemetry export origins differ from the native total.');
  return view;
}
