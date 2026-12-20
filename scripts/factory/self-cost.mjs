// Telemetry self-cost: the model tokens the Factory's own telemetry costs, per token class. Deterministic and
// offline; every figure is an estimate, labelled as one, until the Step 3 attribution engine calibrates it.
//   - Telemetry tool calls (telemetry-rules.json): the emitting request's output share by visible block size,
//     the result's cache write on the next request and its cache reads on every later request until compaction.
//   - Always-loaded telemetry instruction lines: their share of every request's prefix.
// Usage:
//   self-cost.mjs instructions                 telemetry instruction bytes and tokens per client
//   self-cost.mjs gate [--prompts N] [--since ISO]   Step 1 gate over prompt-summaries.jsonl and the ledger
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
    instructions: rules.instructions.map((rule) => ({ ...rule, regex: new RegExp(rule.pattern) })) };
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

// Self-cost of one native Claude prompt from its session transcript (main stream only).
export function claudeSelfCost({ text, nativePrompt, rules, instructionTokens }) {
  const { prompts } = parseTranscript(text);
  const owner = new Map();
  for (const prompt of prompts.values()) for (const response of prompt.responses.values()) owner.set(response.id, { prompt: prompt.id, response });
  // Session order of responses, their visible blocks, and where each tool result becomes visible.
  const order = [];
  const blocks = new Map();
  const results = [];
  const telemetryTools = new Set();
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let row;
    try { row = JSON.parse(line); } catch { continue; }
    const content = Array.isArray(row.message?.content) ? row.message.content : [];
    if (row.type === 'assistant' && owner.has(row.message?.id)) {
      const id = row.message.id;
      if (!blocks.has(id)) { blocks.set(id, { telemetry: 0, visible: 0 }); order.push(id); }
      const entry = blocks.get(id);
      for (const block of content) {
        if (block?.type === 'tool_use') {
          const size = byteLength(block.input);
          entry.visible += size;
          if (isTelemetryTool(rules, block.name, block.input)) { entry.telemetry += size; telemetryTools.add(block.id); }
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
  const telemetry = zero();
  const prompt = { ...zero(), writes1h: 0 };
  let telemetryWrites1h = 0;
  let live = [];
  let previous = null;
  let requests = 0;
  let tools = 0;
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
      const charge = zero();
      // The prefix (instructions) is written once per fresh context and read on every other request.
      if (fresh) charge.cache_write += instructionTokens; else charge.cache_read += instructionTokens;
      for (const segment of live) charge.cache_read += segment.tokens;
      const newTokens = added.reduce((sum, result) => sum + result.tokens, 0);
      const written = Math.min(newTokens, Math.max(0, usage.cache_write_input_tokens - charge.cache_write));
      charge.cache_write += written;
      charge.uncached += newTokens - written;
      charge.cache_read = Math.min(charge.cache_read, usage.cached_input_tokens);
      const entry = blocks.get(id);
      if (entry.visible > 0) charge.output += Math.round(usage.output_tokens * entry.telemetry / entry.visible);
      tools += added.length;
      for (const name of classes) telemetry[name] += charge[name];
      if (usage.cache_write_input_tokens > 0) telemetryWrites1h += Math.round(charge.cache_write * writes1h / usage.cache_write_input_tokens);
    }
    live.push(...added);
  });
  const weights = rules.weights.anthropic;
  return {
    method: 'estimate', coverage: 'main_stream', requests, telemetryResults: tools, instructionTokens,
    telemetry: { ...telemetry, weighted: weigh(weights, telemetry, telemetryWrites1h) },
    prompt: { weighted: weigh(weights, prompt, prompt.writes1h), cacheWrite1h: prompt.writes1h },
  };
}

// Codex function_call arguments are encrypted, so only the instruction share is attributable.
export function instructionSelfCost({ requests, instructionTokens }) {
  const telemetry = { ...zero(), cache_read: Number.isSafeInteger(requests) ? requests * instructionTokens : 0 };
  return { method: 'estimate', coverage: 'instructions_only', reason: 'codex_arguments_encrypted', requests, instructionTokens,
    telemetry: { ...telemetry, weighted: null }, prompt: { weighted: null } };
}

// Step 1 gate: the latest revision of the last N prompts must equal their ledger rows exactly, and the
// telemetry self-cost per prompt must stay within the targets of every token class.
export function gate(store, rules, { prompts = rules.gate.prompts, since = null } = {}) {
  const file = path.join(store, summaryFiles.log);
  const latest = new Map();
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try { const row = JSON.parse(line); if (!since || row.started >= since) { latest.delete(row.id); latest.set(row.id, row); } } catch { /* skip */ }
    }
  }
  const rows = [...latest.values()].slice(-prompts);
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
  const totals = { ...zero(), weighted: 0, unavailable: 0 };
  for (const row of rows) {
    const cost = row.selfCost?.telemetry;
    if (!cost) { totals.unavailable++; over.push(row.id.slice(0, 12) + ':unavailable'); continue; }
    for (const name of classes) {
      totals[name] += cost[name];
      if (cost[name] > limits[name]) over.push(row.id.slice(0, 12) + ':' + name);
    }
    totals.weighted += cost.weighted ?? 0;
  }
  const pass = rows.length >= prompts && !mismatches.length && !over.length;
  return { pass, prompts: rows.length, required: prompts, mismatches, over, totals,
    average: Object.fromEntries(Object.entries(totals).map(([name, value]) => [name, rows.length ? Math.round(value / rows.length) : 0])) };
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
    const result = gate(store, rules, { prompts: flag('--prompts') ? Number(flag('--prompts')) : undefined, since: flag('--since') ?? null });
    console.log(`Step 1 gate: ${result.pass ? 'PASS' : 'FAIL'} · ${result.prompts}/${result.required} prompts`);
    console.log(`Ledger match: ${result.mismatches.length ? 'MISMATCH ' + result.mismatches.join(', ') : 'exact'}`);
    console.log('Average telemetry self-cost per prompt (estimate): ' + classes.map((name) => `${name} ${result.average[name]}`).join(' · ')
      + ` · input-equivalent ${result.average.weighted}`);
    console.log('Limits per prompt: ' + classes.map((name) => `${name} ≤${rules.gate[name]}`).join(' · '));
    if (result.over.length) console.log('Over limit: ' + result.over.slice(0, 10).join(', '));
    process.exitCode = result.pass ? 0 : 1;
  } else {
    console.error('Usage: self-cost.mjs instructions | gate [--prompts N] [--since ISO]');
    process.exitCode = 2;
  }
}
