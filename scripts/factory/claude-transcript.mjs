// Shim: Claude Code transcript parsing lives in the ai-execution-telemetry package (aiet trace claude-transcript,
// claude-subagents). Each parse also returns the category of every tool it saw, cached here for toolCategory.
import { aietTrace } from './aiet.mjs';

const known = new Map();
const remember = ({ categories }) => { for (const [name, category] of Object.entries(categories)) known.set(name, category); };
export function parseTranscript(text) {
  const result = aietTrace('claude-transcript', { text });
  remember(result);
  return result.parsed;
}
export function readSubagents(transcriptPath) {
  const result = aietTrace('claude-subagents', { transcript: transcriptPath });
  remember(result);
  return result.subagents;
}
export function toolCategory(name) {
  if (typeof name !== 'string') return 'unknown';
  if (!known.has(name)) remember({ categories: aietTrace('tool-category', { names: [name] }) });
  return known.get(name);
}
