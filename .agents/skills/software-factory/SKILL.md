---
name: software-factory
description: Coordinate scoped delivery for web features, redesigns and cross-cutting changes. Choose the smallest workflow and verify task acceptance with local evidence.
---

# Software factory

Identify the audience, job and reviewed starting point. Mark intentional changes, approved protections and adaptable patterns. Use the nearest native check for a local edit, relevant caller journeys for a behaviour change, and independent review for a redesign, migration or shared risk. Apply the [context and evidence controls](#context-and-evidence-controls).

- Voice or factual claims → editorial-identity. Composition or interaction → web-experience-design.
- Component boundaries or rendering ownership → frontend-architecture.
- Indexing or delivery cost → web-quality. Open only the relevant reference.
- Material rendered changes or protected regions → visual-regression.

Use [formal delivery](references/delivery.md) when a formal gate is needed. Otherwise record the smallest useful evidence against the final candidate. Keep private materials outside runtime assets. Report unresolved checks. Release actions need separate authorisation.

For material rendered composition, load web-experience-design, editorial-identity and visual-regression. Use the [reference matrix](../web-experience-design/SKILL.md#visual-authority) and send it with protected surfaces and actual rendered evidence to the selected reviewer.

When creating or proposing a task branch, use `feature/` as the prefix. Follow the repository’s [branch naming rule](../../../.codex/factory/COMMITS.md#branch-names) for Git branches and worktrees.

## Branch cleanup

When cleaning branches, verify their changes against the current target; ancestry alone misses squash merges, and an old tree match may have been reverted later. Follow the [branch cleanup procedure](../../../.codex/factory/COMMITS.md#branch-cleanup), inspect worktree contents before removal, and keep remote deletion separate from local cleanup.

## Context and evidence controls

Start native usage capture before loading substantial context. Read applicable instructions, the active contract and latest handoff. Discover specialists from tracked summaries. Open only the relevant rules and bounded references. Use deterministic selectors and filtered results for evidence. Use the [repository validation profiles](../../../.codex/factory/VALIDATION-STRATEGY.md#repository-commands) and reuse evidence only when its relevant inputs and contract still match.

When the impact is explicit, use `python3 .codex/factory/tools/plan.py --impact <impact> --compact --learning-context` for a bounded handoff. It preserves the full routing plan and selects tagged project lessons. For release work, explicit learning reviews or ambiguous scope, use the full tracked learning source. Compare the retrieval payload independently of provider tokens and quality outcomes.

For material changes to factory capabilities, [register the experiment and preserve the baseline](../../../content/factory/README.md#continuous-evolution-ledger) before changing behaviour. Use the smallest matched benchmark that exercises the changed capability, then record independent verification and append a result revision. Ordinary captures use the existing trusted hooks and need no benchmark.

Treat peak provider input as an advisory signal. Start with 64,000 tokens for a narrow check or reviewer, 120,000 for a scoped delivery and 180,000 for cross-cutting work. If first or peak input exceeds the class budget, investigate what was loaded, cut repeated evidence and summarise the relevant findings. Use a clean handoff if the first reviewer response already exceeds its threshold or if context keeps growing. Record the action and retain every required check. Treat missing allowance as unknown and enforce spending caps only when explicitly authorised. Recalibrate advisory thresholds only with comparable evidence.

Use the [independent review protocol](../../../.codex/factory/REVIEW.md) for fresh reviewer handoffs and targeted re-review. Compare first and peak input, response and tool counts, usage, first-pass verdict and corrections on naturally scheduled, quality-equivalent work before claiming an efficiency gain.

## Prompt closeout

Use [verified prompt capture](../../../content/factory/README.md#opt-in-prompt-capture) where available. Require an ordinary live prompt before treating a hook as verified. Use [factory closeout](../../../content/factory/README.md#close-a-task) as fallback for completed tasks, including read-only work, and for missing phase and participant boundaries. Keep fallback and canonical counters non-additive. Report incremental total, input (cached and uncached), output and reasoning subset, and disclose missing counters, overlap uncertainty and trailing work. Record elapsed time, runtime identity and context evidence in the private observation. Record a budget exceedance and the corrective action taken.

When a checkout or hook definition changes, confirm the active native workspace and the exact hook trust status. Keep the setup prompts in the feature boundary. Verify automatic persistence before any manual reconciliation, then check the terminal record and native counters after Stop. Use the checkout-bound verifier and preserve native-only setup windows with their original provenance. Codex capture is verified only in an owner-run interactive Codex session, never one started from another agent. Replay a missed turn through the collector with `FACTORY_CAPTURE_SOURCE=reconciled`. A ledger schema upgrade cannot be opened by older checkouts, so keep its pre-migration copy until the change merges.

Execute → Measure → Validate → Compare → Learn → Optimise → Reuse. Use the central private observation to compare accepted work of equivalent scope and quality. Inspect first and peak input, repeated tools and rework where observed. A tool result is re-read on every later call, so its cost grows with the calls that follow it. Keep learning investment and later savings separate. Use routine deterministic extraction and make semantic decisions during delivery or review.

After each iteration, compare the outcome, checks and owner feedback with the reviewed starting point. Validate and record a reusable improvement in the owning tracked skill, rule, context or test. Keep local decisions local. Record when the evidence supports no change. Use [learn from delivery](references/delivery.md#learn-from-delivery) for a formal replay and verify the resulting guidance in Git.

## Pull request descriptions

Use `## Changelog` followed by `## Why (Rationale)` in every pull request description. List the changes and relevant verification under Changelog. Explain the problem or goal, why the approach addresses it, and any remaining uncertainty relevant to review under Why (Rationale).

## Verified iterations

Freeze scope, approved decisions, paths, baseline, owner edits, acceptance gates and usage boundary before implementation. Prefer deterministic extraction and the cheapest available model that satisfies the contract. Record the actual runtime and escalate bounded ambiguity. Markdown routing cannot change models or authorise paid sessions.

Keep page-specific approvals in the content source of truth and durable decision handling in project context. Verify generated artefacts against the contract. Freeze cases and held-outs before guidance changes. Use the same model, effort and rubric for comparisons where practical, and disclose self-review or unavailable comparable replay.

Commit implementation, skill validation and discovery recommendations sequentially. Invoke [factory-outcome-audit](../factory-outcome-audit/SKILL.md) as a distinct read-only acceptance phase for formal delivery. Supply the original baseline, candidate SHA, frozen gates, owner edits and evidence. Route confirmed defects to implementation within the caller's shared repair budget, preserve verdicts and re-audit against the original baseline. Reconcile evidence-only final commits against the accepted candidate.

Measure incremental usage with non-overlapping phase boundaries and record failed attempts and verified outcomes. Record implementation, measurement and publication readiness separately. A working measurement system supports future comparisons. Efficiency and learning ROI require measured, quality-equivalent outcomes.

When owner requirements change, amend the active acceptance contract before re-audit and retain prior verdicts. Investigate consumers and blast radius before refactoring. Reuse existing capabilities and prefer the smallest sufficient correction. Preserve legitimate exceptions, with evidence for any new abstraction. Check the generated result across every affected surface and protected caller.

For strategic discovery, route web-quality to its canonical discovery method, then factory-outcome-audit for outcome verification. Freeze explicit trigger/evidence gates and use the [evaluation protocol](references/discovery-evaluation.md) only for capability work. Treat product correctness, strategic report quality, observed scenario behaviour and comparable cheaper-model performance as separate claims. Use compact deterministic evidence first, and escalate a bounded unresolved case only with owner authority.

For ecosystem capability work, freeze the original graph inputs, reviewer instructions and raw review before opening external findings. Adjudicate confirmed gaps, misses, false positives, stale observations and valid exceptions. Replay revised checks against the same artefact before evaluating the repaired product. Keep evaluator answers outside reviewer input, include negative controls and record any non-blind or same-context limitation. Reuse the same source-bound export across technical and editorial checks.
