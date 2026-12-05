import os from 'node:os';
import { findOwnRollout, readContextEvidence, readRollout, reconcileResponses } from './usage.mjs';

const [after, through] = process.argv.slice(2);
const id = process.env.CODEX_THREAD_ID;
const file = findOwnRollout(os.homedir(), id);
const records = readRollout(file, after, through);
const capture = reconcileResponses(records, [{ key: id, label: 'Primary rollout' }]);
const stream = capture.streams[0];
if (stream.cutoff) Object.assign(stream, readContextEvidence(file, after, stream.cutoff));
process.stdout.write(JSON.stringify(capture, null, 2) + '\n');
