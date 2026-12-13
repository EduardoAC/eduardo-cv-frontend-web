# Software Factory evolution delivery state

| Field | Current record |
| --- | --- |
| Seed | 2.0 |
| Slice | D05 tool attribution |
| Status | D05 accepted. Owner PR handoff pending. |
| Baseline | `e51467adbc55efc167c4db3bd2d9f62359ce3516`, verified D04 merge in [PR #186](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/186) |
| Branch | `feature/factory-evolution-d05` |
| Product commit and last product push | `6d4e3e1f55fd3280350ff9c47edde81b6263b0a6` |
| Latest checkpoint | This evidence commit on the published branch |
| PR | [Owner draft PR form](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/new/feature/factory-evolution-d05) |

D05 adds private tool observations under the existing agent trace. Each invocation is identified within its native prompt or reviewer turn. Reported duration and recorded payload footprint are explicit measurements. Verified parent, retry, resource, external charge and canonical request evidence can augment an exact invocation.

## Acceptance

- **Hard gates PASS.** Independent engineering and Factory learning reviewers approved the frozen product. The native Factory suite passed 64/64, including five D05 tool cases. Lint, type checking and the three existing public data validators passed.
- The genuine native replay recovered 51 owner and 55 reviewer tool invocations, including seven failures. It verified 101 canonical requests against the unchanged D03 usage and D04 skill evidence. Exact replay retained one private trace revision. The native sample supplied zero direct external charge receipts.
- Correctness and coverage were tested for nested and parallel tools, failure and retry evidence, zero and missing counters, shared and conflicting request links, and duplicate charges. Raw arguments, results, paths and native IDs are absent from the overlay.
- The implementation uses Node's standard library and the existing capture hooks. The evidence covers the configured macOS checkout. The selected projection replay measured a median of 1.1 ms across five local executions after native parsing. This excludes collector I/O and provider runtime. No additional hooks, model requests or dependencies were added.
- Existing receipt formats, native request totals, hook definitions, D04 skill evidence, public telemetry and historical data were preserved. No rendered routes were affected.

## Telemetry and reusable learning

Native capture recorded prompt start before discovery. Private reviewer and root windows retain their measured cutoffs. Parent inclusion, billing and trailing usage remain unverified.

Reconcile lifecycle facts across replayed starts and terminal records. Reject conflicting or reversed observations. Complete coverage requires an evidenced terminal window before recording zero direct requests. A tool completion supplies lifecycle and selected recorded payload data. Tool ownership and model argument or result context require separate evidence. Neither overlapping activity nor an adjacent response establishes an allocation. The existing Factory runner and README capture these controls for later use.

## Next action

The owner can open the D05 PR from the link above. D06 awaits a merged D05 PR and explicit authorisation.
