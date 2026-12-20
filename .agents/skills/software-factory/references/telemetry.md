# Token telemetry in this repo

Hooks capture token usage. The model never tallies it.

- **Stop hook:** writes the prompt's ledger totals and its telemetry self-cost to `~/.software-factory/telemetry/`.
  - `last-prompt.txt` holds the latest prompt (at most 5 lines).
  - `prompt-summaries.jsonl` is append-only, with one line per prompt.
- **Self-cost** is the engine's attribution of a prompt to telemetry (`aiet rollup --tag telemetry`): telemetry tool calls with the context they carry, plus tagged instruction lines, per token class, cache TTL and price weight. Stop indexes the session first, then writes it to the summary. Rules live in `.ai-execution-telemetry.json`, on top of the package defaults.
- **Commands:**
  - `npm run factory:self-cost -- instructions` shows the instruction share.
  - `npm run factory:self-cost -- gate [--exclude id,id]` reads the engine's attribution in `telemetry.sqlite` and checks each gated summary against the ledger. `--exclude` takes prompt id prefixes (native or engine). It requires zero telemetry calls and at most 50 instruction tokens per request, and skips prompts that edit telemetry code.
  - `npm run factory:capture:health` checks the hooks.
- **Status line (optional, user setting):** `cat ~/.software-factory/telemetry/last-prompt.txt`.

## Owner-run Codex checks

- **Stop latency:** `node scripts/factory/codex-stop-latency.mjs --runs 20 [--rollout <file>]` replays the Codex Stop hook in a temporary store. Target: p95 at most 150 ms. The closeout runs detached and is not timed.
- **Verification session:** in a real Codex session in this checkout, run one telemetry command and one ordinary command, then stop. Check that:
  - `npm run factory:cost:reconcile` lists the turn under codex;
  - `node packages/ai-execution-telemetry/src/cli.mjs self-cost prompt --prompt codex:<thread>:<turn>` gives `telemetryCalls` null with reason `arguments_encrypted`;
  - `last-prompt.txt` shows the attributed self-cost.
