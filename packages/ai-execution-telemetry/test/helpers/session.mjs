// A synthetic Claude Code session on disk: prompt p1 runs a telemetry command, an ordinary command and a Task
// subagent; prompt p2 follows a compaction. Usage is invented; content is placeholder text.
import fs from 'node:fs';
import path from 'node:path';

export const sessionId = '33333333-4444-5555-6666-777777777777';

const usage = (input, write, read, output, thinking = null) => ({ input_tokens: input, cache_creation_input_tokens: write,
  cache_read_input_tokens: read, output_tokens: output, cache_creation: { ephemeral_1h_input_tokens: write, ephemeral_5m_input_tokens: 0 },
  ...(thinking === null ? {} : { output_tokens_details: { thinking_tokens: thinking } }) });

export function mainRows() {
  const base = { sessionId, cwd: '/synthetic' };
  const at = (s) => `2026-01-01T10:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.000Z`;
  const user = (uuid, parentUuid, promptId, s, content, extra = {}) => ({ ...base, type: 'user', uuid, parentUuid, promptId, timestamp: at(s),
    message: { role: 'user', content }, ...extra });
  const assistant = (uuid, parentUuid, id, s, content, u, stop) => ({ ...base, type: 'assistant', uuid, parentUuid, timestamp: at(s),
    message: { id, model: 'synthetic-model', usage: u, stop_reason: stop, content } });
  return [
    user('u1', null, 'p1', 0, 'FIRST PROMPT '.repeat(20)),
    { ...base, type: 'attachment', uuid: 'att1', parentUuid: 'u1', timestamp: at(0), attachment: { type: 'instructions' },
      rendered: [{ content: 'Always-loaded instruction text. '.repeat(30) }] },
    // Streamed: thinking, then two tool calls in later rows of the same message.
    assistant('a1', 'att1', 'msg-1', 1, [{ type: 'thinking', thinking: 'reasoning '.repeat(30) }], usage(5, 6_000, 0, 10, 40), null),
    assistant('a1b', 'a1', 'msg-1', 1, [{ type: 'tool_use', id: 'tel', name: 'Bash', input: { command: 'aiet rollup --by tool' } }], usage(5, 6_000, 0, 120, 40), null),
    assistant('a1c', 'a1b', 'msg-1', 1, [{ type: 'tool_use', id: 'task', name: 'Task', input: { subagent_type: 'reviewer', prompt: 'review it' } }],
      usage(5, 6_000, 0, 160, 40), 'tool_use'),
    user('r1', 'a1c', 'p1', 30, [{ type: 'tool_result', tool_use_id: 'tel', content: 'telemetry output '.repeat(40) },
      { type: 'tool_result', tool_use_id: 'task', content: 'review result '.repeat(60) }]),
    assistant('a2', 'r1', 'msg-2', 31, [{ type: 'text', text: 'done '.repeat(10) }], usage(3, 900, 6_005, 30, 0), 'end_turn'),
    { ...base, type: 'system', subtype: 'compact_boundary', uuid: 'cb', parentUuid: 'a2', timestamp: at(120) },
    user('cs', 'cb', 'p2', 121, 'SUMMARY '.repeat(50), { isCompactSummary: true }),
    user('u2', 'cs', 'p2', 122, 'SECOND PROMPT '.repeat(10)),
    assistant('a3', 'u2', 'msg-3', 123, [{ type: 'text', text: 'ok' }], usage(4, 700, 5_000, 8), 'end_turn'),
  ];
}

export function subagentRows() {
  const base = { sessionId, cwd: '/synthetic', isSidechain: true, agentId: 'sub1' };
  return [
    { ...base, type: 'user', uuid: 's-u1', parentUuid: null, promptId: 'p1', timestamp: '2026-01-01T10:00:02.000Z', message: { role: 'user', content: 'review it' } },
    { ...base, type: 'assistant', uuid: 's-a1', parentUuid: 's-u1', timestamp: '2026-01-01T10:00:03.000Z',
      message: { id: 'sub-msg-1', model: 'synthetic-model', usage: usage(2, 3_000, 0, 50), stop_reason: 'end_turn', content: [{ type: 'text', text: 'looks fine' }] } },
  ];
}

const jsonl = (rows) => rows.map((row) => JSON.stringify(row)).join('\n') + '\n';

// Write the session under dir; returns the main transcript path. upTo cuts the main transcript after that many rows.
export function writeSession(dir, { upTo = null } = {}) {
  const main = path.join(dir, `${sessionId}.jsonl`);
  const rows = mainRows();
  fs.writeFileSync(main, jsonl(upTo === null ? rows : rows.slice(0, upTo)));
  const sub = path.join(dir, sessionId, 'subagents');
  fs.mkdirSync(sub, { recursive: true });
  fs.writeFileSync(path.join(sub, 'agent-sub1.jsonl'), jsonl(subagentRows()));
  fs.writeFileSync(path.join(sub, 'agent-sub1.meta.json'), JSON.stringify({ agentType: 'reviewer', toolUseId: 'task', finished: true }));
  return main;
}

export function appendRest(main, from) {
  fs.appendFileSync(main, jsonl(mainRows().slice(from)));
}
