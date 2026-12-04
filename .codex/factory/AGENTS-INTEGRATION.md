# Parent instruction integration

Add the following compact section to the existing root `AGENTS.md` once, without removing existing project rules or overwriting the file. If equivalent orchestration guidance already exists, reconcile it in place. Do not duplicate sections. Keep the policy referenced rather than inlining all reviewer prompts.

<!-- software-factory-agents:start -->
## Native software factory agents

Use `feature/` for every new task branch, including worktrees. Never create a branch with the `codex/` prefix. See `.codex/factory/COMMITS.md` for the branch naming rule.

For implementation and review tasks, follow `.codex/factory/POLICY.md`, `.codex/factory/SKILLS.md` and `.codex/factory/PROJECT-LEARNING.md`. Apply `.codex/factory/ENGINEERING.md`, `.codex/factory/COMMITS.md` and `.codex/factory/VALIDATION-STRATEGY.md` for coding, scoped validation and commits. Reuse current tracked skills, context, rules, native tests and active contracts. Classify actual impact with `.codex/factory/routing.json`; use named native reviewers in `.codex/agents/` only for applicable scope. Check `.codex/config.toml` for configured defaults and verify reviewer availability in the runtime; agent TOML files alone do not prove registration. Freeze contract/candidate, run deterministic gates, obtain independent review, correct and re-review until accepted or bounded blocker. Use `.codex/factory/REVIEW.md` for evidence, role and telemetry contracts. Existing mandatory gates and owner-approved scope remain binding. Preserve unrelated work; no external publication without authorisation.
<!-- software-factory-agents:end -->

This integration makes the parent aware of routing in future sessions; custom agent instructions separately reference the same guidance. Do not append this file wholesale or replace AGENTS.md. Validate tracked status and commit separately. If Codex requires restart for AGENTS/config discovery, do it through the supported workflow, then run smoke validation before product work.

For upgrades from v1.0, replace the existing marked integration section in place; do not append a second section.
