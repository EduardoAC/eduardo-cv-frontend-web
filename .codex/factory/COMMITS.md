# Commit discipline — meaningful, atomic, verified

## Branch names

Use `feature/<kebab-case-description>` whenever creating or proposing a new task branch, including for a worktree. For example, use `feature/mentoring-featured-story`. Never use the `codex/` prefix for a new branch. Keep existing branch names unless the owner asks to rename them.

## Branch cleanup

Refresh the target branch before deciding what is merged. `git branch --merged <target>` checks commit ancestry, so it misses squash merges. `git cherry <target> <branch>` compares individual patches and can also miss a multi-commit squash. Commit counts, branch names and matching titles are clues, not proof.

For a candidate, compare its tip tree with the current target. If they differ, locate the relevant merge or pull request in target history and compare the branch-specific paths with that merged snapshot and the current target. A match only in older target history shows that content existed then; check later target changes for reverts or replacements. Keep the branch when any meaningful change is absent or integration evidence is uncertain. Check that no worktree is using the branch, and inspect its status before removing a worktree. If worktree metadata is broken, inventory the remaining files against the branch before cleanup; preserve unknown or changed files.

Local branch deletion, remote branch deletion, stale remote-tracking cleanup and worktree pruning are separate actions. `git remote prune <remote>` removes local tracking refs only when their remote branches are already gone; it does not delete live server branches. Never delete a remote branch without explicit owner authority.

## Commit messages

After each requested change, validate and commit the relevant work before returning to the owner. Group by purpose, keep subjects simple and report each short commit ID. Preserve unrelated edits and leave pushes to an explicit request.

Discover actual repository rules, commitlint/hook configuration and recent accepted messages (`git log -12 --format=%s`). Existing enforced conventions win; do not change them to fit this document. If no convention exists, use the following Conventional Commits-style default.

Format: `type(scope): imperative outcome`. Use `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`, `style` or `revert`. Use a meaningful scope (e.g. mentoring, seo, delivery, factory). Prefer an informative subject of about 72 characters or less; length is advisory unless native rules enforce it. Use `!` and a BREAKING CHANGE footer only for genuine breaking changes, following repository policy. Add body explaining why, significant behavior, migration risks and validation when useful. No vague "updates", "improvements", "fix stuff", "WIP" or model-generated claims of unrun tests. Examples:
- `feat(mentoring): establish canonical mentoring route`
- `fix(seo): preserve legacy mentoring deep links`
- `fix(delivery): invalidate affected HTML after migration`
- `test(seo): detect stale canonical responses`
- `refactor(factory): reuse native validation for scoped changes`

Group implementation with its regression tests when atomicity requires. Each commit should be understandable and independently coherent; do not split a route and its necessary redirect into a broken intermediate state. Separate validated reusable skills/harness improvements when they can stand alone. Do not create a commit per tool, reviewer cycle or file. Do not commit review drafts, caches, secrets, private evidence, raw telemetry or generated files outside repository conventions. Never force-add ignored files. Do not change hooks, disable checks or use --no-verify to get a commit accepted. No commit on a failed mandatory gate unless the owner explicitly authorises a separate clearly labelled diagnostic checkpoint; not release acceptance.

Before commit: `git status --short`; inspect relevant diff and staged diff; stage exact authorised paths/hunks; run `git diff --cached --check`; use native commit checks if present. Optional supplemental default-message checker: `python3 .codex/factory/tools/check_commit.py --message 'fix(seo): preserve legacy mentoring deep links'`. It checks syntax and obvious vague subjects, not truthfulness, atomicity or native hook compliance. If repository conventions differ, use native checker and document precedence. Verify staged changes match frozen reviewed content; for learning changes validate applicable tests and review if needed. After commit verify SHA, worktree and exact accepted tree. Do not amend or rewrite unrelated history. Report only actual checks and commit IDs. No push/merge/deploy.
