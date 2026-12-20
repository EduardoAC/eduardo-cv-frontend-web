// Synthetic Claude Code transcript: prompt p1's first request runs one telemetry command and one ordinary
// command; the next request ends the turn. Prompt p2 carries the telemetry result. All writes are 1h writes.
import { compileRules, loadDefaults, mergeConfig } from '../../src/config.mjs';

export const session = '22222222-3333-4444-5555-666666666666';
export const rules = compileRules(mergeConfig(loadDefaults(), { version: 1,
  instructions: [{ file: 'AGENTS.md', clients: ['claude-code'], pattern: 'telemetry hook' }],
  workPaths: ['(?:^|/)telemetry-src/'],
  gate: { prompts: 5, telemetryCalls: 0, cacheReadPerRequest: 50, cache_write: 200, output: 0, uncached: 0 } }));

export function transcript() {
  const base = { sessionId: session, cwd: '/synthetic' };
  const usage = (write, read, output) => ({ input_tokens: 5, cache_creation_input_tokens: write, cache_read_input_tokens: read,
    output_tokens: output, cache_creation: { ephemeral_1h_input_tokens: write, ephemeral_5m_input_tokens: 0 } });
  const assistant = (uuid, parentUuid, message, at, content, use, stop) => ({ ...base, type: 'assistant', uuid, parentUuid,
    timestamp: at, message: { id: message, model: 'synthetic-model', usage: use, stop_reason: stop, content } });
  return [
    { ...base, type: 'user', uuid: 'u1', parentUuid: null, promptId: 'p1', timestamp: '2026-01-01T10:00:00.000Z',
      message: { role: 'user', content: 'PRIVATE PROMPT TEXT' } },
    // {"command":"aiet gate --prompts 50"} and {"command":"ls"}: 36 and 16 visible bytes.
    assistant('a1', 'u1', 'msg-1', '2026-01-01T10:00:01.000Z', [
      { type: 'tool_use', id: 'tel', name: 'Bash', input: { command: 'aiet gate --prompts 50' } },
      { type: 'tool_use', id: 'ord', name: 'Bash', input: { command: 'ls' } }], usage(1_000, 0, 60), 'tool_use'),
    { ...base, type: 'user', uuid: 'r1', parentUuid: 'a1', promptId: 'p1', timestamp: '2026-01-01T10:00:02.000Z',
      message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tel', content: 'x'.repeat(300) },
        { type: 'tool_result', tool_use_id: 'ord', content: 'y'.repeat(90) }] } },
    assistant('a2', 'r1', 'msg-2', '2026-01-01T10:00:03.000Z', [{ type: 'text', text: 'done' }], usage(200, 1_000, 10), 'end_turn'),
    { ...base, type: 'user', uuid: 'u2', parentUuid: 'a2', promptId: 'p2', timestamp: '2026-01-01T10:01:00.000Z',
      message: { role: 'user', content: 'SECOND PROMPT TEXT' } },
    assistant('a3', 'u2', 'msg-3', '2026-01-01T10:01:01.000Z', [{ type: 'text', text: 'ok' }], usage(50, 1_200, 5), 'end_turn'),
  ].map((line) => JSON.stringify(line)).join('\n') + '\n';
}

// A prompt with no telemetry calls whose instruction share is written once and read on every other request.
export function quiet(requests, instructionTokens, extra = {}) {
  const instructions = { uncached: 0, cache_write: instructionTokens, cache_read: instructionTokens * (requests - 1), output: 0 };
  return { estimator: 'self-cost/1', method: 'estimate', coverage: 'main_stream', requests, instructionTokens, telemetryCalls: 0,
    telemetryWork: false, ttlReported: true, writes1h: { instructions: 0, tools: 0 },
    parts: { instructions, tools: { uncached: 0, cache_write: 0, cache_read: 0, output: 0 } },
    telemetry: { ...instructions, weighted: 0 }, prompt: { weighted: 1_000 }, ...extra };
}
