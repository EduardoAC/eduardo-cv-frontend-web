# CLI contract v1

Bins `ai-execution-telemetry` and `aiet` run `src/cli.mjs`. They work from any directory. v1 is frozen: a change bumps the schemas and fixtures together (v2). v0 files stay for reference; a `version: 0` project file is still read.

## Resolution

- **Home:** `--home`, else `AIET_HOME`, else the project file's `home`, else `~/.local/share/ai-execution-telemetry`. The store is `<home>/telemetry.sqlite` (WAL, owner-only).
- **Project:** `--project <file|dir>`, else the nearest `.ai-execution-telemetry.json` above the working directory. It is optional and follows [project-config.v1.1](project-config.v1.1.schema.json) (additive over [v1](project-config.v1.schema.json): `skills`, `phases`, `publicTools`; the file keeps `version: 1`). Its lists extend [defaults.v1.json](defaults.v1.json) and its objects override it key by key.
- **Global flags:** `--home`, `--project`, `--out`, `--json`.

## Output

- `--json` prints one envelope that follows [cli.v1](cli.v1.schema.json). Without it, the CLI prints at most a few lines of text.
- Exit codes: 0 ok, 1 gate failed, 2 usage error (also `gate` without limits, code `config`), 3 runtime or other config error.
- Hook commands print nothing, even on failure, and exit 0. A Codex hook gets `{}`. Failures go to `<home>/hook-errors.json`, under the home resolved by the order above. With `--json` (host scripts only, never the client) a hook prints its envelope: the recorded cost, or `ok: false` with code `hook`.

## Commands

| Command | Contract | v1 |
| --- | --- | --- |
| `init` | Create the home (0700) and the store, and apply migrations. Idempotent. | yes |
| `migrate` | Apply pending migrations from `src/store/migrations/` in one transaction. A changed applied migration is an error. | yes |
| `status` | Show home, project, schema version, pending migrations and row counts per table. | yes |
| `self-cost prompt --prompt <id>` | One prompt's telemetry self-cost from the engine: its origin view restricted to telemetry (as `rollup --tag telemetry`), parts `instructions` and `tools`, per class, with input-equivalent weights, telemetry calls, telemetry work and requests. Read-only. | yes |
| `self-cost show [--id <prefix>] [--last N]` | Show stored estimator v1 rows (`self-cost/1`, retired). | yes |
| `self-cost record`, `record-instructions` | Retired with estimator v1: a hook call records a hook error and writes nothing. | retired |
| `self-cost instructions` | Show the telemetry instruction share per client. | yes |
| `gate [--prompts N] [--since ISO] [--exclude id,id]` | Hold the engine self-cost of the last N eligible prompts (not telemetry work by edit or by request, not excluded by id or native-id prefix) to the project's gate limits (project config only; none is a config error, exit 2). Exit 1 on failure. | yes |
| `capture --transcript <file> [--partial] [--client claude-code\|codex]` | Hook: index what is new in a Claude Code session and its subagents from per-file checkpoints. `--partial`: the session is still running, so an incomplete last request waits. Codex: one rollout (thread), re-indexed whole when it changed; readable tool arguments are matched in memory against the telemetry rules and never stored (boolean tags only), unreadable ones are `arguments_encrypted`. Skill-load signals (`skills`) make a call a skill node (tags `skill`, `skillCost: exact`: its load and carry), at once or once its result starts with the signal's marker (Codex: the command's completion event or the call output); later calls of the same agent and prompt carry `skill` with `skillWindow: approximate`. Phase markers (`phases`) make a call a phase node (tags `phase`, `attempt`: a repeated marker in the same prompt is the next attempt); later calls of the prompt carry them with `phaseWindow: approximate`. | yes |
| `backfill --transcripts <dir> [--reset] [--client claude-code\|codex] [--workspace dir]` | Index every session transcript in a directory; `--reset` drops each session's rows first (they are regenerable). Codex: rollouts found recursively whose workspace is under `--workspace` (default: the project root). | yes |
| `tree --prompt <id> [--depth N] [--leaves] [--out dir]` | One prompt: scope (native, inclusive) and origin (content each node originated, carry included) per node, @buckets, cache hit, rebuilds by cause, compactions, shared share. `--out` writes JSON and HTML views and prunes old views (newest 50 or last 14 days, whichever keeps more). | yes |
| `rollup [--by workflow\|prompt\|phase\|agent\|skill\|tool\|kind] [--tag t] [--since ISO] [--prompt id] [--view origin\|scope\|native]` | Cross-prompt totals per class, at most 50 lines; each group counts its origin nodes per kind (`nodes`). `--by phase` needs the project's phase markers: without them it exits 2 (code `config`). `--tag telemetry` keeps tagged origins and the `@instructions:telemetry` bucket. `--view native` (by agent, the default; another `--by` exits 2): each agent's own requests, for ledger reconciliation. | yes |
| `calibrate [--since ISO] [--strict]` | Offline: estimate error p50/p90 per segment kind and per client on single-kind steps (online calibration, never fitted to the step itself) and shared share per prompt, per client. Report only, exit 0: p90 > 20% (the target) warns, and so does a prompt over the shared-share ceiling (15%) of an enforced client: Claude Code, and another client once its calibration p90 is ≤ 30%. `--strict`: a prompt over an enforced ceiling exits 1. No provider token-count calls. | yes |
| `export --out <dir> --profile public\|private` | Write versioned JSON and `manifest.json` ([export.v1.2](export.v1.2.schema.json), additive over [v1.1](export.v1.1.schema.json) and [v1](export.v1.schema.json)) under `--out`: rollups by client, tool, skill (part `load`: skill nodes; `window`: calls in their window), agent type and origin kind, and one row per prompt with its telemetry self-cost, keyed by client, UTC day and workflow (public: an opaque hash, keyed by `<home>/export-key`, created once); private adds prompt ids and the node tree. The manifest has schema, store and estimator versions, the source-ledger checksum (project `ledger`), row counts per file, calibration p50/p90 per segment kind and per client and kind, and the shared share per client against its ceiling. Public output holds no ids, paths, text, tool arguments or request rows; an MCP tool name shows as `mcp` unless the project config lists it in `publicTools`. | yes |
| `trace <op> --input <file\|->` | Claude Code transcripts for a host's own ledger. Ops: `version`; `claude-transcript` (`{text}` to prompts, responses, tools and models); `claude-subagents` (`{transcript}`); `tool-category` (`{names}`); `claude` (prompt to a trace/1.0.0 trace, or `{batch}` with a result per item). Maps and Sets are tagged `{"$map"}`/`{"$set"}` both ways. Reads only the named transcripts; writes nothing. | yes |

## Storage

Linear in requests and segments ([migration 0002](../src/store/migrations/0002_linear_context.sql)): `context_segments` holds each segment once per (stream, content_key); `request_splits` holds each request's split offsets; `facts` holds native request values and execution-node shares; carry goes to `prompt_node_aggregates` per (prompt, node, measure). Drill-down recomputes per-request shares. **Deprecated:** 0001's `segments` and `node_aggregates` stay empty.

## Measures

The measure names, roles, units and rules are in [facts.v1.1](facts.v1.1.schema.json) (`x-measures`, `x-rules`; additive over [facts.v1](facts.v1.schema.json): reason `instructions_unresolved`). Totals sum base measures only. Self-cost is not stored apart: it is the engine's attribution (estimator `context/1`) of telemetry-tagged tool nodes and the `@instructions:telemetry` bucket. Rows of the retired estimator v1 (`self-cost/1`) stay in `self_cost` and are only shown.

## Changelog

Behaviour changes within v1 (no schema or expected-output change):

- **Requested telemetry work** (Session G, project-config v1.2): a prompt whose owner text matches a `telemetryWorkPrompts` pattern is tagged `telemetryWork: "requested"` (matched in memory, text never stored) and the gate skips it, counting `skipped.requested`. Fixture: `fixtures/project-config/v1.2.json`.
- **Codex arguments matched in memory** (Session D): readable tool arguments are matched against the telemetry rules in memory and dropped; only boolean tags are stored. Before, every Codex call was `arguments_encrypted`.
- **Public MCP tool names** (Session E, export v1.2): the public profile shows every MCP tool as `mcp` unless `publicTools` lists it; before, it showed the full name (server and tool). Fixture: `fixtures/export/rollup-tool.v1.2.json`.
- **Harness turns fold into the owner's prompt** (adapter `claude-code/5`): Claude Code user rows the owner did not type (`isMeta`, an `origin.kind` other than `human`, or a leading `<task-notification>`, `<system-reminder>` or `<...-event>` envelope) attribute their requests to the latest owner prompt of the stream instead of a prompt of their own. Tool results, interruptions and compaction summaries keep the prompt they name. A harness row with no owner prompt before it stays its own prompt. `trace claude-transcript` adds `folded` (each folded native promptId to its owner). A checkpoint from another adapter version re-indexes its session. Fixture: `fixtures/claude-harness-turns/`.
- **Node spans and agent models** (adapter `claude-code/6`): nodes record `finished_at` as well as `started_at`. A tool, skill or phase call runs from its `tool_use` row to the row of its result; a subagent starts at its first row; every node also spans the requests under it, so an agent, prompt and workflow end at their last request and a spawning tool covers its subagent. An agent node takes the model of its first request (each request keeps its own). Codex nodes get the same request spans. Older checkpoints re-index.
- **`calibrate` exit codes** (Session E): report only again, exit 0. Session D made a prompt over an enforced shared-share ceiling exit 1; that now needs `--strict`.
