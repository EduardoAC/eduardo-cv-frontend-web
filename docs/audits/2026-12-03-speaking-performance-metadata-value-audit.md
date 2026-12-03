# Speaking performance metadata · incremental outcome and value audit

**Implementation verdict: PASS (M01–M08).** This is a targeted read-only audit of the candidate on `feature/speaker-performance-metadata` against its original main baseline and approved metadata contract. It found no implementation defect and required no correction round. The editorial scores below are structured assessments, not observed search or audience outcomes.

The review used the existing `factory-outcome-audit` method and the project’s web-quality, editorial-identity, speaker-content, frontend-architecture and software-factory guidance. No independent model execution was available. This is a same-context self-review; the exact generated HTML and inventories were re-extracted rather than accepted from implementation summaries.

## Baseline and comparison method

- Original main baseline: `82befba3f6358ecd3090bf2f0e753b96733544f7`. Local `main` and cached `origin/main` resolve to this revision.
- Audited implementation: `18a50b682eb8a3bf753964ca6a617b2a89597239`; evidence-only branch tip at audit start: `69097f5b2428f07c19ad88ffe6dbd474d94f4622`.
- The prior accepted branch tip remains at `c5162d4bff6fbf2a4344bc05952002636f727163`. Its tree is identical to main (`7df40d1938818c2c411bfc12c19c13d3019b6419`); main’s commit is the integration commit titled `feat: Strengthen speaking authority, presentation metadata and strategic discovery intelligence (#158)`. The new branch starts directly at main’s SHA, so it has no stacked-branch dependency. The prior ref was not changed.
- Baseline and candidate speaking inventories each contain 16 entries (hub plus 15 appearances), 1,017 redirect rules, zero errors and zero warnings. A field-by-field comparison found changes only to title, description and their four Open Graph/Twitter copies on Alicante and CityJS. Vienna and the other 13 appearances plus hub are unchanged. Baseline and candidate exports were kept outside the repository at `/private/tmp/speaker-metadata-baseline.json` and `/private/tmp/speaker-metadata-value-audit-final.json`.
- Current generated HTML was independently parsed with entity decoding. HTML title, description, Open Graph title/description and Twitter title/description exactly match the approved values on all three pages. The previous values below come from the frozen baseline export.

Editorial ratings use a 1–5 scale. Weighted points equal `dimension weight × rating ÷ 5`; each presentation is scored out of 100. The previous and current versions use the same rubric: search intent (25), semantic specificity and differentiation (20), motivation to watch or explore (20), personal brand and engineering authority (15), technical accuracy and source fidelity (10), and editorial clarity (10). Ratings are human editorial judgments, not a prediction or measurement of Google performance. Confidence is high for extracted values and source scope, moderate for comparative appeal scores.

## Before and after

### HalfStack Vienna · accepted control

| | Previous metadata | Current metadata |
|---|---|---|
| Title | `Scaling a Payment Frontend: 20 Months of Engineering Evolution` | `Scaling a Payment Frontend: 20 Months of Engineering Evolution` |
| Description | `How our team took a payment iframe from release trains to continuous deployment, tested real journeys, moved shared code into Nx and cut startup time in Brazil.` | `How our team took a payment iframe from release trains to continuous deployment, tested real journeys, moved shared code into Nx and cut startup time in Brazil.` |

The weighted score remains **82/100 → 82/100 (0)**: search intent 4→4 (20→20), specificity 4→4 (16→16), viewing motivation 4→4 (16→16), brand/authority 4→4 (12→12), accuracy 5→5 (10→10), and clarity 4→4 (8→8). The title and description already frame Vienna as the overarching 20-month engineering transformation across delivery, testing, shared-code ownership and startup performance. No per-page metadata changed, so no score was added for the stronger contrast created by its two neighbouring talks. Confidence: high that it is unchanged; moderate for the absolute score.

### React Alicante · critical-path performance

| | Previous metadata | Current metadata |
|---|---|---|
| Title | `Optimising Payment iframe Performance: A Production Case Study — React Alicante 2026 \| Eduardo Aparicio Cárdenes` | `Optimising the Payment Frontend Critical Path: From 16s to Under 3s` |
| Description | `How we reduced payment iframe startup time in Brazil from around 16 seconds to under three by removing blocking work, prefetching data and using build-time rendering.` | `Discover how we reduced P90 payment frontend startup time in Brazil from 16 seconds to under three by eliminating blocking operations, parallelising requests and introducing hybrid static rendering.` |

| Dimension | Before → current | Weighted points | Evidence and reason for change |
|---|---:|---:|---|
| Search intent alignment (25) | 3 → 5 | 15 → 25 | The old title named iframe performance and a case study. The new title names the critical-path problem and quantified outcome; the description adds the Brazil P90 measure. This better matches a performance-engineering reader’s question. |
| Semantic specificity and differentiation (20) | 3 → 5 | 12 → 20 | “Critical path” and “16s to under 3s” distinguish the broader startup work from CityJS’s rendering experiment. The description identifies P90, Brazil and multiple interventions. |
| Motivation to watch or explore (20) | 4 → 5 | 16 → 20 | The old description already gave a strong metric. The new title makes the before/after result immediately scannable, and “Discover how” invites the reader into the engineering choices behind it. |
| Personal brand and engineering authority (15) | 4 → 3 | 12 → 9 | The old title explicitly included the event and Eduardo’s name. The new wording conveys more specific engineering authority but removes those direct title associations. The visible author, event identity and author entity remain on the page. |
| Technical accuracy and source fidelity (10) | 4 → 5 | 8 → 10 | The authored record describes the combined P90 startup improvement in Brazil, from around 16 seconds to under three, through changes to the complete critical path. Slides 16–20 and 24 show blocking-work removal, earlier parent-page fetching and build-time rendering; slide 26 says static generation was one change in a sequence. The new description presents the mechanisms together and does not assign the endpoint to static rendering alone. |
| Editorial clarity (10) | 4 → 5 | 8 → 10 | The title now puts the engineering problem and result first. The description names the metric and location. “P90” and “critical path” are technical terms, appropriate to this talk’s engineering audience. |
| **Total** |  | **71 → 94 / 100 (+23)** |  |

Reader value gained: a prospective viewer can tell that this is about a measurable reduction in customer startup wait and can decide whether the critical-path techniques are relevant. Technical authority gained: the framing makes the metric scope and combined production interventions visible. Potential disadvantage: the event and author no longer appear in the metadata title, and “16s” compresses the source’s “around 16 seconds” into an approved rounded shorthand. Confidence: high on source evidence and output; moderate on the size of score gains.

### CityJS London · Vue rendering architecture

| | Previous metadata | Current metadata |
|---|---|---|
| Title | `Vue.js Web Performance with Hybrid Static Site Generation — CityJS London 2026 \| Eduardo Aparicio Cárdenes` | `Improving Vue SPA Performance with Hybrid Static Site Generation` |
| Description | `Learn how we improved Vue.js rendering performance without rewriting our SPA, using a Vite SSG wrapper, pre-rendered HTML and client-side hydration.` | `How we wrapped an existing Vue SPA with static generation to render the first screen earlier, and measured rendering separately from full cashier readiness.` |

| Dimension | Before → current | Weighted points | Evidence and reason for change |
|---|---:|---:|---|
| Search intent alignment (25) | 4 → 5 | 20 → 25 | The earlier title already served Vue and static-generation intent. The new title directly names Vue SPA performance, retaining the architectural search term while being more natural to the existing-application problem. |
| Semantic specificity and differentiation (20) | 4 → 5 | 16 → 20 | The description moves from a tool-and-mechanism list to the specific first-screen benefit and its boundary: full cashier readiness was measured separately. This separates the experiment from Alicante’s combined startup result. |
| Motivation to watch or explore (20) | 4 → 5 | 16 → 20 | The previous “without rewriting” and implementation details already offered a useful hook. Earlier first-screen rendering plus an explicit readiness caveat makes the practical result and the talk’s measurement question clearer. |
| Personal brand and engineering authority (15) | 4 → 3 | 12 → 9 | As with Alicante, the old metadata title directly included the event and author suffix. The new title uses the approved editorial framing; visible attribution, event identity and author entity remain. |
| Technical accuracy and source fidelity (10) | 4 → 5 | 8 → 10 | The authored results report P90 LCP improving from 3.84s to 2.60s while three-day weighted P90 overall load moved from 6.59s to 6.62s. Slides 20–22 distinguish pre-rendered first-screen output, hydration and overall load. The new description claims earlier rendering and separates it from full readiness; it does not claim an overall-load improvement. |
| Editorial clarity (10) | 4 → 5 | 8 → 10 | The title names Vue SPA and hybrid SSG. The description explains the reader-visible effect and the boundary of that effect without requiring the reader to decode Vite implementation terms. |
| **Total** |  | **80 → 94 / 100 (+14)** |  |

Reader value gained: viewers can distinguish an incremental rendering-architecture experiment from a general Vue performance talk and understand that first-screen rendering is not the same as cashier readiness. Technical authority gained: the copy acknowledges the measured boundary rather than overstating total-load gains. Potential disadvantages: “Vite”, pre-rendered HTML and hydration are no longer named in the metadata, and the title no longer directly names CityJS or Eduardo. Confidence: high on source scope and output; moderate on score changes.

Across all three appearances, the structured editorial subtotal moves from **233/300 to 270/300** (mean **77.7 to 90.0 / 100**, +12.3). This is only the supplied presentation-metadata rubric; it is not a website SEO score or evidence of changed rankings, CTR, visits or recording views.

## Speaking ecosystem impact

The metadata now presents complementary roles: **Vienna** is the long-running engineering transformation; **Alicante** is critical-path performance work with a combined, measurable Brazil P90 outcome; **CityJS** is a specific Vue hybrid-rendering experiment focused on earlier first-screen output. The two edited descriptions clarify the relationship without assigning Alicante’s full startup improvement to CityJS or to static generation alone. This reduces semantic overlap in the title and description layer while preserving the original conference presentation identities.

Removing author/event/year suffixes trades explicit title-level entity terms for clearer editorial topic and outcome language. The generated pages still expose Eduardo’s name and each event visibly; the original conference H1, breadcrumb/event labels, canonical URLs, `CreativeWork` identity, creator entity, citations and recording links remain. A direct event-name or author-name query therefore relies more on those retained page signals than on the title itself. The shared original conference H1/`CreativeWork` naming on Alicante and CityJS is also unchanged by design; this audit credits only the verified metadata distinction.

The historical discovery audit estimated 55/65 (84.6/100) across five of eight categories, with an illustrative 61/65 target. The later matched branch audit assessed 87/100 points and reported a separate 77.0→95.4 per 100 assessed points. Those baselines use different scopes and evidence; neither is recomputed here. Within those broader categories, only talk-level search intent/topicality, content differentiation and source framing, plus the direct title-level author/event association, are affected. Canonicalization, crawlability, links, structured-data shape, performance, accessibility and external reputation were not changed or rescored. See the [historical discovery audit](2026-12-03-speaking-ecosystem-seo-audit.md), [matched outcome audit](2026-12-03-speaking-ecosystem-seo-outcomes.md), and [accepted metadata implementation evidence](2026-12-03-speaking-performance-metadata-acceptance.md).

## Architecture and regression assessment

- **Single source and existing architecture:** Each appearance continues to use `seo.title` and `seo.description` in `content/speaker/appearances.json`. `app/speaker/[slug]/page.tsx` uses the existing metadata builder and a small ID allowlist for standalone titles; the default author-suffix helper remains in place for other talks. The native verifier mirrors the same scoped rule. No `htmlTitle`, redundant title field, builder refactor or global branding change was found.
- **Protected identity and capabilities:** The direct HTML parse confirmed the exact six title/description tags per page (HTML, OG and Twitter), the existing conference H1 and canonical. Baseline inventory fields for schema, event/breadcrumb identity, visible author/event content, recordings, redirects, linked/public paths and other routes are unchanged. The shared metadata builder and default author suffix remain active for unrelated presentations.
- **Fresh focused checks:** With repository-compatible Node 24.14.0, `node scripts/verify-speaker-output.js --json --inventory` reported 15 appearances, 1,017 redirects, zero errors, zero warnings and zero findings. `npm run speaker:validate -- --id react-alicante-2026` and the corresponding `cityjs-london-2026` validation passed. An initial invocation under the shell’s Node 18 failed at the unsupported `RegExp.escape` runtime API; rerunning under Node 24.14.0 resolved the environment mismatch. No repository files were changed by that failed attempt.
- **Reused checks:** The accepted implementation report records a successful build, lint, typecheck and 110/110 speaker tests, including browser/accessibility journeys, both themes and metadata drift controls. Since this audit changed no application code, repeated full suites were not warranted. The changes affect `<head>` metadata only; prior rendered-body evidence remains applicable.
- **Regression isolation:** Against the frozen generated inventory, only `title`, `description` and four social copies changed on Alicante and CityJS. Vienna and all other appearances and the hub are unchanged. The branch diff contains the two approved metadata records, the scoped metadata caller, native verifier support and focused fixture/tests, plus acceptance/report/benchmark evidence. The pre-existing untracked `seo-factory-v2/` owner material remains untouched.
- **Reusable learning:** The implementation’s tracked fixture already locks all three approved metadata pairs and rejects title-suffix drift while protecting the default author suffix on an unrelated talk. Existing tracked skills cover source fidelity, approval precedence, technical differentiation and minimal metadata architecture. This audit produced no new general rule; no skill or acceptance-criteria file was changed.

## Mandatory acceptance matrix

| Gate | Verdict | Audit evidence |
|---|---|---|
| M01 Exact titles | **PASS** | Independent entity-decoded HTML extraction matched the approved titles in HTML, `og:title` and `twitter:title` for Vienna, Alicante and CityJS. No suffix or wording drift. |
| M02 Exact descriptions | **PASS** | HTML description, `og:description` and `twitter:description` matched all three exact contract strings. Authored records and source slides support the described scope. |
| M03 Single source | **PASS** | Existing `seo.title`/`seo.description` fields remain authoritative. No `htmlTitle`, duplicate application fields or unnecessary abstraction; suffix behavior is scoped and the general capability remains. |
| M04 Differentiation | **PASS** | Vienna’s 20-month journey, Alicante’s combined Brazil P90 startup outcome and CityJS’s separate Vue rendering experiment remain distinct. The CityJS source explicitly separates improved LCP from unchanged overall-load results. |
| M05 Protected functionality | **PASS** | Original H1s, canonicals, event/author identity, structured data, recordings, slide/public paths, redirects, links and other inventory fields match baseline. Existing full interaction/accessibility evidence was reused; fresh body identity checks passed. |
| M06 Regression isolation and branch scope | **PASS** | The branch starts from main `82befba3…`; the accepted prior feature tree is already integrated into main and its ref remains unchanged. Full inventory diff shows only the two approved pages and six metadata values per page, plus necessary support and evidence. |
| M07 Reusable learning | **PASS** | The tracked focused acceptance fixture and existing project skills provide reusable coverage. No duplicate general guidance was warranted. |
| M08 Verified outcome | **PASS** | Distinct same-context read-only audit, exact output re-extraction, full gate matrix, zero repair rounds, separate incremental benchmark, and evidence-only report/benchmark commits completed. All unavailable usage fields are explicitly marked unavailable; no efficiency claim is inferred. |

No implementation gate failed; no repair packet or corrective re-audit was needed. M08 is satisfied by recording the requested benchmark honestly: the original contract says to record unavailable usage where the session cannot expose it. The missing counters remain a measurement limitation, not a substitute pass on product correctness.

## Commits, efficiency and limitations

Relevant implementation commits are `c8d0ba3` (freeze contract and baseline), `3607a9c` (Alicante), `18a50b6` (CityJS) and `69097f5` (implementation outcome evidence). The separate audit benchmark was committed as `a6740d0`; this audit report is committed independently.

The new [incremental audit benchmark](../software-factory/benchmarks/token-usage.md) records the available execution context and all unavailable counters. The session did not expose a reliable served-model variant, reasoning effort, input/cache/output/reasoning/total counts, task-level call count or elapsed time. They are marked unavailable, not zero or estimated. The inventory, contract, skills, harness and prior reports kept this review to changed metadata and protected outputs; that is a process observation, not measured causal savings. The implementation and audit tasks have different scope, and no token-efficiency comparison is valid.

**Remaining limitation:** no Search Console query/ranking/CTR evidence, traffic attribution or recording-view change was measured. No production deployment or CDN behavior was investigated. This audit establishes the exact local outcome and editorial assessment only.
