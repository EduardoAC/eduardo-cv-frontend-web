# ai-execution-telemetry: architecture

Project-neutral telemetry for AI agents: per-request measures attributed to workflow, prompt, phase, agent, skill, tool. No model work. Don't explore; read this.

## Layout
- `contract/`: schemas, `cli-v0.md`, defaults, migration lock, `fixtures/` (truth).
- `src/adapters/`: transcripts to request facts, per client.
- `src/attribution/`: context ledger, scopes, rebuilds; `src/gate.mjs`, `src/export.mjs`.
- `src/store/`: `telemetry.sqlite`, `migrations/NNNN_name.sql`.
- `src/cli.mjs`: sole interface; bins `ai-execution-telemetry`, `aiet`.
- `scripts/check.mjs`; `test/` (`npm test`, synthetic data).

## Model
Fact = (node, measure, unit, value, method, coverage). Measures have roles (base, subset_of, derived_from); totals sum bases.

## Rules (`npm run check` enforces them)
1. Node built-ins only, no dependencies.
2. No import resolves outside this package.
3. No host-project names in src/, contract/, scripts/, test/, README.md.
4. Write only under `--home` and `--out`; other databases are read-only.
5. Segments once per stream; request shares sum to native.
6. Migrations are numbered and additive; applied files never change.
7. Public export: aggregates only (no paths, text, args, request rows).
8. Hooks print nothing (Codex: `{}`).
9. v0 may change in place; from v1, bump schema and fixtures in one commit.
10. AGENTS.md max 2 KB; README.md and STATUS.md max 1 KB.

## Config
- Home: `--home`, `AIET_HOME`, project `home`, `~/.local/share/ai-execution-telemetry`.
- Project: `--project`, else nearest `.ai-execution-telemetry.json`; extends `contract/defaults.v0.json`.

## Host project (only section that may name it)
eduardo-cv-frontend-web: `scripts/factory/`: hooks via `run-node.sh`; CLI via `aiet.mjs` (Stop: `capture`, `tree`, `self-cost prompt`); ledger `evolution-ledger.mjs` (read-only) vs `telemetry-reconcile.mjs`; public projection reads `export` JSON only.

## Working here
Read STATUS.md next. Never read transcripts, `*.sqlite`, `*.jsonl`. Update STATUS.md per commit.
