// Claude Code transcripts (JSONL): rows, prompt ownership and per-response native usage.
// A response belongs to the prompt of the nearest user row with a promptId up its parentUuid chain.
// Streamed rows repeat a message id; the usage with the largest total wins.

export function parseRows(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); } catch { /* a partial last line is read next time */ }
  }
  return rows;
}

const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;

// Native Anthropic usage as token classes. input = uncached + cache_read + cache_write.
export function anthropicUsage(raw) {
  const uncached = count(raw?.input_tokens);
  const output = count(raw?.output_tokens);
  if (uncached === null || output === null) return null;
  const cacheRead = count(raw?.cache_read_input_tokens) ?? 0;
  const cacheWrite = count(raw?.cache_creation_input_tokens) ?? 0;
  const write1h = count(raw?.cache_creation?.ephemeral_1h_input_tokens);
  const write5m = count(raw?.cache_creation?.ephemeral_5m_input_tokens);
  return { input: uncached + cacheRead + cacheWrite, uncached, cacheRead, cacheWrite, output,
    write1h: write1h ?? 0, ttlReported: write1h !== null || write5m !== null, total: uncached + cacheRead + cacheWrite + output };
}

export function parseClaudeTranscript(text) {
  const rows = parseRows(text);
  const byUuid = new Map(rows.filter((row) => typeof row.uuid === 'string').map((row) => [row.uuid, row]));
  const owner = new Map();
  const promptOf = (row) => {
    const trail = [];
    let current = row;
    for (let hops = 0; current && hops < 10_000; hops++) {
      if (owner.has(current.uuid)) { const found = owner.get(current.uuid); trail.forEach((id) => owner.set(id, found)); return found; }
      if (current.type === 'user' && typeof current.promptId === 'string') {
        trail.forEach((id) => owner.set(id, current.promptId)); owner.set(current.uuid, current.promptId); return current.promptId;
      }
      trail.push(current.uuid);
      current = byUuid.get(current.parentUuid);
    }
    return null;
  };
  const prompts = new Map();
  const promptFor = (id) => {
    if (!prompts.has(id)) prompts.set(id, { id, started: null, responses: new Map() });
    return prompts.get(id);
  };
  let session = null;
  for (const row of rows) {
    session ??= typeof row.sessionId === 'string' ? row.sessionId : null;
    const at = typeof row.timestamp === 'string' && Number.isFinite(Date.parse(row.timestamp)) ? new Date(row.timestamp).toISOString() : null;
    if (row.type === 'user' && typeof row.promptId === 'string') {
      const prompt = promptFor(row.promptId);
      if (at && (!prompt.started || at < prompt.started)) prompt.started = at;
      continue;
    }
    if (row.type !== 'assistant' || typeof row.message?.id !== 'string') continue;
    if (row.isApiErrorMessage || row.message.model === '<synthetic>') continue;
    const id = promptOf(row);
    if (!id) continue;
    const usage = anthropicUsage(row.message.usage);
    const responses = promptFor(id).responses;
    const known = responses.get(row.message.id);
    if (!known) responses.set(row.message.id, { id: row.message.id, model: row.message.model ?? null, at, usage });
    else if (usage && (!known.usage || usage.total > known.usage.total)) known.usage = usage;
  }
  return { session, rows, prompts };
}
