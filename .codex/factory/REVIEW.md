# Independent review and acceptance protocol

Input per review: task ID; exact scope and assigned gate IDs; frozen candidate Git/dirty input identity; owner contract hash; relevant current skill/context paths; artifact/evidence identity and bounded file locations; prior unresolved findings; production boundary. Use a fresh reviewer context with this compact input.

For material composition include the accepted-reference matrix, token mapping, rendered comparison and protected visual baseline. Verify the [visual authority rule](../../.agents/skills/web-experience-design/SKILL.md#visual-authority). Use the design reviewer already selected by routing. A historical screenshot match can support regression evidence; conformance and owner approval require their own evidence.

Open source and references on demand. Reuse valid deterministic evidence and scope re-review to affected gates. Reviewer independently checks skill requirements and reproduces critical changes, may inspect additional relevant dependencies, and must not edit product, tests, contract or Git. Reviewer no-edit instructions are behavioral, not an enforced sandbox. Verify tree before/after. Use genuine native agent and record runtime identity if available; if unsupported, report blocker or separate approved real reviewer session, never same-context pretend review.

Return concise JSON or equivalent existing native structured report:

```json
{"role":"seo_release_reviewer","candidate":"sha-or-manifest","contract":"sha256","artifact":"sha-or-not-applicable","skillsApplied":[{"name":"web-quality","path":"actual-path","rule":"section","evidence":"locator"}],"learningApplied":[],"gates":[{"id":"existing-gate-id","status":"PASS","evidence":"locator"}],"findings":[{"id":"unique","severity":"P1","gate":"existing-gate-id","expected":"...","observed":"...","reproduction":"...","evidence":"...","correction":"...","verify":"..."}],"verdict":"CHANGES REQUIRED","limitations":[]}
```

Statuses: PASS, FAIL, BLOCKED, NOT APPLICABLE (reason), DEFERRED — POST-PUBLICATION (reason). No mandatory unverified gate may pass. Scouts return evidence map; learning reviewer returns proposals only; escalation returns RESOLVED_WITH_ACTION or BLOCKED. Normal verdicts APPROVED, CHANGES REQUIRED, BLOCKED; assigned scope only. Aggregate owner acceptance belongs to parent with all required independent approvals, not a separate redundant release agent.

When retiring untracked input packs, classify their guidance as adopted, superseded, newly actionable or evidence-only. Verify that active pointers resolve to tracked owners before removal. Keep private evidence outside Git. Where a supplied SEO release kit exists, reuse its review and telemetry templates. The native release harness and current tracked handoff carry the gates when the kit is absent. If extending fields use compatible tracked ledger rather than a second telemetry store. Telemetry: actual role, model, effort, session/turn ID if available, UTC window, cached/uncached/input, output incl reasoning subset, provider total, parent-includes-child flag, tools, builds, elapsed, review cycles, findings, confirmed reviewer-only defects, false positives, owner interventions, cutoffs/limitations. Do not fabricate unavailable counters. Avoid private raw logs. Return the registered participant window, attempt status and cutoff for the parent’s [factory closeout](../../content/factory/README.md#close-a-task). Use the same workflow for standalone reviewer tasks.

## Independent telemetry review

Select the `telemetry` routing impact for measurement and analytics changes. Assign the registered engineering quality reviewer independently of implementation. Use the existing audit and factory skills. Supply the source scope and cutoffs, normalisation rules, excluded windows, prior historical fixture and generated projections. The reviewer uses read-only native tools on authorised sources and returns the scoped verdict, recomputation evidence, unresolved fields and its own usage receipt. Route a specific unresolved accounting issue through the existing quality escalation role. When a registered role cannot be dispatched, record the review as blocked.

## Engineering and fast validation policy (v1.1)
Apply `.codex/factory/ENGINEERING.md`, `.codex/factory/COMMITS.md` and `.codex/factory/VALIDATION-STRATEGY.md` for relevant scope. Use the integrated `validation_plan` from the existing routing tool to select minimum native checks. Native repository conventions and all mandatory task gates remain binding. Verify exact reviewed content before commit. No full audit, build or optional reviewer on routine changes without a dependency or contract reason.
