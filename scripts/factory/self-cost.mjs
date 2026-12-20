// Telemetry self-cost: the model tokens the Factory's own telemetry costs, per token class. Deterministic and
// offline; every figure is an estimate, labelled as one, until the Step 3 attribution engine calibrates it.
//   - Telemetry tool calls (telemetry-rules.json): the emitting request's output share by visible block size,
//     the result's cache write on the next request and its cache reads on every later request until compaction.
//   - Always-loaded telemetry instruction lines: their share of every request's prefix.
// Usage:
//   self-cost.mjs instructions                 telemetry instruction bytes and tokens per client
//   self-cost.mjs gate [--prompts N] [--since ISO] [--exclude id,id]   Step 1 gate over the summaries and the ledger
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseTranscript } from './claude-capture.mjs';
import { getPrompt, openLedger } from './evolution-ledger.mjs';
import { summaryFiles } from './prompt-summary.mjs';

const classes = ['uncached', 'cache_write', 'cache_read', 'output'];
const zero = () => Object.fromEntries(classes.map((name) => [name, 0]));
const defaultRoot = fileURLToPath(new URL('../../', import.meta.url));

export function loadTelemetryRules(root = defaultRoot) {
  const rules = JSON.parse(fs.readFileSync(path.join(root, 'scripts/factory/telemetry-rules.json'), 'utf8'));
  return { ...rules, tools: rules.tools.map((rule) => ({ ...rule, regex: new RegExp(rule.pattern) })),
    instructions: rules.instructions.map((rule) => ({ ...rule, regex: new RegExp(rule.pattern) })),
    workPaths: rules.workPaths.map((pattern) => new RegExp(pattern)) };
}

export const isTelemetryTool = (rules, name, input) => {
  const text = JSON.stringify(input ?? {});
  return rules.tools.some((rule) => rule.tools.includes(name) && rule.regex.test(text));
};

// Bytes of the always-loaded instruction lines tagged as telemetry, for one client.
export function instructionShare(rules, client, root = defaultRoot) {
  const files = [];
  for (const rule of rules.instructions.filter((entry) => entry.clients.includes(client))) {
    const file = path.join(root, rule.file);
    const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter((line) => rule.regex.test(line)) : [];
    files.push({ file: rule.file, lines: lines.length, bytes: lines.reduce((sum, line) => sum + Buffer.byteLength(line) + 1, 0) });
  }
  const bytes = files.reduce((sum, entry) => sum + entry.bytes, 0);
  return { client, files, bytes, tokens: Math.round(bytes / rules.bytesPerToken.prose) };
}

// Editing telemetry code makes a prompt telemetry work: excluded from the overhead gate.
export const isTelemetryWork = (rules, name, input) => ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(name)
  && rules.workPaths.some((regex) => regex.test(String(input?.file_path ?? input?.notebook_path ?? '')));

const byteLength = (value) => Buffer.byteLength(typeof value === 'string' ? value : JSON.stringify(value ?? ''));

function resultBytes(content, rules) {
  if (typeof content === 'string') return byteLength(content);
  if (!Array.isArray(content)) return byteLength(content);
  return content.reduce((sum, part) => sum + (part?.type === 'image'
    ? rules.bytesPerToken.image * rules.bytesPerToken.toolResult : byteLength(part?.text ?? part)), 0);
}

function weigh(weights, counters, writes1h = 0) {
  if (!weights) return null;
  const writes5m = Math.max(0, counters.cache_write - writes1h);
  return Math.round(counters.uncached * weights.uncached + counters.cache_read * weights.cache_read
    + writes5m * weights.cache_write_5m + writes1h * weights.cache_write_1h + counters.output * weights.output);
}

// Self-cost of one native Claude prompt from its session transcript (main stream only). The instruction
// share and the telemetry tool calls are kept apart, so the gate can hold each to its own limit.
// telemetryWork marks a prompt that edits telemetry code: its tool calls are development, not overhead.
export function claudeSelfCost({ text, nativePrompt, rules, instructionTokens }) {
  const { prompts } = parseTranscript(text);
  const owner = new Map();
  for (const prompt of prompts.values()) for (const response of prompt.responses.values()) owner.set(response.id, { prompt: prompt.id, response });
  // Session order of responses, their visible blocks, and where each tool result becomes visible.
  const order = [];
  const blocks = new Map();
  const results = [];
  const telemetryTools = new Set();
  let telemetryCalls = 0;
  let telemetryWork = false;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let row;
    try { row = JSON.parse(line); } catch { continue; }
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
  let telemetryWrites1h = 0;
  let live = [];
  let previous = null;
  let requests = 0;
  let resultsSeen = 0;
  order.forEach((id, index) => {
    const { prompt: promptId, response } = owner.get(id);
    const usage = response.usage;
    if (!usage) return;
    const context = usage.input_tokens;
    const fresh = index === 0 || (previous !== null && context < 0.7 * previous);
    if (fresh) live = [];
    previous = context;
    const added = results.filter((result) => result.visibleAt === index);
    if (promptId === nativePrompt) {
      requests++;
      const writes1h = response.raw?.cache_creation?.ephemeral_1h_input_tokens ?? 0;
      prompt.uncached += usage.uncached_input_tokens; prompt.cache_read += usage.cached_input_tokens;
      prompt.cache_write += usage.cache_write_input_tokens; prompt.output += usage.output_tokens; prompt.writes1h += writes1h;
      // The prefix (instructions) is written once per fresh context and read on every other request.
      const instruction = zero();
      if (fresh) instruction.cache_write = Math.min(instructionTokens, usage.cache_write_input_tokens);
      else instruction.cache_read = Math.min(instructionTokens, usage.cached_input_tokens);
      const tool = zero();
      tool.cache_read = Math.min(live.reduce((sum, segment) => sum + segment.tokens, 0), usage.cached_input_tokens - instruction.cache_read);
      const newTokens = added.reduce((sum, result) => sum + result.tokens, 0);
      tool.cache_write = Math.min(newTokens, Math.max(0, usage.cache_write_input_tokens - instruction.cache_write));
      tool.uncached = newTokens - tool.cache_write;
      const entry = blocks.get(id);
      if (entry.visible > 0) tool.output = Math.round(usage.output_tokens * entry.telemetry / entry.visible);
      resultsSeen += added.length;
      for (const name of classes) { instructions[name] += instruction[name]; tools[name] += tool[name]; }
      if (usage.cache_write_input_tokens > 0) {
        telemetryWrites1h += Math.round((instruction.cache_write + tool.cache_write) * writes1h / usage.cache_write_input_tokens);
      }
    }
    live.push(...added);
  });
  const weights = rules.weights.anthropic;
  const telemetry = Object.fromEntries(classes.map((name) => [name, instructions[name] + tools[name]]));
  return {
    method: 'estimate', coverage: 'main_stream', requests, telemetryCalls, telemetryResults: resultsSeen, telemetryWork,
    instructionTokens, parts: { instructions, tools },
    telemetry: { ...telemetry, weighted: weigh(weights, telemetry, telemetryWrites1h) },
    prompt: { weighted: weigh(weights, prompt, prompt.writes1h), cacheWrite1h: prompt.writes1h },
  };
}

// Codex function_call arguments are encrypted, so only the instruction share is attributable.
export function instructionSelfCost({ requests, instructionTokens }) {
  const telemetry = { ...zero(), cache_read: Number.isSafeInteger(requests) ? requests * instructionTokens : 0 };
  return { method: 'estimate', coverage: 'instructions_only', reason: 'codex_arguments_encrypted', requests, instructionTokens,
    telemetryCalls: null, telemetryWork: null, parts: { instructions: telemetry, tools: null },
    telemetry: { ...telemetry, weighted: null }, prompt: { weighted: null } };
}

// Step 1 gate over the latest revision of the last N eligible prompts:
//   - each summary equals its ledger row exactly;
//   - the prompt makes no telemetry tool calls (Codex: unverifiable, its arguments are encrypted);
//   - the instruction share stays within cacheReadPerRequest tokens per request, and its one-off
//     cache write within cache_write.
// Prompts that edit telemetry code (telemetryWork) and --exclude id prefixes are skipped. Cache reads
// of telemetry results carried over from earlier prompts are reported, not gated.
export function gate(store, rules, { prompts = rules.gate.prompts, since = null, exclude = [] } = {}) {
  const file = path.join(store, summaryFiles.log);
  const latest = new Map();
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try { const row = JSON.parse(line); if (!since || row.started >= since) { latest.delete(row.id); latest.set(row.id, row); } } catch { /* skip */ }
    }
  }
  const skipped = { telemetryWork: 0, excluded: 0 };
  const eligible = [];
  for (const row of latest.values()) {
    if (exclude.some((prefix) => prefix && row.id.startsWith(prefix))) skipped.excluded++;
    else if (row.selfCost?.telemetryWork) skipped.telemetryWork++;
    else eligible.push(row);
  }
  const rows = eligible.slice(-prompts);
  const db = openLedger(path.join(store, 'evolution'), true);
  const mismatches = [];
  try {
    for (const row of rows) {
      const ledger = getPrompt(db, row.id)?.usage ?? {};
      if (Object.entries(row.usage).some(([name, value]) => (ledger[name] ?? null) !== value)) mismatches.push(row.id.slice(0, 12));
    }
  } finally { db.close(); }
  const limits = rules.gate;
  const over = [];
  const unverified = [];
  const totals = { ...zero(), weighted: 0, requests: 0, telemetryCalls: 0, carriedReads: 0 };
  for (const row of rows) {
    const short = row.id.slice(0, 12);
    const cost = row.selfCost;
    if (!cost?.telemetry) { over.push(short + ':unavailable'); continue; }
    const requests = cost.requests ?? row.requests ?? 0;
    const instructions = cost.parts?.instructions ?? cost.telemetry;
    if (cost.telemetryCalls === null || cost.telemetryCalls === undefined) unverified.push(short);
    else if (cost.telemetryCalls > limits.telemetryCalls) over.push(short + ':telemetryCalls');
    if (cost.instructionTokens > limits.cacheReadPerRequest) over.push(short + ':instructionShare');
    if (instructions.cache_read > limits.cacheReadPerRequest * requests) over.push(short + ':cache_read');
    if (instructions.cache_write > limits.cache_write) over.push(short + ':cache_write');
    for (const name of ['output', 'uncached']) if (cost.telemetry[name] > limits[name]) over.push(short + ':' + name);
    for (const name of classes) totals[name] += cost.telemetry[name];
    totals.weighted += cost.telemetry.weighted ?? 0;
    totals.requests += requests;
    totals.telemetryCalls += cost.telemetryCalls ?? 0;
    totals.carriedReads += cost.parts?.tools?.cache_read ?? 0;
  }
  const pass = rows.length >= prompts && !mismatches.length && !over.length;
  const per = (value, by) => by ? Math.round(value / by) : 0;
  return { pass, prompts: rows.length, required: prompts, skipped, mismatches, over, unverified, totals,
    average: Object.fromEntries(Object.entries(totals).map(([name, value]) => [name, per(value, rows.length)])),
    perRequest: { cache_read: per(totals.cache_read, totals.requests) } };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [command, ...args] = process.argv.slice(2);
  const flag = (name) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
  const rules = loadTelemetryRules();
  const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
  if (command === 'instructions') {
    for (const client of ['claude-code', 'codex']) {
      const share = instructionShare(rules, client);
      console.log(`${client}: ${share.bytes} B ≈ ${share.tokens} tokens per request (estimate) · `
        + share.files.map((entry) => `${entry.file} ${entry.lines} lines ${entry.bytes} B`).join(' · '));
    }
  } else if (command === 'gate') {
    const result = gate(store, rules, { prompts: flag('--prompts') ? Number(flag('--prompts')) : undefined,
      since: flag('--since') ?? null, exclude: (flag('--exclude') ?? '').split(',').filter(Boolean) });
    const limits = rules.gate;
    console.log(`Step 1 gate: ${result.pass ? 'PASS' : 'FAIL'} · ${result.prompts}/${result.required} prompts · skipped `
      + `${result.skipped.telemetryWork} telemetry-work, ${result.skipped.excluded} excluded`);
    console.log(`Ledger match: ${result.mismatches.length ? 'MISMATCH ' + result.mismatches.join(', ') : 'exact'}`);
    console.log('Average telemetry self-cost per prompt (estimate): ' + classes.map((name) => `${name} ${result.average[name]}`).join(' · ')
      + ` · input-equivalent ${result.average.weighted} · cache read per request ${result.perRequest.cache_read}`
      + ` · carried result reads ${result.average.carriedReads}`);
    console.log(`Limits: telemetry calls ${limits.telemetryCalls} · instruction share ≤${limits.cacheReadPerRequest}/request`
      + ` · instruction cache write ≤${limits.cache_write} · output ${limits.output} · uncached ${limits.uncached}`);
    if (result.unverified.length) console.log('Tool calls unverifiable (Codex): ' + result.unverified.join(', '));
    if (result.over.length) console.log('Over limit: ' + result.over.slice(0, 10).join(', '));
    process.exitCode = result.pass ? 0 : 1;
  } else {
    console.error('Usage: self-cost.mjs instructions | gate [--prompts N] [--since ISO] [--exclude id,id]');
    process.exitCode = 2;
  }
}
