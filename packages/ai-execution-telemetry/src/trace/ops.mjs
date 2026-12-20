// `aiet trace <op>`: Claude Code transcript parsing and trace building for hosts that keep their own ledger.
// Input is JSON (a file or stdin); Maps and Sets travel tagged ({"$map": entries}, {"$set": values}) both ways.
// claude takes {"batch": [...]} and answers per item, so a host makes one call per session, not one per prompt.
// Reads transcripts only where an op names one; writes nothing.
import fs from 'node:fs';
import { TRACE_VERSION, traceFromClaudePrompt } from './claude.mjs';
import { parseTranscript, readSubagents, toolCategory } from './claude-transcript.mjs';

export const toPlain = (value) => {
  if (value instanceof Map) return { $map: [...value].map(([k, v]) => [toPlain(k), toPlain(v)]) };
  if (value instanceof Set) return { $set: [...value].map(toPlain) };
  if (Array.isArray(value)) return value.map(toPlain);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toPlain(v)]));
  return value;
};
export const fromPlain = (_key, value) => {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0] === '$map' && Array.isArray(value.$map)) return new Map(value.$map);
    if (keys.length === 1 && keys[0] === '$set' && Array.isArray(value.$set)) return new Set(value.$set);
  }
  return value;
};

// Tool names of parsed prompts, with their category, so a host can classify without another call.
const categories = (parsedList) => {
  const out = {};
  for (const parsed of parsedList) for (const prompt of parsed.prompts.values()) {
    for (const tool of prompt.tools.values()) if (typeof tool.name === 'string') out[tool.name] = toolCategory(tool.name);
  }
  return out;
};
const each = (input, fn) => Array.isArray(input?.batch)
  ? input.batch.map((item) => { try { return { ok: true, value: fn(item) }; } catch (error) { return { ok: false, message: error.message }; } })
  : fn(input);

export const ops = {
  version: () => ({ trace: TRACE_VERSION }),
  claude: (input) => each(input, traceFromClaudePrompt),
  'claude-transcript': ({ text }) => { const parsed = parseTranscript(text); return { parsed, categories: categories([parsed]) }; },
  'claude-subagents': ({ transcript }) => { const subagents = readSubagents(transcript); return { subagents, categories: categories(subagents.map((s) => s.parsed)) }; },
  'tool-category': ({ names }) => Object.fromEntries(names.map((name) => [name, toolCategory(name)])),
};

export function traceOp(op, inputFile) {
  if (!ops[op]) throw Object.assign(Error(`trace needs one of: ${Object.keys(ops).join(', ')}`), { code: 'usage' });
  const text = inputFile === undefined ? '{}' : fs.readFileSync(inputFile === '-' ? 0 : inputFile, 'utf8');
  return toPlain(ops[op](JSON.parse(text, fromPlain)));
}
