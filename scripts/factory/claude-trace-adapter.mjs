// Shim: the Claude Code trace adapter lives in the ai-execution-telemetry package (aiet trace claude).
import { aietTrace } from './aiet.mjs';

export const traceFromClaudePrompt = (input) => aietTrace('claude', input);
// One CLI call per session: per-prompt results ({ ok, value } or { ok: false, message }), read with batchItem.
export const tracesFromClaudePrompts = (inputs) => (inputs.length ? aietTrace('claude', { batch: inputs }) : []);
