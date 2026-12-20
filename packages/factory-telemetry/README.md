# Factory telemetry

Hooks capture token usage. The model never tallies it.

- **Stop hook:** writes the prompt's ledger totals and its telemetry self-cost to `~/.software-factory/telemetry/`.
  - `last-prompt.txt` holds the latest prompt (at most 5 lines).
  - `prompt-summaries.jsonl` is append-only, with one line per prompt.
- **Self-cost** is an estimate per token class. It covers telemetry tool calls plus tagged instruction lines (`scripts/factory/telemetry-rules.json`).
- **Commands:**
  - `npm run factory:self-cost -- instructions` shows the instruction share.
  - `npm run factory:self-cost -- gate` checks summaries against the ledger and the limits.
  - `npm run factory:capture:health` checks the hooks.
- **Status line (optional, user setting):** `cat ~/.software-factory/telemetry/last-prompt.txt`.
