## Project software factory

Do not introduce em dashes (U+2014) in generated code, examples, blog posts or metadata, including escaped or HTML-encoded forms. Choose punctuation that fits the sentence. Keep valid syntax such as CLI `--flags` intact. Flag conflicts with verbatim source material for owner review.

Use the relevant project skills in `.agents/skills`. Read the [project profile](.agents/context/project.md) for Eduardo’s editorial and design preferences. Load only the references the task needs.

Preserve owner edits and established patterns. Use [software-factory](.agents/skills/software-factory/SKILL.md) to scope changes and select native checks. For rendered changes, check affected routes and themes and protect shared surfaces. Keep private evidence outside runtime assets. Report the change, checks and unresolved issues briefly.

For speaking appearances, recordings and slide decks, use [speaker-content](.agents/skills/speaker-content/SKILL.md).

Use the [Software Factory pull request format](.agents/skills/software-factory/SKILL.md#pull-request-descriptions) for every PR description.

Stop hooks log token usage; on owner request, quote `~/.software-factory/telemetry/last-prompt.txt` verbatim.

After each iteration, review the outcome, checks and owner feedback for reusable findings. Refine the existing tracked skill, context, rule or harness when the evidence supports a change. Verify discovery and contents from Git. Keep private evidence outside that knowledge base. Include the changes in the validated, logically grouped commits for the delivery.

For strategic discovery audits, use the [canonical SEO discovery method](.agents/skills/web-quality/references/discovery.md) and verify the result with [factory-outcome-audit](.agents/skills/factory-outcome-audit/SKILL.md).

<!-- software-factory-agents:start -->
## Native software factory agents

Use `feature/` for every new task branch, including worktrees. Never create a branch with the `codex/` prefix. See `.codex/factory/COMMITS.md` for the branch naming rule.

For implementation and review tasks, follow `.codex/factory/POLICY.md`, `.codex/factory/SKILLS.md` and `.codex/factory/PROJECT-LEARNING.md`. Apply `.codex/factory/ENGINEERING.md`, `.codex/factory/COMMITS.md` and `.codex/factory/VALIDATION-STRATEGY.md` for coding, scoped validation and commits. Reuse current tracked skills, context, rules, native tests and active contracts. Classify actual impact with `.codex/factory/routing.json`; use named native reviewers in `.codex/agents/` only for applicable scope. Check `.codex/config.toml` for configured defaults and verify reviewer availability in the runtime; agent TOML files alone do not prove registration. Freeze contract/candidate, run deterministic gates, obtain independent review, correct and re-review until accepted or bounded blocker. Use `.codex/factory/REVIEW.md` for evidence, role and telemetry contracts. Existing mandatory gates and owner-approved scope remain binding. Preserve unrelated work; no external publication without authorisation.
<!-- software-factory-agents:end -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
