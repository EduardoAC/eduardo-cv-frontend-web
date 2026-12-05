import fs from 'node:fs';
import path from 'node:path';

const fields = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens',
  'reasoning_output_tokens', 'total_tokens'];
const validCount = (value) => Number.isSafeInteger(value) && value >= 0;
const add = (records) => Object.fromEntries(fields.map((key) => [key,
  records.length && records.every((record) => validCount(record[key]))
    ? records.reduce((sum, record) => sum + record[key], 0) : null,
]));
const same = (first, second) => fields.every((key) => first?.[key] === second?.[key]);

export function reconcileResponses(records, registrations, { boundariesVerified = false } = {}) {
  const streams = new Map(registrations.map(({ key, label, parent = null }) =>
    [key, { label, parent, responses: new Map(), turns: new Map(), gaps: new Set() }]));
  if (streams.size !== registrations.length) throw new Error('Duplicate stream registration');
  const events = new Map();
  let duplicates = 0;
  for (const record of records) {
    const stream = streams.get(record.thread_id);
    if (!stream) throw new Error('Provider event references an unregistered stream');
    if (!record.response_id || !record.turn_id || !record.session_id) {
      stream.gaps.add('Missing response_id, turn_id or session_id. Segment cannot be deduplicated.');
      continue;
    }
    const usage = record.usage ?? {};
    if (events.has(record.response_id)) {
      const previous = events.get(record.response_id);
      if (!same(previous.usage, usage) || previous.turn_id !== record.turn_id
        || previous.thread_id !== record.thread_id || previous.session_id !== record.session_id) {
        throw new Error('Conflicting or overlapping provider response identity');
      }
      duplicates++;
      continue;
    }
    events.set(record.response_id, record);
    stream.responses.set(record.response_id, usage);
    const turn = stream.turns.get(record.turn_id) ?? { usage: [], last: null, cutoff: null };
    turn.usage.push(usage);
    if (!turn.cutoff || (record.timestamp && record.timestamp >= turn.cutoff)) {
      turn.last = record.turn_token_usage;
      turn.cutoff = record.timestamp ?? null;
    }
    stream.turns.set(record.turn_id, turn);
    if (fields.some((key) => !validCount(usage[key]))) stream.gaps.add('One or more provider usage fields are unavailable.');
    if ((validCount(usage.input_tokens) && usage.cached_input_tokens > usage.input_tokens)
      || (validCount(usage.output_tokens) && usage.reasoning_output_tokens > usage.output_tokens)) {
      throw new Error('Provider usage subsets exceed their totals');
    }
  }
  const summaries = [...streams].map(([key, stream]) => {
    const records = [...stream.responses.values()];
    if (!records.length) stream.gaps.add('No per-response observations for this registered stream.');
    if (stream.parent && !streams.has(stream.parent)) stream.gaps.add('Parent stream is absent from this capture.');
    for (const turn of stream.turns.values()) {
      if (!same(add(turn.usage), turn.last)) stream.gaps.add('Response sum differs from native turn counter at cutoff.');
    }
    const usage = add(records);
    const input = records.map((record) => record.input_tokens).filter(validCount);
    return {
      label: stream.label, parent: stream.parent ? streams.get(stream.parent)?.label ?? 'Unavailable' : null,
      response_count: records.length, turn_count: stream.turns.size, usage,
      uncached_input_tokens: usage.input_tokens === null || usage.cached_input_tokens === null
        ? null : usage.input_tokens - usage.cached_input_tokens,
      input_per_response: input.length ? { first: input[0], last: input.at(-1), maximum: Math.max(...input) } : null,
      cutoff: [...stream.turns.values()].map((turn) => turn.cutoff).filter(Boolean).sort().at(-1) ?? null,
      gaps: [...stream.gaps],
    };
  });
  const complete = summaries.length > 0 && summaries.every((stream) => stream.gaps.length === 0);
  return { schema_version: '1.0.0', duplicates, streams: summaries,
    aggregate: complete && boundariesVerified ? add([...events.values()].map((record) => record.usage)) : null,
    aggregate_reason: !complete ? 'Incomplete provider coverage' : !boundariesVerified
      ? 'Parent and child inclusion boundaries have not been independently verified' : 'Verified disjoint provider responses' };
}

export function readRollout(file, after, through) {
  const rows = fs.readFileSync(file, 'utf8').trimEnd().split('\n').filter(Boolean).map((line) => JSON.parse(line));
  return rows.filter((row) => row.type === 'token_usage_record'
    && (!after || row.timestamp > after) && (!through || row.timestamp <= through))
    .map((row) => ({ ...row.payload, timestamp: row.timestamp }));
}

export function findOwnRollout(home, id) {
  if (!id || !/^[a-f0-9-]{36}$/i.test(id)) throw new Error('Use an explicit rollout file or set CODEX_THREAD_ID.');
  const base = path.join(home, '.codex', 'sessions');
  const files = fs.readdirSync(base, { recursive: true }).filter((name) => name.endsWith(`-${id}.jsonl`));
  if (files.length !== 1) throw new Error('Expected exactly one matching native rollout.');
  return path.join(base, files[0]);
}
