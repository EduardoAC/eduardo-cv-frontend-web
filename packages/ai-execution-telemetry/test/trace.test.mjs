import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { fromPlain, toPlain, traceOp } from '../src/trace/ops.mjs';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const call = (op, input) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'aiet-trace-'));
  try {
    const run = spawnSync(process.execPath, [cli, 'trace', op, '--input', '-', '--home', home, '--json'], { input: JSON.stringify(input), encoding: 'utf8' });
    return { status: run.status, ...JSON.parse(run.stdout, fromPlain) };
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
};
const row = (o) => JSON.stringify(o);
const transcript = [
  row({ type: 'user', uuid: 'u1', sessionId: 's1', promptId: 'p1', timestamp: '2026-01-01T00:00:00Z', message: { content: 'PRIVATE PROMPT' } }),
  row({ type: 'assistant', uuid: 'a1', parentUuid: 'u1', timestamp: '2026-01-01T00:00:01Z', requestedModel: 'model-a[1m]',
    message: { id: 'm1', model: 'model-a', usage: { input_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 20, output_tokens: 7 },
      content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'PRIVATE ARG' } }] } }),
  row({ type: 'assistant', uuid: 'a2', parentUuid: 'u1', timestamp: '2026-01-01T00:00:02Z',
    message: { id: 'm1', model: 'model-a', usage: { input_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 20, output_tokens: 9 } } }),
].join('\n') + '\n';

test('trace ops round-trip Maps and Sets and parse a transcript to canonical usage without text', () => {
  const plain = toPlain(new Map([['a', new Set([1, 2])]]));
  assert.deepEqual(JSON.parse(JSON.stringify(plain), fromPlain), new Map([['a', new Set([1, 2])]]));
  assert.deepEqual(traceOp('version'), { trace: '1.0.0' });
  const { parsed, categories } = call('claude-transcript', { text: transcript }).result;
  assert.equal(parsed.session, 's1');
  const prompt = parsed.prompts.get('p1');
  assert.ok(prompt.digests instanceof Set && prompt.responses instanceof Map);
  assert.equal(prompt.configuredModel, 'model-a');
  // A streamed response counts once, with its largest counters.
  assert.deepEqual(prompt.responses.get('m1').usage, { input_tokens: 125, cached_input_tokens: 100, cache_write_input_tokens: 20,
    uncached_input_tokens: 5, output_tokens: 9, reasoning_output_tokens: null, total_tokens: 134 });
  assert.deepEqual(categories, { Bash: 'shell' });
  assert.doesNotMatch(JSON.stringify(toPlain(parsed)), /PRIVATE/);
});

test('trace claude answers per item in a batch, and a bad op or input is a usage or runtime error', () => {
  const input = { id: 'p', session: 's1', started: '2026-01-01T00:00:00.000Z', finished: '2026-01-01T00:00:02.000Z',
    cutoff: '2026-01-01T00:00:02.000Z', outcome: 'completed', configuredModel: 'model-a', effort: null, responses: [], tools: [], agents: [] };
  const batch = call('claude', { batch: [input, { ...input, agents: null }] });
  assert.deepEqual(batch.result.map((item) => item.ok), [true, false]);
  assert.equal(batch.result[0].value.schema_version, '1.0.0');
  assert.deepEqual([call('nope', {}).status, call('nope', {}).error.code], [2, 'usage']);
  const single = call('claude', { ...input, agents: null });
  assert.deepEqual([single.status, single.ok], [3, false]);
});
