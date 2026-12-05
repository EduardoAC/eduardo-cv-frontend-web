import os from 'node:os';
import { findOwnRollout, readRollout, reconcileResponses } from './usage.mjs';

const [after, through] = process.argv.slice(2);
const id = process.env.CODEX_THREAD_ID;
const records = readRollout(findOwnRollout(os.homedir(), id), after, through);
const capture = reconcileResponses(records, [{ key: id, label: 'Primary rollout' }]);
process.stdout.write(JSON.stringify(capture, null, 2) + '\n');
