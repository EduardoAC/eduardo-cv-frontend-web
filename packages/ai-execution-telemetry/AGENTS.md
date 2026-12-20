# ai-execution-telemetry: architecture

Project-neutral telemetry for AI agents: per-request measures attributed to workflow, prompt, phase, agent, skill, tool. No model work. Don't explore; read this.

## Layout
- `contract/`: v1 schemas (v0 kept), `cli-v1.md`, defaults, migration lock, `fixtures/`.
- `src/adapters/`: transcripts to request facts, per client.
- `src/attribution/`: context ledger, scopes, rebuilds; `gate.mjs`, `export.mjs`
- `src/trace/`: Claude traces for host ledgers
- `src/store/`: `telemetry.sqlite`, `migrations/NNNN_name.sql`.
- `src/cli.mjs`: sole interface; bins `ai-execution-telemetry`, `aiet`
- `scripts/check.mjs`; `test/` (`npm test`, synthetic).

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
9. v1 is frozen: a change bumps schemas and fixtures in one commit.
10. AGENTS.md max 2 KB; README.md and STATUS.md max 1 KB.

## Config
- Home: `--home`, `AIET_HOME`, project `home`, `~/.local/share/ai-execution-telemetry`.
- Project: `--project`, else nearest `.ai-execution-telemetry.json`; extends `contract/defaults.v1.json`.

## Host project (only section that may name it)
eduardo-cv-frontend-web: `scripts/factory/` hooks (`run-node.sh`); shims call the CLI via `aiet.mjs` (`capture`, `tree`, `self-cost`, `trace`); `telemetry-reconcile.mjs` vs ledger (read-only); projection reads `export` JSON.

## Working here
Read STATUS.md next. Never read transcripts, `*.sqlite`, `*.jsonl`. Update STATUS.md per commit.
