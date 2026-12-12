# Software factory token benchmarks

Append one measured entry per completed task. Record the provider accounting boundary, verified work and unavailable counters alongside each entry.

## 2026-12-03 · Speaking ecosystem SEO and professional authority

| Field | Value |
|---|---|
| Branch | `feature/speaker-seo-authority-and-discoverability` |
| Factory version | `6b91a13` |
| Model | `gpt-6.2-sol` |
| Reasoning effort | `xhigh` |
| Input tokens | 33,944,619 |
| Cached input tokens | 33,713,792 (included in input) |
| Output tokens | 74,150 |
| Reasoning output tokens | 24,338 (included in output) |
| Total tokens | 34,018,769 |
| Derived uncached input | 230,827 |
| Model switches and delivery sessions | 0 recorded switches, one primary delivery session |
| Execution time | 32 min 58 s from session start to latest recorded usage event |
| Tool invocations | 200 primary-session function calls, including custom tool calls. Parallel work inside a tool call and shell subprocesses are outside this count. |
| Completed improvement checks | 11 covering identity and P1/P2. Eight changed runtime content or behaviour. The other three verified existing navigation or recording behaviour, or added lab measurement. |
| Implementation commits | Nine application/content commits, including one backlink correction. Performance, factory and audit commits are counted separately. |
| Blocked production improvement | One Cloudflare edge recovery requiring release authorisation. |
| Tests and quality outcome | 98/98 final checks passed. Build, lint and typecheck passed. The export checked 15 appearances and 1,017 rules with zero errors or warnings. All 24 protected captures matched. Verified link coverage rose 12/13 to 13/13 and Vienna return paths rose 4/6 to 6/6. |
| Measurement source | Codex primary-session usage events and repository acceptance output. |
| Measurement coverage | From task start through discovery, implementation, validation, review, factory guidance, regression coverage and the final acceptance replay, up to the last available token event before this record. |
| Limitations | The benchmark write, its commit, subsequent Git checks and final response lie outside the snapshot. Approval-review model usage and disjoint phase-level totals were unavailable in the primary-session counters. One delivery session performed the editorial review. |

The provider recorded 3,092,615 tokens per completed improvement check and 3,779,863 per application/content commit. These ratios include cached context and the whole measured delivery, including tests and reporting. The main rework came from checking generated backlinks after inspecting the source, which removed four draft duplicate links, and restoring the backlink for a labelled reference exposed by the holistic review. Separate rework and phase token totals are unavailable.

Future runs can start with one compact exported inventory, inspect both ends of affected links, and reuse the captured baseline and focused CLI fixtures before the full gate. Keep repeated build output private and surface summaries and errors. These choices reduce repeated inspection opportunities; this single observation provides the comparison point for a subsequent measured run. [Final validation and outcome](../../audits/2026-12-03-speaking-ecosystem-seo-outcomes.md#final-validation-replay)

## 2026-12-03 · Targeted speaking engineering authority and metadata

| Field | Value |
|---|---|
| Branch | `feature/speaker-engineering-authority-and-metadata` |
| Factory version | `b90d70f` |
| Model | `gpt-6.2-sol` in the primary session and both editorial replay sessions |
| Reasoning effort | `xhigh` in all three measured sessions |
| Input tokens | 10,775,227 |
| Cached input tokens | 10,595,328 (included in input) |
| Output tokens | 50,247 |
| Reasoning output tokens | 17,661 (included in output) |
| Total tokens | 10,825,474 |
| Derived uncached input | 179,899 |
| Model switches and sessions | Zero recorded switches. Primary delivery 10,655,166 tokens. Revised-guidance replay 99,614. Original-guidance replay 70,694. |
| Execution time | 22 min 53 s from primary session start to the last measured usage event at 08:59:32.242 GMT. The two replay sessions ran within that interval. |
| Tool invocations | 87 recorded calls across the three sessions, including 82 in the primary session. A wrapper call can contain parallel operations or shell subprocesses. |
| Completed improvements | Two implementation work packages. Vienna narrative and relationships, and differentiated metadata across seven audited presentations. |
| Implementation commits | Two application content commits, `bfbe607` and `ee5f106`. The outcome, guidance and harness commits are counted separately. |
| Tests and quality outcome | 104/104 final tests passed. Build, lint and typecheck passed. The export verified 15 appearances and 1,017 rules with zero errors or warnings. All 36 protected captures matched. One justified specialist relationship was added, and four titles and six descriptions changed across the seven pages. |
| Rework | The first browser baseline was repeated with approval for loopback access. The inventory assertion reproduced the missing field before the harness fix. |
| Measurement source | Latest cumulative Codex Desktop rollout usage event for each measured session, with tool call counts through the same event. Quality evidence comes from the native export and test output. |
| Measurement coverage | The primary session began at 08:36:38.857 GMT. Coverage includes discovery, supplied audit review, source verification, implementation, testing, outcome reporting, factory guidance, the harness and the final acceptance replay. Two isolated editorial sessions are counted once each. |
| Limitations | The benchmark write, its commit, subsequent branch review and final response fall after the snapshot. Approval-review usage could not be attributed to this delivery. Disjoint phase and rework token totals are unavailable. |

The prior broad speaking delivery recorded 34,018,769 primary-session tokens. This primary session recorded 10,655,166, 68.7% lower, with a narrower scope, supplied targeted context and an established native gate. The provider recorded 5,412,737 tokens per implementation work package and the same per application content commit in this run, including both replay sessions and shared delivery work. The prior entry used 11 completed checks and nine application content commits. The differently scoped denominators limit the comparison. The revised guidance replay used more tokens than the original-guidance replay in this pair. Different evaluators and response lengths limit the inference.

For the next targeted review, reuse one export inventory for the H1, search and social comparison, record a source cue and reader question per candidate, and replay the closest fixture before the full browser suite. Compare ordinary and fresh-query public requests when the delivered metadata differs from the reviewed export. [Outcome and factory replay](../../audits/2026-12-03-speaking-targeted-seo-outcomes.md)

## 2026-12-03 · seo-verified-2026-12-03

| Field | Value |
|---|---|
| Task and status | Verified SEO factory iteration · PASS |
| Branch | feature/speaker-engineering-authority-and-metadata |
| Original baseline | 1b7436b3873c4b62a59f1b7423d7c1fc03876d29 |
| Accepted candidate | 8268592, PASS at 10/10 mandatory gates; later commits must contain evidence only |
| Checks and rework | Build/lint/typecheck passed. Final re-audit 113/113 tests and 24 protected captures passed. Round 0 REJECT for one held-out evidence error, corrected in round 1 with two fresh cases. Owner refinement superseded the separate social-title approval. |
| Latest measured evidence revision | 9746fb13c006be3e6c8c335982d3e8b089d5a763 |
| Model / reasoning | gpt-6.1-sol / high, observed in turn telemetry |
| Input | 8,397,242 |
| Cached input | 8,165,888, included in input |
| Output | 27,431 |
| Reasoning | 3,055, included in output |
| Total | 8,424,673 |
| Calls / elapsed | 36 recorded primary tool calls / 784.8 seconds |
| Boundary | Prior usage event 2026-12-03T09:01:51.144Z through 2026-12-03T09:27:10.172Z; subtract all 11,802,259 earlier tokens |
| Measurement | Cumulative Codex usage-event differences from the same primary rollout; no additional paid sessions |
| Verified work | Consistent approved Vienna metadata title, minimal caller branding, unused task-specific override removed, skills/auditor integration, eight negative controls, eight design cases and two fresh held-outs, 16-page discovery report |
| Limitations | Phase boundaries follow available usage events, with combined validation/discovery in initial execution. Guardian usage unavailable. Current benchmark write, final commit and response lie after cutoff. No comparable model/effort baseline, monetary cost or efficiency gain claimed. |

| Non-overlapping phase | Total tokens | Cutoff |
|---|---:|---|
| initial-execution-validation-discovery | 4,287,644 | 2026-12-03T09:20:43.968Z |
| outcome-audit-round-0 | 463,420 | 2026-12-03T09:21:27.542Z |
| repair-round-1 | 469,329 | 2026-12-03T09:22:21.903Z |
| owner-refinement-implementation-validation | 1,948,225 | 2026-12-03T09:25:11.599Z |
| outcome-reaudit-and-reporting | 1,256,055 | 2026-12-03T09:27:10.172Z |

Initial execution encountered protected skill-file write restrictions and a patch context failure. These were tooling corrections before a working guidance candidate. The later F01 source-evidence correction is recorded separately. The supplied audit skill was committed before the guidance commit because the protected write failed. The acceptance thresholds stayed fixed, and the later explicit owner refinement amended the title/channel requirements before re-audit. Quality and repair verdicts are recorded in the outcome report.

## 2026-12-03 · discovery-intelligence-2026-12-03

| Field | Value |
|---|---|
| Task | Refine discovery intelligence while preserving accepted product |
| Branch | feature/speaker-engineering-authority-and-metadata |
| Accepted product baseline | b9f7e0e0394f2b63ca882d94246dfc49405231a1 |
| Audited discovery candidate | d4bf257 · PASS at six of six gates |
| Factory/evidence revisions | 5b03559 guidance and evaluations; d4bf257 opportunities; 60b6f76 outcome audit |
| Model / reasoning | gpt-6.1-sol / high, observed in turn telemetry |
| Input tokens | 2,811,651 |
| Cached input tokens | 2,786,048, included in input |
| Output tokens | 15,932 |
| Reasoning tokens | 2,512, included in output |
| Incremental total | 2,827,583 |
| Measurement source | Differences between cumulative Codex primary-session usage events |
| Boundary | 2026-12-03T09:28:20.012Z through 2026-12-03T10:39:22.681Z; subtract all 21,001,200 prior tokens |
| Calls / elapsed | 10 primary tool calls / 463.9 seconds since this user request |
| Verified outcomes | Six existing skill/reference refinements, six source-based design evaluations, hub plus 15 descendants and six recordings reviewed, seven concrete examples investigated, strategic report and separate self-review |
| Checks | Product diff empty; native export passes with zero errors/warnings; 16 metadata records unchanged and report fields matched; three missing-image findings verified; tracked skill/reference resolution passed |
| Rework | One environment recovery from unsupported default Node 18 to required Node 24.14.0. No mandatory audit repair. One carried-forward corrective round remains unused. |
| Coverage and limits | Entire iteration through source investigation, guidance, evaluation, report and separate outcome pass. Disjoint phase counters unavailable. Guardian usage unavailable. No additional paid model session or comparable before/after model evaluation. |
| Cutoff exclusions | Benchmark write, its commit, final Git reconciliation and response occur after the snapshot |
| Efficiency interpretation | No cost-per-outcome or model-efficiency improvement inferred from this differently scoped iteration. Monetary cost unavailable. |

Source confidence and impact confidence are reported separately. Missing analytics does not prevent a source-backed discovery hypothesis. The evaluation is same-context and has no independent capability-lift claim. [Opportunity report](../../audits/2026-12-03-speaking-discovery-opportunities.md) · [Outcome audit](../../audits/2026-12-03-discovery-intelligence-outcome.md)

## 2026-12-03 · seo-factory-v2-2026-12-03

| Field | Value |
|---|---|
| Task / verdict | Strategic discovery intelligence integration · PASS at eight mandatory gates after evidence-only reconciliation |
| Branch | feature/speaker-engineering-authority-and-metadata |
| Protected baseline | 18cd0c0cb7a8b3f2cbd9641cf1a0ce745dd25590 |
| Audited candidate | fc3c1e9 |
| Implementation/evidence revisions | f1ddcc8 skills; 3436c75 fixtures/harness; fc3c1e9 discovery/snapshot. Final evidence commit is identified in the final response. |
| Model / effort | gpt-6.1-sol / high, observed in primary turn context |
| Input tokens | 4,185,102 |
| Cached input tokens | 4,163,712, included in input |
| Output tokens | 17,117 |
| Reasoning tokens | 3,027, included in output |
| Incremental total | 4,202,219 |
| Measurement | Cumulative primary-session Codex usage-event differences; 24,433,089 previous tokens subtracted |
| Boundary | 2026-12-03T10:40:21.139Z through 2026-12-03T10:52:48.054Z |
| Calls / elapsed | 13 primary tool calls / 438.4 seconds since this request |
| Initial integration/evaluation/discovery phase | 3,526,297 tokens through 2026-12-03T10:51:17.928Z |
| Separate outcome audit/reporting phase | 675,922 tokens after that boundary through the final snapshot |
| Tests and scenarios | Quality suite 78/78, targeted audit replay passes. Development 8/8 and fresh held-outs 2/2 under four hard checks; five semantic negative controls rejected. Native export 15 appearances and 1,017 redirect rules, zero errors/warnings. |
| Accepted outcome coverage | Protected output and all 16 records matched. Eight mandatory gates accepted with final reconciliation. No production mutation. |
| Rework | No confirmed mandatory failure or corrective round. One targeted fresh-query retry diagnosed mixed production responses. |
| Source / coverage | Session usage events cover discovery, integration, evaluation, source/public checks, fresh audit and outcome reporting. Phase partitions follow available usage events, not precise tool CPU time. |
| Limits | Current benchmark write, final evidence commit, reconciliation and final response occur after the cutoff. Guardian usage and finer-grained phase totals unavailable. No paid extra sessions, old/new model replay, cheaper-model equivalence or monetary-cost estimate. |

Phases are non-overlapping and sum to the incremental total. Cached input and reasoning are subsets, not extra costs added to the token total. Same-context scenario success establishes absolute observed behaviour and does not establish independent generalisation, organic growth or model efficiency. The prior iteration differs in scope and acceptance fixtures, so raw totals are not an efficiency benchmark. A future owner-authorised cheaper-model experiment should reuse the frozen inputs/rubric and compare accepted outcomes, false RETAIN, unsupported changes, first-pass acceptance, failed gates and rework tokens.

[Outcome audit](../../audits/2026-12-03-seo-v2-outcome.md) · [Capability evidence](../../audits/2026-12-03-seo-v2-evaluations.md) · [Discovery report](../../audits/2026-12-03-seo-v2-discovery.md)

## 2026-12-03 · speaker-performance-metadata-2026-12-03

| Field | Value |
|---|---|
| Task / verdict | Approved speaking performance metadata · BLOCKED at M08 because per-task usage telemetry is unavailable; product output gates M01–M07 pass. |
| Branch | `feature/speaker-performance-metadata` |
| Protected baseline | `82befba3f6358ecd3090bf2f0e753b96733544f7` |
| Audited implementation candidate | `18a50b682eb8a3bf753964ca6a617b2a89597239` |
| Implementation revisions | `c8d0ba3` acceptance freeze; `3607a9c` Alicante; `18a50b6` CityJS. Evidence-only report and benchmark commits are after the cutoff. |
| Model / effort | GPT-6-based Codex per session context; exact served model and reasoning effort unavailable. No model-selection control or additional agent session was available. |
| Input tokens | Unavailable; not zero. No per-session usage events were exposed. |
| Cached input tokens | Unavailable; subset of input and not added separately. |
| Uncached input tokens | Unavailable. |
| Output tokens | Unavailable. |
| Reasoning tokens | Unavailable; subset semantics cannot be reconciled without source telemetry. |
| Incremental total | Unavailable; no estimate or efficiency claim. |
| Measurement source | Session tool set exposed no primary-session token events or reliable per-task usage counter. Transcript reconstruction cannot provide exact token accounting. |
| Boundary | This user's implementation request through 2026-12-03T11:44:02Z; exact start time was not captured. Benchmark/report commits, final reconciliation and response occur after cutoff. |
| Calls / elapsed | Unavailable from a reliable primary-session meter; not inferred from visible tool calls. |
| Phase counts | Unavailable. |
| Checks and outcomes | Node 24.14.0; native export 15 appearances and 1,017 redirects with 0 errors/warnings; independent HTML title/description extraction exact; 16-entry inventory changed only in the six approved metadata fields on Alicante and CityJS; speaker suite 110/110; lint and typecheck pass. |
| Rework | 0 product correction rounds. Browser tests initially hit sandbox loopback `EPERM`, then the full suite passed when rerun with local-server access. Type generation's tracked route-reference change was restored to baseline. |
| Efficiency interpretation | The requested reduction in reasoning effort or tokens is not measurable here. No cost-per-outcome or model-efficiency improvement is claimed; comparable usage telemetry is required. |

This entry preserves the requested incremental benchmark boundary and explicitly records the unavailable counters. It does not treat missing telemetry as zero or compare incomparable prior iterations.

## 2026-12-03 · speaker-performance-metadata-value-audit

| Field | Value |
|---|---|
| Task / verdict | Targeted metadata value and outcome audit · PASS at M01–M08; editorial assessment recorded separately. |
| Branch | `feature/speaker-performance-metadata` |
| Original main baseline | `82befba3f6358ecd3090bf2f0e753b96733544f7` |
| Audited implementation candidate | `18a50b682eb8a3bf753964ca6a617b2a89597239`; evidence-only branch tip at audit start: `69097f5b2428f07c19ad88ffe6dbd474d94f4622`. |
| Model / effort | GPT-6-based Codex per execution context; served variant and reasoning effort unavailable. No separate model execution was available; this is a same-context read-only review. |
| Input tokens | Unavailable; not zero. The session exposed no primary-session token events. |
| Cached input tokens | Unavailable; would be a subset of input, not an additional total. |
| Uncached input tokens | Unavailable. |
| Output tokens | Unavailable. |
| Reasoning tokens | Unavailable; no per-session accounting source was exposed. |
| Incremental total | Unavailable; no estimate or efficiency claim. |
| Measurement source | Available tool metadata did not expose task-level token or reasoning counters. Transcript reconstruction was not used as token accounting. |
| Boundary | Audit verification complete through `2026-12-03T12:01:50Z`; exact audit start time is unavailable. Artifact commits and final reconciliation follow this evidence snapshot. |
| Tool calls / elapsed | Unavailable from a reliable task-level meter; not inferred from the visible transcript. |
| Checks | Reused the frozen baseline and prior full validation evidence. Fresh generated HTML parse matched all 18 title/description channels; current export verifier reported 15 appearances, 1,017 redirects, 0 errors/warnings; both changed appearance validators passed under Node 24.14.0. |
| Rework | No product corrections or re-audit rounds. One audit retry used the shell-default Node 18 and stopped at the runtime API mismatch; the same targeted checks passed with the repository-compatible Node 24.14.0. |
| Efficiency interpretation | The frozen inventory, acceptance contract, focused harness, project skills and prior audits bounded this review to the two changed presentations and preserved-value checks. This is a process observation, not evidence of causal token savings; incomparable task scope and unavailable usage counters prevent a measured efficiency claim. |
| Report | `docs/audits/2026-12-03-speaking-performance-metadata-value-audit.md` |

Missing counters are explicitly unavailable rather than recorded as zero. The benchmark requirement is met as a transparent incremental entry; it supports no claim about rankings, traffic, click-through rate, recording views, or reduced model cost.

## 2026-12-05 · Software Factory Showcase v1.0.0

| Measure | Observed evidence |
|---|---|
| Task class | Static project page, telemetry adapter, offline analytics and evidence review |
| Baseline | `c6e7b59b6491d9f7cc81c710b27d96647cbfc3fc` from local `origin/main` |
| Primary rollout | 6,143,781 total through 06:09:02.568 UTC. 6,072,486 input, including 5,788,160 cached and 284,326 uncached. 71,295 output, including 25,130 reasoning. |
| Interrupted prompt | Runtime reported gpt-6-luna at medium effort. Its last sampled cumulative count was 3,170,108 through 06:03:45.673 UTC. |
| Reissued prompt | Runtime reported gpt-6.2-sol at medium effort. Through the primary cutoff the delta was 2,973,673 total, including 2,963,659 input (2,819,200 cached and 144,459 uncached) and 10,014 output (348 reasoning). No model override was requested by the orchestrator. |
| Engineering reviewer | gpt-6.2-sol at medium effort. 2,786,978 total across initial review and corrective review through 06:09:28.494 UTC. 2,782,476 input, including 2,750,720 cached and 31,756 uncached. 4,502 output, including 112 reasoning. |
| Measurement boundary | Provider cumulative snapshots from the respective primary and reviewer rollouts. Keep the streams separate until inclusion semantics can be reconciled. Work after the recorded cutoffs, individual failed-tool attribution and approval review counters are unavailable here. |
| Quality evidence | Production export and lint completed. Five telemetry tests, five SEO tests, five service worker/redirect tests and 36 factory policy tests passed. Native SEO export reported zero findings. Automated main-content accessibility checks passed at six theme and viewport combinations after the keyboard focus repair. |
| Cost and configuration | Billed cost, rate estimate and credits unavailable. Prior speaking work is a historical observation with different scope. There is no matched quality-equivalent comparison or measured saving. |

The engineering reviewer reproduced mismatched CLI and browser input validation and cumulative-cost inflation. The adapter now embeds the same validator in both contexts and withholds cumulative costs whose semantics are unspecified. Keep any future offline import control bound to the same versioned validator as the generator. The malformed-value browser replay and fixture-only accounting cases retain this behaviour without importing live run records.

Additional independent review boundaries for the same delivery:

| Role | UTC cutoff | Model / effort | Input (cached / uncached) | Output (reasoning subset) | Total |
|---|---|---|---:|---:|---:|
| Editorial | 06:10:39.032 | gpt-6.2-sol / medium | 491,535 (478,720 / 12,815) | 703 (19) | 492,238 |
| Design | 06:12:19.751 | gpt-6.2-sol / medium | 1,514,203 (1,467,904 / 46,299) | 1,597 (73) | 1,515,800 |

The editorial reviewer matched 14 supplied copy checks, then identified claims that would become stale when real data arrived. The design reviewer found that an empty table hid headers on mobile and observed one sandbox-blocked browser launch. The repaired page uses projection-aware evidence, presents the no-data message without a table, and passed a final six-viewport-and-theme browser replay. The telemetry test suite subsequently added a sixth case for cumulative counter resets and cost withholding.

The SEO reviewer approved S09 for the frozen local export. Its gpt-6.2-sol medium snapshot through 06:13:22.659 UTC was 334,968 total, with 333,904 input (329,728 cached and 4,176 uncached) and 1,064 output (zero reasoning).

A later primary snapshot through 06:13:14.723 UTC recorded 9,961,503 total across both owner prompts, with 9,882,201 input (9,584,384 cached and 297,817 uncached) and 79,302 output (26,344 reasoning). The reissued prompt accounts for 6,791,395 of that primary total at this cutoff. Review totals retain their separate measurement boundaries.

The factory learning reviewer recorded 348,248 total at 06:14:25.391 UTC on gpt-6.2-sol at medium effort. Input was 347,534, including 336,896 cached and 10,638 uncached. Output was 714 with zero reasoning. The review identified a gap between the tracked CLI tests and the browser replay. The added deterministic test runs the validator embedded in the generated report against malformed values. A naturally scheduled repeat of the same class, frozen rubric, harness and cache state can establish the next comparable observation without allocating a separate paid trial.

## 2026-12-05 · Showcase follow-up

The previous reissued execution reconciles to 56 unique provider responses through the reported boundary: 8,648,544 total, including 8,627,126 input (8,461,696 cached and 165,430 uncached) and 21,418 output (2,024 reasoning). First response input was 131,263, last and maximum 171,807. The repeated billing of a large effective input per response explains the cumulative volume. It does not identify which instructions were included in each response. Within the same time window there were 53 tool calls, one exact repeated call and 59,995 serialised bytes across 53 tool results. These byte and call measures are context exposure proxies, not provider token attribution.

The previous engineering and design review streams were 4,302,778 of 5,478,232 reported reviewer tokens (78.5%). Their amounts remain separate from the primary counter. Available primary events do not attribute usage to inherited conversation, individual skill reads, repeated file calls with changed arguments, compression, or repairs. Full original reviewer event identities, approval service counters, cost and credit fields, and explicit cross-stream inclusion semantics were not established. These gaps prevent a verified grand total and causal cost comparison.

Progressively load references, give each reviewer a compact frozen contract in a fresh context, reuse unchanged artefacts and re-review affected gates after corrections. On naturally scheduled equivalent work, compare first/peak response input, response count, end-to-end observed usage, first-pass verdict and repair count under the same rubric. Preserve all required reviewer coverage. Do not attribute a future saving to a single change without a matched design that isolates it.

### Follow-up run boundary and local acceptance

The primary follow-up recorded 7,105,564 total through 06:27:22.878 UTC. Across 35 provider responses, input was 7,088,118 (7,046,144 cached and 41,974 uncached) and output was 17,446 (2,518 reasoning). The single turn reconciled exactly at the cutoff. The runtime reported gpt-6.2-sol at medium effort. This boundary includes the work leading to the accounting fixture correction and earlier failed test. It excludes later closeout.

The independent reviewer used 1,258,079 observed tokens over three passes through 06:26:59.767 UTC. Input was 1,251,717 (1,174,016 cached and 77,701 uncached), and output was 6,362 (296 reasoning). Keep these streams separate. A full billing aggregate and isolated phase usage are unavailable. The independent audit approved the final skill-accounting correction and remained blocked on all-role coverage and cross-stream inclusion semantics.

Local export and verification passed with 103 HTML files, 7,500 anchors and zero native SEO findings. Six responsive captures matched the previous accepted baseline pixel for pixel with zero main-region Axe violations. Three fresh loopback mobile samples measured 48–68 ms LCP, zero layout shift and 303,865 transfer bytes each. The report also passed offline import and period filtering. The fixture-only acceptance replay passed 12 tests. No comparable real learning return has been established.

The follow-up's retained native capture reports first-response input of 175,147 and peak input of 218,680 for the primary window. It reports 21 reviewer responses through the separate reviewer cutoff. Reviewer response-level input bounds are unavailable.

## 2026-12-05 · Showcase historical evidence and context maintenance

The primary window starts after 06:37:40.461 UTC. The native turn reports `gpt-6.2-sol` at medium effort. Its response sum reconciles to the turn counter after 565.5 elapsed seconds. The scoped outcome reviewer used the registered factory-learning role (`gpt-6.2-sol`, medium) and reported one later cumulative capture that supersedes its initial sample.

| Stream | UTC cutoff | Responses | Tool calls | First input | Peak input | Input | Cached input | Uncached input | Output | Reasoning subset | Total |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Primary rollout | 2026-12-05T06:47:05.988Z | 53 | 52 | 23,824 | 115,235 | 4,688,396 | 4,586,880 | 101,516 | 23,672 | 4,774 | 4,712,068 |
| Independent outcome reviewer | 2026-12-05T06:45:40.662Z | 17 | 16 | 21,659 | 81,203 | 1,052,108 | 973,056 | 79,052 | 6,882 | 1,268 | 1,058,990 |

This iteration is factory maintenance. The primary window covers the import, guidance, validation, failed default-runtime and build attempts, correction and release checks. The reviewer window covers the original review and targeted correction. One demonstrated defect made missing input look measured. The corrected counters and negative controls passed independent re-review. Subtask token allocation to guidance, repair and validation is unavailable, as are approval-service usage, cross-stream billing inclusion, bill, credits and causal attribution to individual context controls. The receipt, its commit and final checks fall after this sample. No matched repeat or positive learning return was measured.

Candidate `0ffce31` added nine historical task observations, kept the public empty state, and passed the 14 telemetry tests, 36 factory policy tests, independent corrective review, and offline Chromium smoke. Local lint, app and worker type checks, static export, 111 Speaking tests, four Mentoring release tests, five service-worker tests and five SEO tests passed. Native SEO reported zero findings across 103 pages. The local export reused the exact cached Inter font files after the remote fetch failed. The local Wrangler check used the installed binary's supported compatibility date. Prior visual, accessibility and performance captures remain applicable to the unchanged public inputs.

## 2026-12-12 · Search-intent SEO migration

Experiment `search-intent-seo-2026-12-12` starts from main `c175e68`. See the [migration and reconciliation record](search-intent-seo-2026-12-12.md) and the experiment in the [allowlisted analytics snapshot](../../../content/factory/telemetry-v1.0.0.json).

The experiment reports native response windows separately by stream. Inclusive billing and parent/child boundaries are unresolved. The reconciled planning inventory covers ten ChatGPT turns by content and timestamp. Native planning tokens and billed or API-equivalent cost are unavailable. Period filters describe observed windows. The latest capture excludes its own reporting tail.
