# ai-execution-telemetry: architecture

Project-neutral token attribution for AI agents: request to workflow, prompt, phase, agent, skill, tool. Read this; don't explore.

## Layout
- `contract/`: v1 schemas (export v1.1; v0 kept), `cli-v1.md`, defaults, migration lock, `fixtures/`.
- `src/adapters/`: transcripts to request facts.
- `src/attribution/`: context ledger, scopes, rebuilds; `gate.mjs`, `export.mjs`
- `src/trace/`: Claude traces for hosts
- `src/store/`: `telemetry.sqlite`, `migrations/NNNN_name.sql`.
- `src/cli.mjs`: sole interface; bins `aiet`, `ai-execution-telemetry`
- `scripts/check.mjs`; `test/` (synthetic).

## Model
Fact = (node, measure, unit, value, method, coverage). Measure roles: base, subset_of, derived_from; totals sum bases.

## Rules (`npm run check` enforces them)
1. Node built-ins only, no dependencies.
2. No imports from outside this package.
3. No host-project names in src/, contract/, scripts/, test/, README.md.
4. Write only under `--home` and `--out`; other databases read-only.
5. Segments once per stream; request shares sum to native.
6. Migrations are numbered and additive; applied files never change.
7. Public export: aggregates only (no paths, text, args, requests).
8. Hooks print nothing (Codex: `{}`).
9. v1 is frozen: a schema or expected-output change is a minor bump with its fixtures, in one commit. Prose and coverage-only fixtures need none.
10. AGENTS.md max 2 KB; README.md and STATUS.md max 1 KB.

## Config
- Home: `--home`, `AIET_HOME`, project `home`, else `~/.local/share/…`.
- Project: `--project`, else nearest `.ai-execution-telemetry.json`; extends `contract/defaults.v1.json`.

## Host project (only section that may name it)
eduardo-cv-frontend-web: `scripts/factory/` hooks (`run-node.sh`) call the CLI via `aiet.mjs`; `telemetry-reconcile.mjs` vs ledger (read-only); projection reads `export` JSON. Codex hook modules stay in-host (latency).

## Working here
Read STATUS.md next. Never read transcripts, `*.sqlite`, `*.jsonl`. Update STATUS.md per commit.
