# Outcome audit — report template

## Verdict

PASS / REJECT / BLOCKED. One sentence explaining the controlling gate. State separately whether observed product quality, factory capability and actual growth are verified. Record scope and explicit exclusions.

## Evidence boundary

- Audit date/time, actual branch, baseline SHA, delivered HEAD, working-tree state, deployed SHA (if verified).
- Approved contract path/version, owner decisions and original evidence sources.
- Auditor model/effort if known; independent session or self-review; access limits.
- Environment and validation boundary: source / generated / rendered / live / analytics.

## Mandatory acceptance matrix

| ID | Requirement | Expected/approved value | Observed result | Evidence (path/line, SHA, URL, command) | Status | Severity if failed |
|---|---|---|---|---|---|---|

Coverage: verified mandatory gates / applicable mandatory gates; separately list failed, blocked and unverified gates. Optional checks are separate. NOT APPLICABLE requires a reason. Never count an unverified gate as passed.

## Iteration history (when an authorised correction loop is active)

| Round | Candidate SHA | Verdict | Mandatory failures / blockers | Repair commits | Retest evidence | Remaining budget |
|---|---|---|---|---|---|---|

For each repair packet record gate/finding ID, observed/expected, reproduction, affected paths, smallest permitted correction, protected fields and retest. Keep earlier verdicts; distinguish candidate revision from later evidence-only commits. On finalisation report any non-evidence changes since the accepted candidate, the measurement cut-off and independence limits. No subjective preference is a mandatory failure unless the contract says so.

## Findings (ordered by severity)

| ID / priority | Confirmed defect, opportunity or hypothesis | Evidence and confidence | Impact / trade-off | Smallest proposed correction and affected paths | Retest / approval |
|---|---|---|---|---|---|

For each critical issue, explain what would falsify it. No changes made by the auditor except explicitly authorised evidence documents; any repairs occur in a separate implementation phase.

## Actual implementation and protected behaviour

- Actual changed paths and commits vs authorised scope; missing/extra changes.
- Output comparison and regression coverage, including negative controls.
- Commands, exit codes, counts, evidence and environment limitations.

## Factory capability

| Skill/rule | Root cause addressed | Actual change and evidence | Validation/held-out result | Remaining gap |
|---|---|---|---|---|

Compare baseline and improved runs only if genuinely comparable; report evaluated outputs and any failed cases. Verify tracked learning and routing. Identify duplication, overfitting and unnecessary new instructions.

## SEO/editorial recommendations (when applicable)

Assess strategic investigation separately from inventory coverage. For each significant opportunity include the current implementation, a justified alternative, comparative judgement, reader/author value, evidence, downside, confidence, effort and a measurable hypothesis. Explain RETAIN and distinguish editorial evidence from unavailable analytics.

| Page/route | Actual title and description | Exact proposed values or RETAIN | Meaning/branding trade-off | Intent and viewing hook | Evidence/confidence | Effort and acceptance | Measurement |
|---|---|---|---|---|---|---|---|

Record actual social values and proposed alternatives when relevant. Separate findings requiring owner approval. Verify inventory coverage and distinguish local/deployed output. No claimed growth without analytics.

## Benchmark integrity

| Field | Reported | Independently verified | Limitation |
|---|---|---|---|

Include exact model, effort, date, task, token types, measurement source/boundaries, implementation vs audit usage, accepted work and rework. Missing data is unavailable, not zero. Report estimated costs only as estimates.

## Handoff

- Highest-value repairs and exact acceptance checks for the next iteration.
- Existing decisions to retain and what deliberately should not change.
- Unverified items, blockers, independent review limitations and decisions made without explicit guidance.
- Actual report/benchmark paths and commit status (if writing/committing was explicitly authorised).
- Confirm whether audit itself changed anything; if so, disclose authorised evidence-only changes separately.

## Strategic capability boundary

Report product preservation, inventory integrity, strategic comparison quality, observed development/held-out behaviour, negative-control rejection and comparable model performance separately. Require final evidence-only reconciliation before unconditional acceptance. Use the [compact discovery format](../../web-quality/references/discovery-report-template.md) for the recommendation register.
