import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { loadConfig } from '../src/config.mjs';
import { contractDir, loadSchema, validate, validateDef } from '../src/contract/validate.mjs';

const facts = loadSchema('facts');
const measures = facts['x-measures'];
const fixtureDir = path.join(contractDir, 'fixtures');
const fixtures = fs.readdirSync(fixtureDir).filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: f, doc: JSON.parse(fs.readFileSync(path.join(fixtureDir, f), 'utf8')) }));
// Input base measures: the TTL parts are subsets of tokens.cache_write and never add to it.
const inputMeasures = ['tokens.uncached', 'tokens.cache_read', 'tokens.cache_write'];

test('every schema declares $schema and a versioned $id', () => {
  for (const name of ['facts', 'export', 'cli', 'project-config']) {
    const schema = loadSchema(name);
    assert.ok(schema.$schema, name);
    assert.match(schema.$id, /:v1$/, name);
  }
});

test('the measure enum and x-measures agree, and every unit is declared', () => {
  assert.deepEqual(Object.keys(measures).sort(), [...facts.$defs.measure.enum].sort());
  for (const { unit } of Object.values(measures)) assert.ok(facts.$defs.unit.enum.includes(unit));
});

test('every measure has a role over declared measures, and a partition sums to its base', () => {
  for (const [measure, { role, partitionedBy }] of Object.entries(measures)) {
    assert.match(role, /^(base|subset_of:[\w.]+|derived_from:[\w.]+(,[\w.]+)*)$/, measure);
    for (const other of role.split(':')[1]?.split(',') ?? []) assert.ok(measures[other], `${measure} refers to ${other}`);
    for (const part of partitionedBy ?? []) assert.equal(measures[part].role, `subset_of:${measure}`, `${part} partitions ${measure}`);
  }
  assert.equal(measures['tokens.reasoning'].role, 'subset_of:tokens.output');
  assert.match(measures['tokens.input_equivalent'].role, /^derived_from:/);
  for (const doc of fixtures.map((f) => f.doc)) {
    for (const r of doc.input.requests) {
      const parts = (r.native['tokens.cache_write.5m'] ?? 0) + (r.native['tokens.cache_write.1h'] ?? 0);
      if ('tokens.cache_write.5m' in r.native) assert.equal(r.native['tokens.cache_write'], parts, `${doc.fixture} ${r.id} base`);
    }
  }
});

test('package defaults follow the project-config schema', () => {
  const defaults = JSON.parse(fs.readFileSync(path.join(contractDir, 'defaults.v1.json'), 'utf8'));
  assert.deepEqual(validate(loadSchema('project-config', 'v1.2'), defaults), []);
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
    const kinds = new Map(nodes.map((n) => [n.id, n.kind]));
    const requestIds = new Set(requests.map((r) => r.id));
    const value = new Map();
    for (const [node, measure, amount, method, coverage, reason] of doc.expected.facts) {
      const key = `${node}|${measure}`;
      assert.ok(!value.has(key), `duplicate fact ${key}`);
      value.set(key, amount);
      assert.equal(amount === null, coverage === 'none', `${key}: null value iff coverage none`);
      assert.equal(reason === null, coverage === 'full', `${key}: reason iff coverage is not full`);
      if (requestIds.has(node)) { assert.equal(method, 'native', `${key}: requests carry native facts`); continue; }
      // No per-request segment facts: the only other facts are execution nodes' non-carry shares.
      assert.ok(['workflow', 'prompt', 'phase', 'agent', 'skill', 'tool'].includes(kinds.get(node)), `${key}: execution node`);
      assert.notEqual(method, 'native', `${key}: execution nodes are apportioned or estimated`);
      assert.notEqual(measure, 'tokens.cache_read', `${key}: carry goes to aggregates only`);
    }
    const get = (node, measure) => value.get(`${node}|${measure}`);
    const share = new Map();
    for (const [request, segment, measure, amount, , coverage, reason] of doc.expected.shares) {
      const key = `${request}/${segment}|${measure}`;
      assert.ok(segmentIds.has(`${request}/${segment}`), `unknown segment ${request}/${segment}`);
      assert.ok(!share.has(key), `duplicate share ${key}`);
      assert.equal(reason === null, coverage === 'full', `${key}: reason iff coverage is not full`);
      share.set(key, amount);
    }
    const shareOf = (node, measure) => share.get(`${node}|${measure}`);
    for (const request of requests) {
      for (const measure of Object.keys(measures)) {
        const native = request.native[measure];
        if (native === null) {
          assert.equal(get(request.id, measure), null, `${request.id} ${measure} is null`);
          assert.equal(doc.expected.facts.find((f) => f[0] === request.id && f[1] === measure)?.[5], request.nativeReasons[measure]);
          continue;
        }
        assert.equal(get(request.id, measure) ?? 0, native ?? 0, `${request.id} ${measure} native`);
        // Rule 5: a request's shares sum exactly to its native value, per measure.
        const children = [...request.context, ...request.output].reduce((sum, s) => sum + (shareOf(`${request.id}/${s.id}`, measure) ?? 0), 0);
        assert.equal(children, native ?? 0, `${request.id} ${measure} conservation`);
      }
    }
    for (const rebuild of doc.expected.rebuilds) {
      assert.equal(shareOf(`${rebuild.request}/${rebuild.segment}`, rebuild.measure), rebuild.value, `rebuild ${rebuild.segment}`);
    }
    const origin = new Map([...requests.flatMap((r) => [...r.context, ...r.output].map((s) => [`${r.id}/${s.id}`, s.origin]))]);
    const byOrigin = new Map();
    // A rebuild's cache writes (base and TTL parts) are charged to the request scope's @cache_rebuild:<cause> node.
    const rebuilt = new Map(doc.expected.rebuilds.map((r) => [`${r.request}/${r.segment}`, r.cause]));
    const scopeOf = new Map(requests.map((r) => [r.id, r.parent]));
    for (const [request, segment, measure, amount] of doc.expected.shares) {
      const cause = measure.startsWith('tokens.cache_write') ? rebuilt.get(`${request}/${segment}`) : undefined;
      const node = cause ? `${scopeOf.get(request)}/@cache_rebuild:${cause}` : origin.get(`${request}/${segment}`);
      if (node === null || !amount) continue;
      const totals = byOrigin.get(node) ?? {};
      totals[measure] = (totals[measure] ?? 0) + amount;
      byOrigin.set(node, totals);
    }
    // Execution-node facts are exactly their non-carry origin totals.
    for (const [node, totals] of byOrigin) {
      if (!kinds.has(node)) continue;
      for (const [measure, amount] of Object.entries(totals)) {
        if (measure !== 'tokens.cache_read') assert.equal(get(node, measure), amount, `${node} ${measure} fact`);
      }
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
    for (const [node, expected] of Object.entries(doc.expected.origin)) assert.deepEqual(byOrigin.get(node) ?? {}, expected, `origin ${node}`);
  });
}

test('v1 is the v0 contract with its version identifiers and titles bumped, and a v0 project file still loads', () => {
  const bump = (text) => text.replaceAll(':v0"', ':v1"').replace(/^( {2}"title": "[^"\n]*) v0",$/m, '$1 v1",').replaceAll(/\b(facts|export|cli)\/v0\b/g, '$1/v1')
    .replaceAll(/\b(defaults|facts|export|cli|project-config)\.v0\./g, '$1.v1.').replace('"version": { "const": 0 }', '"version": { "const": 1 }');
  for (const name of ['facts', 'export', 'cli', 'project-config']) {
    const read = (v) => fs.readFileSync(path.join(contractDir, `${name}.${v}.schema.json`), 'utf8');
    assert.equal(read('v1'), bump(read('v0')), name);
    assert.match(JSON.parse(read('v1')).title, / v1$/, `${name} title`);
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-v0-'));
  try {
    fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 0, gate: { prompts: 3 } }));
    assert.equal(loadConfig({ cwd: dir, env: {} }).config.gate.prompts, 3);
    fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 2 }));
    assert.throws(() => loadConfig({ cwd: dir, env: {} }), /version/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('facts v1.1 is v1 plus the instructions_unresolved reason, and its fixture validates', () => {
  const v1 = loadSchema('facts');
  const v11 = loadSchema('facts', 'v1.1');
  assert.equal(v11.$id, 'urn:ai-execution-telemetry:contract:facts:v1.1');
  assert.deepEqual(v11.$defs.reason.enum.filter((r) => !v1.$defs.reason.enum.includes(r)), ['instructions_unresolved']);
  assert.deepEqual(v11['x-measures'], v1['x-measures']);
  const doc = JSON.parse(fs.readFileSync(path.join(fixtureDir, 'facts', 'reason-instructions-unresolved.json'), 'utf8'));
  assert.deepEqual(validate(v11, doc), []);
  assert.notDeepEqual(validate(v1, doc), [], 'v1 refuses the new reason');
  // Every v1 fixture is still a valid v1.1 fixture.
  for (const { doc: fixture } of fixtures) assert.deepEqual(validateDef(v11, 'fixture', fixture), [], fixture.fixture);
});

test('project-config v1.1 adds skills, phases and publicTools to v1; a version 1 file is read against it', (t) => {
  const v1 = loadSchema('project-config');
  const v11 = loadSchema('project-config', 'v1.1');
  assert.equal(v11.$id, 'urn:ai-execution-telemetry:contract:project-config:v1.1');
  assert.deepEqual(Object.keys(v11.properties).filter((k) => !(k in v1.properties)), ['skills', 'phases', 'publicTools']);
  const doc = JSON.parse(fs.readFileSync(path.join(fixtureDir, 'project-config', 'v1.1.json'), 'utf8'));
  assert.deepEqual(validate(v11, doc), []);
  assert.notDeepEqual(validate(v1, doc), [], 'v1 refuses the new keys');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-config-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify(doc));
  const { rules } = loadConfig({ cwd: dir, env: {} });
  // Lists extend the defaults: the Skill tool signal comes first.
  assert.deepEqual(rules.skills.map((r) => r.tools[0]), ['Skill', 'Bash', 'Read']);
  assert.equal(rules.skills[1].regex.exec('node tools/load-skill.mjs load web-quality')[1], 'web-quality');
  assert.deepEqual([rules.phases.map((r) => r.phase), rules.publicTools], [['closeout'], ['mcp__browser__navigate']]);
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 1, skills: [{ tools: ['Read'], pattern: 'SKILL\\.md' }] }));
  assert.throws(() => loadConfig({ cwd: dir, env: {} }), /capture group/);
});

test('project-config v1.2 adds telemetryWorkPrompts to v1.1; a version 1 file is read against it', (t) => {
  const v11 = loadSchema('project-config', 'v1.1');
  const v12 = loadSchema('project-config', 'v1.2');
  assert.equal(v12.$id, 'urn:ai-execution-telemetry:contract:project-config:v1.2');
  assert.deepEqual(Object.keys(v12.properties).filter((k) => !(k in v11.properties)), ['telemetryWorkPrompts']);
  const doc = JSON.parse(fs.readFileSync(path.join(fixtureDir, 'project-config', 'v1.2.json'), 'utf8'));
  assert.deepEqual(validate(v12, doc), []);
  assert.notDeepEqual(validate(v11, doc), [], 'v1.1 refuses the new key');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-config-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify(doc));
  const { rules } = loadConfig({ cwd: dir, env: {} });
  // Compiled case-insensitively.
  assert.deepEqual(rules.telemetryWorkPrompts.map((regex) => regex.test('Run the METER')), [true, false]);
  fs.writeFileSync(path.join(dir, '.ai-execution-telemetry.json'), JSON.stringify({ version: 1, telemetryWorkPrompts: ['('] }));
  assert.throws(() => loadConfig({ cwd: dir, env: {} }), /Invalid pattern/);
});
