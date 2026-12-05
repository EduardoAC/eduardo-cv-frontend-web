import os from 'node:os';
import { findOwnRollout, readContextEvidence, readRollout, reconcileResponses } from './usage.mjs';

const [after, through] = process.argv.slice(2);
if (!after || !through) throw new Error('Supply an exclusive start and inclusive cutoff with two UTC timestamps.');
const id = process.env.CODEX_THREAD_ID;
const file = findOwnRollout(os.homedir(), id);
const { streams } = reconcileResponses(readRollout(file, after, through), [{ key: id, label: 'Primary rollout' }]);
const stream = streams[0];
const evidence = readContextEvidence(file, after, through);
console.log(JSON.stringify({ after, through, modelResponses: stream.response_count,
  firstInput: stream.input_per_response?.first ?? null,
  lastInput: stream.input_per_response?.last ?? null,
  peakInput: stream.input_per_response?.maximum ?? null,
  toolCalls: evidence.tool_calls,
  exactRepeatedToolCalls: evidence.exact_repeated_tool_calls,
  toolResultRecords: evidence.tool_result_records,
  toolResultSerializedBytes: evidence.tool_result_serialized_bytes,
  attribution: 'Result bytes and repeated calls are evidence of exposure, not provider token attribution.',
}, null, 2));
