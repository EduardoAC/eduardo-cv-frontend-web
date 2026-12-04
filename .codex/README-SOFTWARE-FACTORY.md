# Software Factory Agents v1.1 — active repository workflow

This repository's active workflow is defined in `.codex/factory/`. `.codex/config.toml` sets the parent and agent orchestration defaults; `.codex/agents/` contains eight reviewer declarations. Root `AGENTS.md` points future implementation and review tasks to this workflow. Project skills and context in `.agents/` remain authoritative; `.codex/factory/SKILLS.md` is an index, not a duplicate skill library.

If `.codex/config.toml` already exists, merge the supplied active settings while preserving unrelated provider, sandbox, approval, MCP and project options. Do not blindly overwrite unrelated agent files. Preserve existing AGENTS and `.agents/` skills except validated integration. No duplicate skills. Root README is visible.

1. Use `.codex/factory/AGENTS-INTEGRATION.md` as the canonical parent instruction section. This repository's root `AGENTS.md` already has the marked section; preserve existing project rules and do not duplicate it. Reload Codex through the supported workflow only if config discovery requires it.
2. Validate with `python3 .codex/factory/tools/plan.py --validate` and `python3 -m unittest discover -s .codex/factory/tests -v` (Python 3.11+). Then check native delegation for the roles actually required by the next task; verify model and effort via runtime evidence. No production work if mandatory independent review unavailable.
3. Use `.codex/factory/LAUNCH.md` for future scoped tasks. Preserve applicable task-specific contracts and exact gate IDs when they exist. The parent reads and uses existing project skills rather than creating them anew.

Example invocation of the real routing tool for the current task: `python3 .codex/factory/tools/plan.py --impact route metadata --release --resolve .`. Add content, media, visual or shared_style tags if those changes are actually included. For the full mentoring pre-publication audit use `--full-page`. Optional scout and escalation are invoked only when justified. `--resolve` discovers existing skills from the current checkout and reports tracked status; it does not execute reviews.

The requested parent default is Luna Medium; Sol Medium reviewers, High escalation. Model/effort settings are explicit and persistent until changed. This is an experiment in efficiency, not proof of lower token consumption. No guaranteed ranking or CDN correctness. See `.codex/factory/VALIDATION.md` for tested scope and limitations.

## Engineering policy upgrade
Active coding guidance: `.codex/factory/ENGINEERING.md`; commit policy: `.codex/factory/COMMITS.md`; fast risk-based verification: `.codex/factory/VALIDATION-STRATEGY.md`. The existing routing tool now returns a validation plan. Reconcile the existing marked AGENTS integration section (do not duplicate). Repository native checks and mandatory SEO/cache/release gates take precedence. The fallback commit checker is not a hook and does not replace repository commitlint.
