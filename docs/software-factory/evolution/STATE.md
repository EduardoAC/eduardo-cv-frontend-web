# Software Factory evolution delivery state

| Field | Current record |
| --- | --- |
| Seed | 2.0 |
| Slice | D02 library trace contracts and reconciliation |
| Status | D02 locally accepted. Owner PR handoff pending. |
| Baseline | `1ab8ddd7e375e3dcbb10e9c3c1ca72e4a80be4d9`, verified D01c merge in [PR #183](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/183) |
| Branch | `feature/factory-evolution-d02` |
| Product commit and last product push | `c050c0778773571c95a2435df4569706c8e0461a` |
| Latest checkpoint | This evidence commit on the published branch |
| PR | [Owner draft PR form](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/new/feature/factory-evolution-d02) |

D02 adds a private trace contract and deterministic accounting library with a read-only adapter for the existing Codex prompt receipt. The [contract](../../../content/factory/README.md#private-prompt-trace-contract-100) documents scope boundaries, provider semantics, missing coverage and how the current collector and public projection remain compatible.

## Acceptance

**Hard-gate verdict PASS for D02.** The independent engineering review approved tree `85850f665343db0e90116f77ae0a885ba14693fd` after retesting three corrections. The Factory learning review approved the retained fixtures and contract guidance. D02 has a gate-based contract, so the D01 design score does not apply.

| Gate | Evidence |
| --- | --- |
| Correctness | Exact deduplication, exclusive request ownership, recursive inclusive totals, overflow checks and subset lower bounds reproduced independently. |
| Coverage | Same-window nested charges reconcile. Unverified overlap stays separate. Missing counters, request events and cutoffs retain observed subtotals where available. |
| Portability | The generic contract uses Node's standard library. Provider-specific interpretation lives in the Codex adapter. No new dependencies. |
| Safety | Existing capture, public projection, published telemetry, application source and historical receipts are byte-identical. All three existing public data validators passed. |
| Overhead | Private library and test entry points only. No hooks, network calls or model requests were added. |
| Compatibility | Existing v1 adapters and readers retain their formats. The new adapter preserves omitted tool timestamps as unknown. Factory suite 50/50, including eight new deterministic cases. |

Node 24.14.0 type checking, lint and changed-file lint passed. Existing public-data validation passed. Site re-export and rendered review were outside the library-only dependency boundary. No production changes or deployment were made.

## Telemetry and reusable learning

The checkout-bound native collector recorded the prompt start before discovery. The D02 worktree contains source and tests. Private evidence contains native request counters through observed cutoffs and separate reviewer windows through their recorded boundaries. Parent inclusion, trailing usage, approval-service usage and billing are unverified. Existing receipts established the adapter's expected results without additional model requests. Two actual receipts were replayed locally, preserving their published field semantics and tool coverage gaps. No comparable effort or savings estimate is inferred from the D01c and D02 scopes.

The executable fixture suite records the D02 invariants for later changes. Provider-specific assumptions belong in adapters. Runtime ownership and correlation evidence are prerequisites for any new inclusion claim.

## Next action

The owner can open the D02 PR from the link above. Stop after this handoff. D03 awaits a merged D02 PR and explicit authorisation.
