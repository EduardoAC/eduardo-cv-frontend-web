import fs from 'node:fs';
import os from 'node:os';
import { findOwnRollout } from './usage.mjs';

const [after, through] = process.argv.slice(2);
if (!after || !through) throw new Error('Supply an inclusive evidence window with two UTC timestamps.');
const file = findOwnRollout(os.homedir(), process.env.CODEX_THREAD_ID);
const observations = new Map();
const calls = new Map();
let resultBytes = 0;
let resultCount = 0;
for (const line of fs.readFileSync(file, 'utf8').trimEnd().split('\n')) {
  const row = JSON.parse(line);
  if (row.timestamp < after || row.timestamp > through) continue;
  const event = row.payload ?? {};
  if (row.type === 'token_usage_record') observations.set(event.response_id, event.usage);
  if (row.type !== 'response_item') continue;
  if (['function_call', 'custom_tool_call'].includes(event.type)) {
    const key = JSON.stringify([event.name, event.arguments ?? event.input]);
    calls.set(key, (calls.get(key) ?? 0) + 1);
  }
  if (['function_call_output', 'custom_tool_call_output'].includes(event.type)) {
    resultBytes += Buffer.byteLength(JSON.stringify(event.output) ?? '');
    resultCount++;
  }
}
const inputs = [...observations.values()].map((usage) => usage.input_tokens);
console.log(JSON.stringify({ after, through, modelResponses: inputs.length,
  firstInput: inputs[0] ?? null, lastInput: inputs.at(-1) ?? null,
  peakInput: inputs.length ? Math.max(...inputs) : null,
  toolCalls: [...calls.values()].reduce((sum, count) => sum + count, 0),
  exactRepeatedToolCalls: [...calls.values()].reduce((sum, count) => sum + count - 1, 0),
  toolResultRecords: resultCount, toolResultSerializedBytes: resultBytes,
  attribution: 'Result bytes and repeated calls are evidence of exposure, not provider token attribution.',
}, null, 2));
