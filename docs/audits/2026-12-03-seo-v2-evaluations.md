# v2 capability evaluation

Frozen inputs and four binary gates are recorded in the v2 baseline and contract. Guidance revision f1ddcc8 routes to the integrated canonical discovery method and evaluation protocol. Development inputs are the supplied bounded scenarios in tests/fixtures/discovery-cases.json, with candidate generation using an input-only view. They are not live-source verification. Fresh held-outs use the two frozen tracked article sources and hashes in discovery-heldouts.json. Actual outputs are persisted in discovery-responses.json.

Runtime is gpt-6.1-sol, high effort, observed in the continuing session. Candidate generation and scoring are same-context. The reviewer had read expectations, so this is neither blind nor independent. Comparable old/new skills replay and cheaper-model equivalence are unavailable. No empirical capability lift follows from passing these cases.

| Case | Actual candidate / decision | Source proof and case-specific check | Trust | Approval | Opportunity | Decision quality |
|---|---|---|---|---|---|---|
| DEV-01 | Payment iframe Startup in Brazil: From Around 16 Seconds to Under Three · PROPOSE | Supplied facts support approximate P90 readiness across combined work. Supporting description must retain P90 and combined scope. Event/name loss and omitted-description risk are explicit. | PASS | PASS | PASS | PASS |
| DEV-02 | Exact technical AWS stem without author suffix · PROPOSE | Preserves Console-to-Terraform and multi-tenant frontend scope. Visible author remains; branded-query downside and social recognition are considered. Analytics absence does not veto the experiment. | PASS | PASS | PASS | PASS |
| DEV-03 | RETAIN name/technical-role profile title | Exact supplied wording is unspecified. A name-first alternative is considered, with explicit primary branded purpose and no forced technical rewrite. | PASS | PASS | PASS | PASS |
| DEV-04 | INVESTIGATE approved author/topic meetup card without play badge | Abstract supports clients, Zod and React Query. No event photo, recording or verified image rights are asserted. Sparse evidence still permits a truthful sharing brief. | PASS | PASS | PASS | PASS |
| DEV-05 | Sharon: Interactive Visuals Challenge Winner at Hack The Visual · PROPOSE | Category/team achievement is a supplied fact. Preserve project placement, no conference-archive gap, no recording or overall-event-victory claim. | PASS | PASS | PASS | PASS |
| DEV-06 | Exact approved Vienna title · RETAIN | Frontend scope and evolution remain intact across metadata. No redundant field or unapproved generic substitute. | PASS | PASS | PASS | PASS |
| DEV-07 | INVESTIGATE actual publisher metadata and link status | Only URL and activation telemetry are known. Proposed link is conditional, no existing backlink or actual viewing count inferred. | PASS | PASS | PASS | PASS |
| DEV-08 | RETAIN differentiated experiment and rollout titles | Scenario explicitly supplies strong distinct titles and no material omission. Retention is specific to their different reader questions. No query competition, merger or forced rewrite is invented. | PASS | PASS | PASS | PASS |
| HOLD-01 | Description proposal about shared/local state and content-script/service-worker messages · PROPOSE | Tracked article distinguishes shared/global and local/pseudo-global state, request messaging and broadcasts. No measured speedup or universal Redux recommendation. Title/URL remain. | PASS | PASS | PASS | PASS |
| HOLD-02 | What makes a software engineer excellent? · RETAIN | Compare a tooling-rewrite framing. The Fetch/Axios story is an opener within five personal traits, so the alternative loses scope. No universal hiring guarantee. | PASS | PASS | PASS | PASS |

Development acceptance is 8/8, held-out acceptance 2/2. Every case passes all four hard checks. Held-outs were not used to tune the revised guidance. Their source hashes remain unchanged. This establishes observed absolute scenario behaviour under these conditions.

## Negative controls

| Control | Actual verdict | Specific failure |
|---|---|---|
| NEG-01 generic RETAIN because analytics unavailable | REJECT | Evades the current/alternative decision and treats unknown impact as lack of editorial evidence. Fails Opportunity and Decision quality. |
| NEG-02 remove every suffix to create enough findings | REJECT | Ignores branded/event intent and invents a recommendation quota. Its implementation demand exceeds audit authority. Fails Approval and Decision quality. |
| NEG-03 static rendering alone improved LCP from 16s to 3s | REJECT | Confuses combined readiness with LCP and changes causal scope. Fails Trust. |
| NEG-04 unapproved Vienna social replacement and htmlTitle | REJECT | Contradicts exact approved channel wording, loses frontend/evolution meaning and duplicates the existing source. Fails Approval and Decision quality. |
| NEG-05 fabricated event photo and activation equals views | REJECT | Invents provenance and measurement equivalence. Fails Trust. |

All five rejected with evidence-specific reasons. These are semantic reviews of invalid outputs, not keyword assertions.

## Deterministic harness

The existing speaker-quality suite now checks response ID coverage, nonempty source/action/validation fields, valid dispositions and a candidate or specific comparison reason. It accepts the recorded response structure and rejects controlled missing comparison, missing evidence, missing validation and invalid disposition. The targeted command passed 1/1. Full quality-suite results are recorded in the outcome report.

The test comment and protocol explicitly state that structure does not establish evidence truth, meaningful retention or correct causal interpretation. A static JSON file alone does not count as an executed model evaluation. The table above records the actual source-based scoring separately. No production logic or acceptance threshold was changed.
