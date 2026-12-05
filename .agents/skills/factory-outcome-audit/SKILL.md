---
name: factory-outcome-audit
description: Independently audit a completed or proposed software-factory iteration against its approved execution contract, Git baseline, actual implementation, rendered outputs, skill changes, acceptance tests, recommendations and measured usage. Use after an SEO, editorial, speaking-content or other website/factory task, before accepting a branch, or when an owner asks whether an agent's outcome is correct. Default to read-only verification and evidence-based findings; do not implement fixes or change approved decisions.
---

# Factory outcome audit

## Purpose

For material design, verify the [visual authority](../web-experience-design/SKILL.md#visual-authority), source/render provenance, protected visual signatures and intentional changes independently. Stale references or equality with an old baseline alone cannot pass. Record owner baseline approval separately from the local reviewer verdict.

Establish whether the delivered outcome is correct, complete, safe, useful and reproducible, not merely whether an agent followed instructions or a build succeeded. Optimise for verified quality per token and independent challenge of assumptions. For SEO/editorial work, distinguish technical quality from actual discovery, talk views, brand recognition and professional opportunities. Never guarantee an outcome not measured.

## Operating contract

- Read applicable `AGENTS.md` and nested instructions. Use existing factory, editorial, SEO, speaker, architecture and visual regression skills as domain references, not as evidence of their own correctness.
- Stay on the existing branch. Read-only by default: no product edits, skill edits, fixes, commits, branch creation, checkout, reset, rebase, merge, push or deployment. Run existing non-destructive tests/builds if safe; use temporary output outside tracked files or an isolated worktree only with permission if needed. Preserve owner changes and do not overwrite evidence. Writing a report or benchmark is allowed only when requested by the caller; use existing tracked documentation conventions and do not commit without authorisation.
- Prefer a fresh agent context with the approved contract, explicit owner decisions, baseline and delivered HEAD; do not inherit the implementer's conclusions as facts. Same-session audit is allowed, but disclose reduced independence. If separate agent execution is unavailable, perform a separate verification pass and label it self-review. Do not launch paid agents or switch models without authorisation.
- Start with the least expensive available model capable of applying the contract (e.g. the caller's current medium-effort model). Use deterministic extraction, comparison and tests first. Escalate only a bounded unresolved semantic or architectural issue. Model name and effort must be observed or supplied, never inferred.
- Inspect the actual evidence. Reports, test logs, screenshots and claimed commits are leads, not proof unless tied to the audited revision and independently checked as appropriate. Never equate implementation, local build, deployment, search indexation or growth. When the contract permits fallbacks, assess their functional behaviour separately from the original visual or editorial requirement. Measure coverage against every requested slot. An editorial cover or initials can establish a truthful release fallback while the genuine-media requirement remains partial.
- Do not silently repair a finding. Propose the smallest evidence-supported correction and identify files, acceptance tests and owner approval required. If no changes are justified, recommend RETAIN.

## Inputs and precedence

Locate once using targeted `git ls-files`, `rg`, `git log`, and existing project tooling:

1. Approved execution contract and durable owner-approved decisions, including any later explicit corrections.
2. Iteration baseline SHA, delivered HEAD SHA, target branch, working tree, and deployed SHA if available.
3. Actual changed paths, content source of truth, generated output, existing skill definitions, tests, fixtures, audit report and token benchmark.
4. Relevant authoritative sources, original content, and authorised analytics if accessible.

Precedence: explicit current owner instruction and approved decisions > applicable repository instructions/acceptance contract > earlier recommendations and defaults. Resolve conflicts explicitly. If an approved decision appears inaccurate, flag the evidence and request review; do not silently replace it. Never infer approval from a previous agent recommendation. Do not invent paths, commits, approvals, test results or source material.

If the baseline or contract is missing, reconstruct only from verifiable history; mark comparisons unverified when not possible. Continue independent checks without fabricating a baseline. Do not treat arbitrary working-tree changes as the agent's delivered work.

## Workflow

### 1. Establish scope and evidence boundary

- Capture actual branch, HEAD, baseline, `git status --short`, changed paths and commit sequence. Inspect `git diff <baseline>..<HEAD>` and relevant working-tree diff separately. Record UTC audit time and tool/model details where available.
- Record whether evidence is repository source, locally generated/rendered output, live production, analytics or independent external source. Attribute production observations to a deployed SHA only if verified; label stale/mixed snapshots and retry once with a reliable existing method, not indefinitely.
- Build a compact acceptance matrix from the contract: requirement, owner-approved value if any, permitted scope, expected evidence, applicable tests, criticality. Identify mandatory vs optional vs explicitly deferred work.
- Do not silently expand the audit into an implementation or full site rewrite.

### 2. Verify implementation and protected behaviour

- Compare every authorised change with the actual diff. Identify missing, extra or misattributed changes; check commit separation when required. Verify unchanged protected content against baseline rather than trusting filenames alone. Inspect shared metadata builders and other shared components for collateral effects.
- Inspect the actual generated artefacts or rendered DOM when the requirement concerns output. Source configuration alone is insufficient. Verify direct HTTP status/headers only with a suitable tool; extraction of page text is not proof of status, canonical or rendering method.
- Run relevant existing targeted tests, followed by applicable regression/build checks. Record commands, exit codes, revision, environment, counts and concise failure evidence. Do not waive failing tests because a report states they passed. A missing tool or inaccessible source is UNVERIFIED/BLOCKED, not PASS.
- Check negative controls: the known rejected outcome must fail the appropriate guard, and the correct outcome must pass. Prefer isolated fixtures/mutations without changing tracked product files. Do not simply assert an expected string in a fixture disconnected from production rendering.
- Check accessibility, privacy, visual and functional regressions where relevant, using existing harness and representative protected pages. Do not claim browser, mobile, consent or performance validation from static inspection.

### 3. Verify the factory's learning

- Inspect actual skill/rule/context changes against the root cause. Check that guidance is tracked, discoverable through existing routing, non-contradictory, reusable, concise and located in the appropriate skill rather than duplicated across all skills. Verify applicable files are tracked using `git ls-files` and inspect ignore rules if needed.
- Verify that owner decisions have a durable source of truth and the agent knows how to discover and protect them. Keep page-specific facts out of generic rules except labelled examples/fixtures.
- Separate structural tests from semantic evaluations. Run existing fixtures including negative controls; compare pre/post skills with identical model, effort, inputs and rubric where practical. Record actual outputs and evaluations, not merely the existence of tests. Use held-out examples beyond the motivating failure to detect overfitting. A fixture used to design the skill is not independent held-out evidence.
- Report whether each evaluation is deterministic, model-assisted or manually judged. A same-agent judgement is not an independent model benchmark. If baseline or comparable model run is unavailable, report absolute observed behaviour only; do not claim a measured capability gain.
- Verify that no instruction rewards arbitrary brevity, keyword repetition, unsupported claims, more commits or lower token counts at the expense of accepted outcomes.

### 4. Challenge the audit and recommendations

- Reconstruct the current inventory using actual routes/output; sample or verify each recommendation according to scope. For a complete speaking audit, cover every discovered appearance, not a hardcoded count. Cross-check claimed before/current values, proposed exact changes, evidence, confidence, effort, downside and acceptance criteria.
- For SEO/editorial/speaking tasks, load `references/seo-editorial-review.md` and the owner-approved contract. Apply the domain checks independently. Use current official Google Search Central documentation for claims about Google; distinguish general schema validity from eligibility and actual indexing. Do not fabricate keyword demand, rankings or growth.
- For strategic discovery tasks, verify the [canonical discovery method](../web-quality/references/discovery.md) and comparison triggers in the project SEO guidance. Challenge both unjustified changes and unjustified RETAIN decisions. Inventory completeness is not proof of strategic quality; check whether the strongest source-backed alternatives were investigated, including branding, viewing motivation, missing assets and credible external discovery. A specific comparison or evidence-based reason no useful alternative exists is required for significant triggers. Missing analytics limits measured growth, not the ability to form a source-backed hypothesis. Do not require a quota of recommendations. Audit findings are not authorisation to implement. Separate verified defects, opportunities, hypotheses and deferred work. For each proposed change, specify what meaning is retained/removed and why it improves the reader journey.
- Verify that each important growth recommendation has a measurable outcome and a feasible validation plan. Distinguish verified product correctness, strategic report quality, observed fixture behaviour, and comparable model improvement as separate claims. Under a strategic audit contract, missing required comparison evidence is a report/capability failure, not permission to change production. Lack of analytics limits evidence of growth, not necessarily evidence of implementation quality.

### 5. Verify cost and efficiency

- Inspect existing benchmark entry and actual usage source if accessible. Check actual model/effort, date, task, baseline/final revision, measurement boundary, input/cached/output/reasoning/total counts and coverage. Respect provider accounting semantics; do not sum subsets twice or count earlier sessions again. Record implementation and independent audit consumption separately; report cumulative cost only if non-overlapping boundaries are known.
- Verify reported test counts, completed improvements and rework before computing cost per accepted outcome. Distinguish measured usage from estimated monetary cost or subscription charges. Do not claim a model is more efficient without comparable scope and acceptance quality. Missing telemetry is UNVERIFIED; flag any false precision or fabricated data as a critical trust defect.

### 6. Produce verdict and handoff

Use `references/report-template.md`. For each requirement mark PASS, FAIL, UNVERIFIED, BLOCKED or NOT APPLICABLE (with rationale). Report verified coverage and all unverified mandatory gates separately; optional gaps must not silently lower or raise coverage. Severity: P0 critical trust/safety/approved-decision/protected-functionality or scope defect; P1 material acceptance failure; P2 useful quality improvement; P3 optional. Severity and likelihood/confidence are separate.

Verdict rules:
- **REJECT**: any confirmed mandatory failure (including approved-decision drift, unauthorised mutation, unsupported factual claim or fabricated evidence). Explain repair and retest.
- **BLOCKED**: no confirmed mandatory failure but a mandatory gate cannot be verified or executed. Report what is needed; do not call it a pass.
- **PASS**: all applicable mandatory gates verified and passed; no unresolved critical defect. Optional improvements may be listed, not used to force rework.
- A lower editorial score or a different stylistic preference alone is not a mandatory failure unless it violates the contract. No averaging away failed gates.

Report concise evidence first; include exact file/line, commit, route, command or artefact reference for each substantive finding. Distinguish facts, inference and hypotheses. Provide a ranked repair plan, not code changes. If an authorised orchestration contract defines a bounded correction loop, return a repair packet with gate ID, finding ID, candidate SHA, observed/expected, reproduction, affected paths, smallest permitted correction, protected behaviour and retest. The separate implementation phase may repair only within that contract. The auditor remains read-only on every round. Include independent audit limitations, decisions made without owner guidance and what deliberately remained unchanged.

## Stop conditions and token discipline

Locate files once; reuse one compact inventory and one set of baseline comparisons. Read only relevant source sections. Run deterministic checks in batches where safe. Avoid redoing the implementer's entire research when primary evidence is sufficient. For bounded repair loops, re-audit against the original baseline and latest candidate, verify repaired and affected gates, and only reuse unchanged evidence when equivalence is demonstrated. Preserve prior verdicts and report the audit revision separately from evidence-only commits. Verify final evidence-only reconciliation before unconditional PASS. Until reconciliation, mark final integrity pending/BLOCKED. Do not change mandatory criteria or force repairs for optional opportunities. Follow the caller’s shared retry budget. One targeted retry for ambiguous/stale evidence; escalate unresolved critical ambiguity with exact evidence, attempted check and decision needed. Never reduce required coverage to save tokens; stop with BLOCKED rather than claim success. Finish when the verdict is supported and the report is actionable, not when every conceivable optimisation has been proposed.

For a refined owner decision, read the current contract amendment before judging older expectations. Inspect all consumers and inherited defaults before treating a field as redundant. Verify the smallest sufficient solution, shared-caller blast radius, single editorial source where responsibilities coincide, and preservation of legitimate exceptions. Consistent metadata is the default, with explicit reasons for channel differences. Check actual search/social/discovery output and independent branding rather than inferring correctness from configuration.

Audit opportunity quality separately from implementation correctness. A safe implementation and a complete inventory can coexist with a weak discovery report. For significant opportunities verify a meaningful current/alternative comparison, reader and author value, source, downside, confidence, effort and measurable hypothesis. Challenge unsupported blanket retention and global branding assumptions, as well as speculative changes. Check missing assets, publisher discovery and reasons to watch. Accept source-backed hypotheses without analytics when their impact is explicitly unmeasured. Preserve approved decisions and reject findings added solely to raise recommendation counts.

For a content ecosystem, verify SEO-E01–E09 in the [SEO ecosystem contract](../web-quality/references/seo.md#seo-ecosystem-rules). Reconcile route coverage, sample link classification and check real incoming paths. Adjudicate each claimed gap, including stale observations and valid one-way relationships. Recompute score bounds and recall/precision from recorded numerator and denominator, compare hash-bound inputs, and reject any unsupported PASS.
