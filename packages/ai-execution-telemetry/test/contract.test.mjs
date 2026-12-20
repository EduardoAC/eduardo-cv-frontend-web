import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { contractDir, loadSchema, validate, validateDef } from '../src/contract/validate.mjs';

const facts = loadSchema('facts');
const measures = facts['x-measures'];
const fixtureDir = path.join(contractDir, 'fixtures');
const fixtures = fs.readdirSync(fixtureDir).filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: f, doc: JSON.parse(fs.readFileSync(path.join(fixtureDir, f), 'utf8')) }));
const inputMeasures = ['tokens.uncached', 'tokens.cache_read', 'tokens.cache_write', 'tokens.cache_write.5m', 'tokens.cache_write.1h'];

test('every schema declares $schema and a versioned $id', () => {
  for (const name of ['facts', 'export', 'cli', 'project-config']) {
    const schema = loadSchema(name);
    assert.ok(schema.$schema, name);
    assert.match(schema.$id, /:v0$/, name);
  }
});

test('the measure enum and x-measures agree, and every unit is declared', () => {
  assert.deepEqual(Object.keys(measures).sort(), [...facts.$defs.measure.enum].sort());
  for (const { unit } of Object.values(measures)) assert.ok(facts.$defs.unit.enum.includes(unit));
});

test('package defaults follow the project-config schema', () => {
  const defaults = JSON.parse(fs.readFileSync(path.join(contractDir, 'defaults.v0.json'), 'utf8'));
  assert.deepEqual(validate(loadSchema('project-config'), defaults), []);
  for (const rule of defaults.telemetryTools) assert.doesNotThrow(() => new RegExp(rule.pattern));
});

test('the contract lists the seven required fixtures', () => {
  assert.deepEqual(fixtures.map((f) => f.doc.fixture).sort(), ['cache-rebuild-prefix-change', 'cache-rebuild-ttl', 'compaction',
    'multi-tool-request', 'redacted-thinking', 'skill-then-tools', 'task-subagent']);
});

for (const { file, doc } of fixtures) {
  test(`fixture ${file} is valid and self-consistent`, () => {
    assert.deepEqual(validateDef(facts, 'fixture', doc), []);
    assert.equal(doc.fixture + '.json', file);
    const { nodes, requests } = doc.input;
    const ids = new Set([...nodes.map((n) => n.id), ...requests.map((r) => r.id)]);
    for (const node of nodes) if (node.parent !== null) assert.ok(ids.has(node.parent), `${node.id} parent`);
    const parent = new Map([...nodes.map((n) => [n.id, n.parent]), ...requests.map((r) => [r.id, r.parent])]);
    const segmentIds = new Set();
    for (const request of requests) {
      assert.ok(ids.has(request.parent), `${request.id} parent`);
      for (const segment of [...request.context, ...request.output]) {
        if (segment.origin !== null) assert.ok(ids.has(segment.origin), `${request.id}/${segment.id} origin`);
        segmentIds.add(`${request.id}/${segment.id}`);
      }
      // Context estimates cover the native input exactly in these fixtures.
      const input = inputMeasures.reduce((sum, m) => sum + (request.native[m] ?? 0), 0);
      assert.equal(request.context.reduce((sum, s) => sum + s.tokens, 0), input, `${request.id} context`);
    }
    const value = new Map();
    for (const [node, measure, amount, method, coverage, reason] of doc.expected.facts) {
      const key = `${node}|${measure}`;
      assert.ok(!value.has(key), `duplicate fact ${key}`);
      value.set(key, amount);
      assert.ok(ids.has(node) || segmentIds.has(node), `unknown node ${node}`);
      assert.equal(amount === null, coverage === 'none', `${key}: null value iff coverage none`);
      assert.equal(reason === null, coverage === 'full', `${key}: reason iff coverage is not full`);
      if (requests.some((r) => r.id === node)) assert.equal(method, 'native', `${key}: requests carry native facts`);
      else assert.notEqual(method, 'native', `${key}: segments are apportioned or estimated`);
    }
    const get = (node, measure) => value.get(`${node}|${measure}`);
    for (const request of requests) {
      for (const measure of Object.keys(measures)) {
        const native = request.native[measure];
        if (native === null) {
          assert.equal(get(request.id, measure), null, `${request.id} ${measure} is null`);
          assert.equal(doc.expected.facts.find((f) => f[0] === request.id && f[1] === measure)?.[5], request.nativeReasons[measure]);
          continue;
        }
        assert.equal(get(request.id, measure) ?? 0, native ?? 0, `${request.id} ${measure} native`);
        // Rule 5: a request's children sum exactly to its native value, per measure.
        const children = [...request.context, ...request.output].reduce((sum, s) => sum + (get(`${request.id}/${s.id}`, measure) ?? 0), 0);
        assert.equal(children, native ?? 0, `${request.id} ${measure} conservation`);
      }
    }
    for (const rebuild of doc.expected.rebuilds) {
      assert.equal(get(`${rebuild.request}/${rebuild.segment}`, rebuild.measure), rebuild.value, `rebuild ${rebuild.segment}`);
    }
    const within = (id, ancestor) => { for (let at = id; at; at = parent.get(at)) if (at === ancestor) return true; return false; };
    for (const [node, expected] of Object.entries(doc.expected.scope)) {
      const totals = {};
      for (const request of requests.filter((r) => within(r.id, node))) {
        for (const [measure, native] of Object.entries(request.native)) {
          totals[measure] = native === null || totals[measure] === null ? null : (totals[measure] ?? 0) + native;
        }
      }
      const nonZero = Object.fromEntries(Object.entries(totals).filter(([, v]) => v !== 0));
      assert.deepEqual(nonZero, expected, `scope ${node}`);
    }
    const origin = new Map([...requests.flatMap((r) => [...r.context, ...r.output].map((s) => [`${r.id}/${s.id}`, s.origin]))]);
    for (const [node, expected] of Object.entries(doc.expected.origin)) {
      const totals = {};
      for (const [fact, measure, amount] of doc.expected.facts) {
        if (origin.get(fact) === node && amount) totals[measure] = (totals[measure] ?? 0) + amount;
      }
      assert.deepEqual(totals, expected, `origin ${node}`);
    }
  });
}
