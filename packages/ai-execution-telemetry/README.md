# ai-execution-telemetry

Execution telemetry for AI coding agents (Claude Code, Codex). Hooks turn transcripts into per-request facts and attribute them to workflow → prompt → phase → agent → skill → tool. Tokens come first: uncached, cache write, cache read, output, reasoning. The model is measure-agnostic, so duration, money, outcomes and retries can be added later. Estimates are labelled, and totals reconcile exactly with native counters.

No model work, no network, no dependencies: Node 24 and `node:sqlite`. CLI: `ai-execution-telemetry` (alias `aiet`).

Status: v0, under construction; the contract freezes at v1. Architecture and rules: [AGENTS.md](AGENTS.md).
