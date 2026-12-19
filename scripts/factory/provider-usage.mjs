// Canonical token usage across providers. Raw provider values are preserved by callers; these
// functions derive the canonical fields used by the ledger, API and public projections.
//
// Canonical meaning (all providers):
//   input_tokens             every input token the model processed, cached or not
//   cached_input_tokens      input served from the prompt cache (cache reads)
//   cache_write_input_tokens input written to the prompt cache (a separate, separately priced dimension)
//   uncached_input_tokens    input neither read from nor written to the cache
//   output_tokens            every output token; reasoning is a subset, never added again
//   reasoning_output_tokens  reasoning within output, or null when the provider does not report it
//   total_tokens             input_tokens + output_tokens
const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;

function canonical({ input, cached, written, output, reasoning }) {
  if ([input, cached, output].some(value => value === null)) return null;
  const uncached = input - cached - (written ?? 0);
  if (uncached < 0 || (reasoning !== null && reasoning > output)) return null;
  return { input_tokens: input, cached_input_tokens: cached, cache_write_input_tokens: written,
    uncached_input_tokens: uncached, output_tokens: output, reasoning_output_tokens: reasoning,
    total_tokens: input + output };
}

// OpenAI and Codex: cached input is a subset of input; reasoning is a subset of output.
export function openaiUsage(raw) {
  const result = canonical({ input: count(raw?.input_tokens), cached: count(raw?.cached_input_tokens) ?? 0,
    written: count(raw?.cache_write_input_tokens) ?? 0, output: count(raw?.output_tokens),
    reasoning: count(raw?.reasoning_output_tokens) });
  if (result && count(raw?.total_tokens) !== null && raw.total_tokens !== result.total_tokens) return null;
  return result;
}

// Anthropic: input_tokens excludes cache reads and cache writes, so all three are added.
// Thinking tokens are billed within output. They count as reasoning only where the response reports them.
export function anthropicUsage(raw) {
  const base = count(raw?.input_tokens);
  const reads = count(raw?.cache_read_input_tokens) ?? 0;
  const writes = count(raw?.cache_creation_input_tokens) ?? 0;
  if (base === null) return null;
  return canonical({ input: base + reads + writes, cached: reads, written: writes, output: count(raw?.output_tokens),
    reasoning: count(raw?.output_tokens_details?.thinking_tokens) });
}

export function cacheRatio(usage) {
  return usage && usage.input_tokens > 0 ? usage.cached_input_tokens / usage.input_tokens : null;
}

// Sum canonical usage; reasoning stays null unless every part reports it.
export function sumUsage(parts) {
  const usable = parts.filter(Boolean);
  if (!usable.length || usable.length !== parts.length) return null;
  const add = (key) => usable.reduce((total, part) => total + (part[key] ?? 0), 0);
  return { input_tokens: add('input_tokens'), cached_input_tokens: add('cached_input_tokens'),
    cache_write_input_tokens: add('cache_write_input_tokens'), uncached_input_tokens: add('uncached_input_tokens'),
    output_tokens: add('output_tokens'),
    reasoning_output_tokens: usable.every(part => part.reasoning_output_tokens !== null) ? add('reasoning_output_tokens') : null,
    total_tokens: add('total_tokens') };
}
