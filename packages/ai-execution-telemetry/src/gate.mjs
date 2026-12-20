// Self-cost gate over the latest record of the last N eligible prompts in telemetry.sqlite:
//   - the prompt makes no telemetry tool calls (unverifiable where tool arguments are encrypted);
//   - the instruction share stays within cacheReadPerRequest tokens per request, and its one-off
//     cache write within cache_write;
//   - telemetry output and uncached input stay within their limits.
// Prompts that edit telemetry code (telemetryWork) and --exclude id prefixes are skipped. Cache reads of
// telemetry results carried over from earlier prompts are reported, not gated.
import { readSelfCost } from './self-cost.mjs';

const writes = (measures = {}) => (measures['tokens.cache_write'] ?? 0) + (measures['tokens.cache_write.5m'] ?? 0)
  + (measures['tokens.cache_write.1h'] ?? 0);
const classesOf = (measures = {}) => ({ uncached: measures['tokens.uncached'] ?? 0, cache_write: writes(measures),
  cache_read: measures['tokens.cache_read'] ?? 0, output: measures['tokens.output'] ?? 0 });

export function gate(db, rules, { prompts = rules.gate.prompts, since = null, exclude = [] } = {}) {
  const limits = rules.gate;
  const skipped = { telemetryWork: 0, excluded: 0 };
  const eligible = [];
  for (const row of db ? readSelfCost(db, { since }) : []) {
    if (exclude.some((prefix) => prefix && row.id.startsWith(prefix))) skipped.excluded++;
    else if (row.telemetryWork) skipped.telemetryWork++;
    else eligible.push(row);
  }
  const rows = eligible.slice(-prompts);
  const over = [];
  const unverified = [];
  const totals = { uncached: 0, cache_write: 0, cache_read: 0, output: 0, weighted: 0, requests: 0, telemetryCalls: 0, carriedReads: 0 };
  for (const row of rows) {
    const short = row.id.slice(0, 12);
    if (row.coverage === 'none' || !row.measures.total) { over.push(`${short}:unavailable`); continue; }
    const requests = row.requests ?? 0;
    const instructions = classesOf(row.measures.instructions ?? row.measures.total);
    const total = classesOf(row.measures.total);
    if (row.telemetryCalls === null) unverified.push(short);
    else if (row.telemetryCalls > limits.telemetryCalls) over.push(`${short}:telemetryCalls`);
    if (row.instructionTokens > limits.cacheReadPerRequest) over.push(`${short}:instructionShare`);
    if (instructions.cache_read > limits.cacheReadPerRequest * requests) over.push(`${short}:cache_read`);
    if (instructions.cache_write > limits.cache_write) over.push(`${short}:cache_write`);
    for (const name of ['output', 'uncached']) if (total[name] > limits[name]) over.push(`${short}:${name}`);
    for (const name of ['uncached', 'cache_write', 'cache_read', 'output']) totals[name] += total[name];
    totals.weighted += row.measures.total['tokens.input_equivalent'] ?? 0;
    totals.requests += requests;
    totals.telemetryCalls += row.telemetryCalls ?? 0;
    totals.carriedReads += row.measures.tools?.['tokens.cache_read'] ?? 0;
  }
  const per = (value, by) => by ? Math.round(value / by) : 0;
  return { pass: rows.length >= prompts && !over.length, prompts: rows.length, required: prompts, skipped, over, unverified, totals,
    average: Object.fromEntries(Object.entries(totals).map(([name, value]) => [name, per(value, rows.length)])),
    perRequest: { cache_read: per(totals.cache_read, totals.requests) }, ids: rows.map((row) => row.id) };
}

export function formatGate(result, limits) {
  const lines = [
    `Self-cost gate: ${result.pass ? 'PASS' : 'FAIL'} · ${result.prompts}/${result.required} prompts · skipped `
      + `${result.skipped.telemetryWork} telemetry-work, ${result.skipped.excluded} excluded`,
    'Average telemetry self-cost per prompt (estimate): '
      + ['uncached', 'cache_write', 'cache_read', 'output'].map((name) => `${name} ${result.average[name]}`).join(' · ')
      + ` · input-equivalent ${result.average.weighted} · cache read per request ${result.perRequest.cache_read}`
      + ` · carried result reads ${result.average.carriedReads}`,
    `Limits: telemetry calls ${limits.telemetryCalls} · instruction share ≤${limits.cacheReadPerRequest}/request`
      + ` · instruction cache write ≤${limits.cache_write} · output ${limits.output} · uncached ${limits.uncached}`,
  ];
  if (result.unverified.length) lines.push(`Tool calls unverifiable: ${result.unverified.join(', ')}`);
  if (result.over.length) lines.push(`Over limit: ${result.over.slice(0, 10).join(', ')}`);
  return lines.join('\n');
}
