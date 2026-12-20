// Telemetry rules shared by the adapters and the gate: which tool calls are telemetry, which edits are telemetry
// work, and the always-loaded telemetry instruction lines. Self-cost itself is the engine's view (gate.mjs).
// The retired estimator (self-cost/1, estimator v1) wrote no new rows after the engine took over; its stored
// rows stay readable, labelled with their estimator.
import fs from 'node:fs';
import path from 'node:path';

export const retiredEstimator = 'self-cost/1';

export const isTelemetryTool = (rules, name, input) => {
  const text = JSON.stringify(input ?? {});
  return rules.tools.some((rule) => rule.tools.includes(name) && rule.regex.test(text));
};

// Editing telemetry code makes a prompt telemetry work: excluded from the overhead gate.
export const isTelemetryWork = (rules, name, input) => ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(name)
  && rules.workPaths.some((regex) => regex.test(String(input?.file_path ?? input?.notebook_path ?? '')));

// Bytes of the always-loaded instruction lines tagged as telemetry, for one client.
export function instructionShare(rules, client, root) {
  const files = [];
  for (const rule of rules.instructions.filter((entry) => entry.clients.includes(client))) {
    const file = path.join(root, rule.file);
    const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter((line) => rule.regex.test(line)) : [];
    files.push({ file: rule.file, lines: lines.length, bytes: lines.reduce((sum, line) => sum + Buffer.byteLength(line) + 1, 0) });
  }
  const bytes = files.reduce((sum, entry) => sum + entry.bytes, 0);
  return { client, files, bytes, tokens: Math.round(bytes / rules.bytesPerToken.prose) };
}

// Recorded self-cost in record order, with measures grouped by part.
export function readSelfCost(db, { since = null, idPrefix = null } = {}) {
  const rows = db.prepare(`SELECT * FROM self_cost WHERE (? IS NULL OR started_at >= ?) AND (? IS NULL OR prompt_id LIKE ? || '%')
    ORDER BY seq`).all(since, since, idPrefix, idPrefix);
  const facts = db.prepare('SELECT part, measure, value FROM self_cost_facts WHERE prompt_id = ?');
  return rows.map((row) => {
    const measures = {};
    for (const fact of facts.all(row.prompt_id)) (measures[fact.part] ??= {})[fact.measure] = fact.value;
    return { id: row.prompt_id, client: row.client, provider: row.provider, started: row.started_at, recorded: row.recorded_at,
      estimator: row.estimator, coverage: row.coverage, reason: row.reason, requests: row.requests, telemetryCalls: row.telemetry_calls,
      telemetryResults: row.telemetry_results, telemetryWork: row.telemetry_work === null ? null : row.telemetry_work === 1,
      instructionTokens: row.instruction_tokens, measures };
  });
}
