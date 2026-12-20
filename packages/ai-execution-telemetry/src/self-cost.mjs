// Telemetry self-cost: the model tokens a project's own telemetry costs, per token class, TTL and price weight.
// Deterministic and offline; every figure is an estimate (estimator self-cost/1), labelled as one.
//   - Telemetry tool calls (rules.tools): the emitting request's output share by visible block size, the
//     result's cache write on the next request and its cache reads on every later request until compaction.
//   - Always-loaded telemetry instruction lines (rules.instructions): their share of every request's prefix.
import fs from 'node:fs';
import path from 'node:path';
import { parseClaudeTranscript } from './adapters/claude-code.mjs';
import { transaction } from './store/store.mjs';

export const estimator = 'self-cost/1';
const classes = ['uncached', 'cache_write', 'cache_read', 'output'];
const zero = () => Object.fromEntries(classes.map((name) => [name, 0]));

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

const byteLength = (value) => Buffer.byteLength(typeof value === 'string' ? value : JSON.stringify(value ?? ''));

function resultBytes(content, rules) {
  if (typeof content === 'string') return byteLength(content);
  if (!Array.isArray(content)) return byteLength(content);
  return content.reduce((sum, part) => sum + (part?.type === 'image'
    ? rules.bytesPerToken.image * rules.bytesPerToken.toolResult : byteLength(part?.text ?? part)), 0);
}

export function weigh(weights, counters, writes1h = 0) {
  if (!weights) return null;
  const writes5m = Math.max(0, counters.cache_write - writes1h);
  return Math.round(counters.uncached * weights.uncached + counters.cache_read * weights.cache_read
    + writes5m * weights.cache_write_5m + writes1h * weights.cache_write_1h + counters.output * weights.output);
}

// Self-cost of one native Claude Code prompt from its session transcript (main stream only). The instruction
// share and the telemetry tool calls are kept apart, so the gate can hold each to its own limit.
export function claudeSelfCost({ text, nativePrompt, rules, instructionTokens }) {
  const { prompts, rows } = parseClaudeTranscript(text);
  const owner = new Map();
  for (const prompt of prompts.values()) for (const response of prompt.responses.values()) owner.set(response.id, { prompt: prompt.id, response });
  // Session order of responses, their visible blocks, and where each tool result becomes visible.
  const order = [];
  const blocks = new Map();
  const results = [];
  const telemetryTools = new Set();
  let telemetryCalls = 0;
  let telemetryWork = false;
  for (const row of rows) {
    const content = Array.isArray(row.message?.content) ? row.message.content : [];
    if (row.type === 'assistant' && owner.has(row.message?.id)) {
      const id = row.message.id;
      const own = owner.get(id).prompt === nativePrompt;
      if (!blocks.has(id)) { blocks.set(id, { telemetry: 0, visible: 0 }); order.push(id); }
      const entry = blocks.get(id);
      for (const block of content) {
        if (block?.type === 'tool_use') {
          const size = byteLength(block.input);
          entry.visible += size;
          if (isTelemetryTool(rules, block.name, block.input) && !telemetryTools.has(block.id)) {
            entry.telemetry += size; telemetryTools.add(block.id);
            if (own) telemetryCalls++;
          }
          if (own && isTelemetryWork(rules, block.name, block.input)) telemetryWork = true;
        } else if (block?.type === 'text') entry.visible += byteLength(block.text);
      }
    } else if (row.type === 'user') {
      for (const block of content) {
        if (block?.type === 'tool_result' && telemetryTools.has(block.tool_use_id)) {
          results.push({ visibleAt: order.length, tokens: Math.round(resultBytes(block.content, rules) / rules.bytesPerToken.toolResult) });
        }
      }
    }
  }
  const instructions = zero();
  const tools = zero();
  const prompt = { ...zero(), writes1h: 0 };
  const writes1h = { instructions: 0, tools: 0 };
  let ttlReported = true;
  let live = [];
  let previous = null;
  let requests = 0;
  let resultsSeen = 0;
  order.forEach((id, index) => {
    const { prompt: promptId, response } = owner.get(id);
    const usage = response.usage;
    if (!usage) return;
    const fresh = index === 0 || (previous !== null && usage.input < 0.7 * previous);
    if (fresh) live = [];
    previous = usage.input;
    const added = results.filter((result) => result.visibleAt === index);
    if (promptId === nativePrompt) {
      requests++;
      if (!usage.ttlReported && usage.cacheWrite > 0) ttlReported = false;
      prompt.uncached += usage.uncached; prompt.cache_read += usage.cacheRead;
      prompt.cache_write += usage.cacheWrite; prompt.output += usage.output; prompt.writes1h += usage.write1h;
      // The prefix (instructions) is written once per fresh context and read on every other request.
      const instruction = zero();
      if (fresh) instruction.cache_write = Math.min(instructionTokens, usage.cacheWrite);
      else instruction.cache_read = Math.min(instructionTokens, usage.cacheRead);
      const tool = zero();
      tool.cache_read = Math.min(live.reduce((sum, segment) => sum + segment.tokens, 0), usage.cacheRead - instruction.cache_read);
      const newTokens = added.reduce((sum, result) => sum + result.tokens, 0);
      tool.cache_write = Math.min(newTokens, Math.max(0, usage.cacheWrite - instruction.cache_write));
      tool.uncached = newTokens - tool.cache_write;
      const entry = blocks.get(id);
      if (entry.visible > 0) tool.output = Math.round(usage.output * entry.telemetry / entry.visible);
      resultsSeen += added.length;
      for (const name of classes) { instructions[name] += instruction[name]; tools[name] += tool[name]; }
      if (usage.cacheWrite > 0) {
        // The joint 1h share keeps the total identical to the single-share estimate; tools take the rest.
        const joint = Math.round((instruction.cache_write + tool.cache_write) * usage.write1h / usage.cacheWrite);
        const own = Math.round(instruction.cache_write * usage.write1h / usage.cacheWrite);
        writes1h.instructions += own; writes1h.tools += joint - own;
      }
    }
    live.push(...added);
  });
  const weights = rules.weights.anthropic;
  const telemetry = Object.fromEntries(classes.map((name) => [name, instructions[name] + tools[name]]));
  return {
    estimator, method: 'estimate', coverage: 'main_stream', started: prompts.get(nativePrompt)?.started ?? null,
    requests, telemetryCalls, telemetryResults: resultsSeen, telemetryWork, instructionTokens, ttlReported, writes1h,
    parts: { instructions, tools },
    telemetry: { ...telemetry, weighted: weigh(weights, telemetry, writes1h.instructions + writes1h.tools) },
    prompt: { weighted: weigh(weights, prompt, prompt.writes1h), cacheWrite1h: prompt.writes1h },
  };
}

// Clients whose tool arguments are encrypted (Codex): only the instruction share is attributable.
export function instructionSelfCost({ requests, instructionTokens }) {
  const telemetry = { ...zero(), cache_read: Number.isSafeInteger(requests) ? requests * instructionTokens : 0 };
  return { estimator, method: 'estimate', coverage: 'instructions_only', reason: 'codex_arguments_encrypted', requests, instructionTokens,
    telemetryCalls: null, telemetryWork: null, ttlReported: true, writes1h: { instructions: 0, tools: 0 },
    parts: { instructions: telemetry, tools: null }, telemetry: { ...telemetry, weighted: null }, prompt: { weighted: null } };
}

// A cost as facts/v0 measures per part. Values are null where the part is not attributable.
export function selfCostMeasures(cost, weights = null) {
  const ttl = cost.ttlReported !== false;
  const part = (counters, writes1h) => {
    if (!counters) return null;
    const measures = { 'tokens.uncached': counters.uncached, 'tokens.cache_read': counters.cache_read, 'tokens.output': counters.output };
    if (ttl) Object.assign(measures, { 'tokens.cache_write.5m': counters.cache_write - writes1h, 'tokens.cache_write.1h': writes1h });
    else measures['tokens.cache_write'] = counters.cache_write;
    measures['tokens.input_equivalent'] = weigh(weights, counters, writes1h);
    return measures;
  };
  const { instructions, tools } = cost.parts;
  const total = part(cost.telemetry, cost.writes1h.instructions + cost.writes1h.tools);
  total['tokens.input_equivalent'] = cost.telemetry.weighted ?? null;
  const toolsPart = part(tools, cost.writes1h.tools)
    ?? Object.fromEntries(Object.keys(total).map((name) => [name, null]));
  return { instructions: part(instructions, cost.writes1h.instructions), tools: toolsPart, total,
    prompt: { 'tokens.input_equivalent': cost.prompt?.weighted ?? null } };
}

const coverageOf = (cost) => !cost?.parts ? { coverage: 'none', reason: 'estimator_failed' }
  : cost.coverage === 'instructions_only' ? { coverage: 'partial', reason: 'instructions_only' }
    : { coverage: 'partial', reason: 'main_stream_only' };
const unitOf = (measure) => measure === 'tokens.input_equivalent' ? 'input_token_equivalent' : 'token';
const flag = (value) => value === null || value === undefined ? null : value ? 1 : 0;

// Upsert one prompt's self-cost. The latest record moves last (seq), like an appended revision.
export function recordSelfCost(db, { id, client, provider = null, started = null, cost, weights = null, now = () => new Date().toISOString() }) {
  const { coverage, reason } = coverageOf(cost);
  transaction(db, () => {
    db.prepare('DELETE FROM self_cost_facts WHERE prompt_id = ?').run(id);
    const seq = db.prepare('SELECT coalesce(max(seq), 0) + 1 AS next FROM self_cost').get().next;
    db.prepare(`INSERT INTO self_cost (prompt_id, seq, client, provider, started_at, recorded_at, estimator, method, coverage, reason,
        requests, telemetry_calls, telemetry_results, telemetry_work, instruction_tokens) VALUES (?, ?, ?, ?, ?, ?, ?, 'estimate', ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (prompt_id) DO UPDATE SET seq = excluded.seq, client = excluded.client, provider = excluded.provider,
        started_at = excluded.started_at, recorded_at = excluded.recorded_at, estimator = excluded.estimator, coverage = excluded.coverage,
        reason = excluded.reason, requests = excluded.requests, telemetry_calls = excluded.telemetry_calls,
        telemetry_results = excluded.telemetry_results, telemetry_work = excluded.telemetry_work, instruction_tokens = excluded.instruction_tokens`)
      .run(id, seq, client, provider, started ?? cost?.started ?? null, now(), cost?.estimator ?? estimator, coverage, reason,
        cost?.requests ?? null, cost?.telemetryCalls ?? null, cost?.telemetryResults ?? null, flag(cost?.telemetryWork),
        cost?.instructionTokens ?? null);
    if (!cost?.parts) return;
    const insert = db.prepare('INSERT INTO self_cost_facts (prompt_id, part, measure, unit, value) VALUES (?, ?, ?, ?, ?)');
    for (const [name, measures] of Object.entries(selfCostMeasures(cost, weights))) {
      for (const [measure, value] of Object.entries(measures ?? {})) insert.run(id, name, measure, unitOf(measure), value);
    }
  });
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
