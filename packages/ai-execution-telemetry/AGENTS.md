# ai-execution-telemetry: architecture

Project-neutral execution telemetry for AI agents: measures per model request, attributed to workflow, prompt, phase, agent, skill, tool. Tokens first. No model work. Don't explore; read this.

## Layout (create as steps land)
- `contract/`: schemas, `migrations.lock.json`, `fixtures/` (source of truth).
- `src/adapters/`: transcripts to request facts, per client.
- `src/attribution/`: context ledger, scopes, cache rebuilds.
- `src/store/`: `telemetry.sqlite`, `migrations/NNNN_name.sql`, WAL, lock.
- `src/cli.mjs`: sole interface; bins `ai-execution-telemetry`, `aiet`.
- `scripts/check.mjs`; `test/` (`node --test`, synthetic data).

## Model
Fact = (node, measure, unit, value, method, coverage). Token classes are measures; a new measure adds rows and a schema bump.

## Rules (`npm run check` enforces them)
1. Node built-ins only, no dependencies.
2. No import resolves outside this package.
3. No host-project names in src/, contract/, scripts/, test/, README.md.
4. Write only under `--home` and `--out`; other databases are read-only.
5. A request's children sum exactly to its native value, per measure.
6. Migrations are numbered and additive; applied files never change.
7. Public export: aggregates only (no paths, text, args, request rows).
8. Hooks print nothing (Codex: `{}`).
9. Contract change: bump schema and fixtures in one commit.
10. AGENTS.md max 2 KB; README.md and STATUS.md max 1 KB.

## Config
- Home: `--home`, `AIET_HOME`, `~/.local/share/ai-execution-telemetry`.
- Project: `--project`, else nearest `.ai-execution-telemetry.json` (rules, instruction files, gate, read-only ledger).

## Host project (only section that may name it)
eduardo-cv-frontend-web: hooks via `scripts/factory/run-node.sh`; ledger `scripts/factory/evolution-ledger.mjs` (read-only); public projection (`analytics-projection.mjs`, `execution-breakdown*.mjs`) reads `export` JSON only.

## Working here
Read STATUS.md next. Never read transcripts, `*.sqlite`, `*.jsonl`. Update STATUS.md per commit.
