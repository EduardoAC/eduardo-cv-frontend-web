# Skill binding and existing learning

The repository is the source of truth. This is an index, not a replacement skill library. Before work, inspect applicable `AGENTS.md`, `git ls-files .agents`, and the relevant current `.agents/context/project.md` and task handoff. Follow nested AGENTS instructions for affected files. Resolve names in `routing.json` to the actual current `SKILL.md` (normally `.agents/skills/<name>/SKILL.md`); if moved, search tracked skill front matter/name, report resolution, do not create an alias or duplicate skill. Missing required skill: record gap; use authoritative current guidance if available, otherwise block affected required verification. Never read every skill/reference by default.

| Existing skill | Reusable responsibility | Relevant historical location / evidence |
|---|---|---|
| software-factory | freeze, gate, review, commit, telemetry, tracked learning | latest implementation handoff and native contracts |
| factory-outcome-audit | outcome-first evidence, independent scoring, negative controls | existing SEO review reference; discover actual path |
| web-quality | SEO, performance, accessibility, media and HTML validation | `.agents/skills/web-quality/references/seo.md` previously reported |
| frontend-architecture | shared ownership, static export, routing, outside-in tests | actual source and native scripts |
| editorial-identity | authentic voice, factual evidence, naming, title intent | source records and approved copy |
| speaker-content | recording catalogue, dates, provenance, canonical links | existing Speaking implementation |
| web-experience-design | existing tokens, UX, layout and owner-approved hierarchy | Speaking patterns, `_editorial.scss` where present |
| visual-regression | frozen baseline, screenshot deltas, responsive themes | actual native screenshot harness |

Every agent's TOML includes required and conditional skills; `routing.json` duplicates these names only as a machine-readable binding and is checked for consistency. The parent provides paths, not entire skill contents. Each reviewer reads the current relevant skill itself to preserve independence. Return a small ledger: skill name, resolved path, relevant rule/reference, applied check, evidence, missing item. Skills can evolve without rewriting agent prompts; only update the routing registry if skill names or responsibilities change. Use `python3 .codex/factory/tools/plan.py --impact ... --resolve .` for an optional local inventory. It checks tracked status, not semantics or permissions. Python 3.11+ is used for the supplied validation tests only; existing Node/native tools remain authoritative.

## Engineering and fast validation policy (v1.1)
Apply `.codex/factory/ENGINEERING.md`, `.codex/factory/COMMITS.md` and `.codex/factory/VALIDATION-STRATEGY.md` for relevant scope. Use the integrated `validation_plan` from the existing routing tool to select minimum native checks. Native repository conventions and all mandatory task gates remain binding. Verify exact reviewed content before commit. No full audit, build or optional reviewer on routine changes without a dependency or contract reason.
