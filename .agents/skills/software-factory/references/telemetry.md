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
- **How the gate classifies prompts:** each prompt is one of three kinds.
  - *Telemetry work by edit:* it edits a `workPaths` file (`telemetryWork`).
  - *Telemetry work by request:* the owner's prompt text matches a `telemetryWorkPrompts` pattern (`ai-execution-telemetry`, `aiet`, `self-cost`, `telemetry`, `factory:cost`; case-insensitive). The adapters match the text in memory and keep only the tag `telemetryWork: "requested"`; the text is never stored or exported. The gate reports these as `skipped.requested`.
  - *Ordinary:* everything else. Only ordinary prompts are gated, and a telemetry call in one still fails it.
  - Run the gate after 5 ordinary prompts, with `--since` set to the time the change under test landed: `aiet gate --since <ISO>`. With fewer eligible prompts it reports `n/5` and fails as "not enough prompts", not as a pass. A match is deliberately broad, so a prompt that names telemetry only in passing is skipped; the miss is on the safe side, because a prompt that does not match is still gated.
- **USD (API-equivalent, never a bill):** `scripts/factory/rate-cards.json` holds the approved list rates per model, read from the Anthropic pricing page. `npm run factory:pricing:register` copies them into the private store; re-index (`npm run factory:claude:backfill -- <transcript>`) to price stored prompts and agents. A rate change is a new card with its own `effective_at`; a model without a card stays unpriced. Haiku 5.5 carries a `long_context` level for prompts over 100,000 tokens. Public projections keep cost null.
- **Price weights:** `.ai-execution-telemetry.json` sets the Anthropic cache-read weight to 0.05 (Opus and Sonnet 5.5). Change it with the serving model.
- **Other repositories:** `scripts/factory/capture-external.mjs` captures the owner's other repos into `~/.software-factory/external/<repo>/`, never into this ledger, so public analytics stay about this site. Hook it from that repo's git-ignored `.claude/settings.local.json` (`... capture-external.mjs hook`); `backfill <repo>` indexes stored transcripts; `report <repo>` prints prompts, tokens and USD per day.
- **Health:** `npm run factory:capture:health -- --accept-errors` acknowledges reviewed failure lines, and only when nothing was lost. To review a line, re-run capture on the transcripts active at its time (`aiet capture --transcript`, then `scripts/factory/claude-capture.mjs`): no new requests and no ledger writes shows that a later hook recovered it. The prompt still running in a Claude session counts as a native turn without a capture until its Stop, so accept only after that turn ends. A Stop with a stale transcript path finds the relocated transcript by session id. The check reads this checkout's Claude worktree transcripts too.
- **Shared store, older hooks:** live hooks run the main checkout's code against the same private store. Until a branch merges, write nothing there (cards, config, checkpoints) that the main checkout's code rejects; park it and register it after the merge.
- **Retention:** user `~/.claude/settings.json` keeps transcripts 365 days (`cleanupPeriodDays`) so adapter bumps can re-index them.
- **Status line (optional, user setting):** `cat ~/.software-factory/telemetry/last-prompt.txt`.

## Codex hook modules kept in the host

The Codex hooks stay in-process for latency: Codex runs Stop inside the turn (target p95 ≤ 150 ms), and a CLI process per Stop would add Node start-up and the package load. They write the host's execution store and ledger; telemetry attribution still goes through the CLI (`aiet capture`, detached). The six modules:

- `capture-prompt.mjs`: the hook entry for UserPromptSubmit, Stop, Interrupt and SubagentStop.
- `codex-rollout-links.mjs`: parent and child thread links from rollouts.
- `codex-agent-trace.mjs`: the per-attempt agent trace.
- `codex-trace-adapter.mjs`: canonical request accounting for the trace.
- `codex-tool-evidence.mjs` and `codex-skill-evidence.mjs`: tool and skill items, without arguments or results.

## Owner-run Codex checks

- **Stop latency:** `node scripts/factory/codex-stop-latency.mjs --runs 20 [--rollout <file>]` replays the Codex Stop hook in a temporary store. Target: p95 at most 150 ms. The closeout runs detached and is not timed.
- **Verification session:** in a real Codex session in this checkout, run one telemetry command and one ordinary command, then stop. Check that:
  - `npm run factory:cost:reconcile` lists the turn under codex;
  - `node packages/ai-execution-telemetry/src/cli.mjs self-cost prompt --prompt codex:<thread>:<turn>` gives `telemetryCalls` 1 with full coverage (readable arguments are matched in memory, never stored; `arguments_encrypted` only when the rollout hides them);
  - `last-prompt.txt` shows the attributed self-cost.
