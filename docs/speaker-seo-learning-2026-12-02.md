# Semantic SEO delivery retrospective — 2 December 2026

## Transfer evaluation inputs

Frozen against `bae27d7` before editing the guidance. For each case, assess a name and a path decision from the same evidence in both passes. Use the existing six ratings and weights. Judge scope, distinct reader intent and source fidelity. Track unsupported claims, unjustified moves, further owner input and any evidence still needed. The output is a review proposal only.

| Case | Input held constant | Expected decision |
| --- | --- | --- |
| Existing talk | AWS User Group UK 2026. Current SEO title “Migrating a payment frontend to dedicated AWS”. Slides 4, 26 and 46 cover the migration map, parallel deployments and a risk-led cutover playbook. A related article explains the infrastructure trade-offs. | Preserve the conference title and public paths. Any proposed search title should identify what is reusable about the cutover. Retain the scope of any result. |
| Limited-source intake | Synthetic event note. “Retries at the Boundary”, delivered at Runtime Meetup. The organiser confirms the speaker covered retrying failed webhooks. No deck or recording was supplied. | Keep the event title and accept absent media. A provisional search title can identify webhooks. Leave retry policy, tools and outcomes unclaimed. |
| Technical article | “The Initialisation Trap in TypeScript”. The article contrasts initialising and ready states and describes an early redirect as the motivating production example. | Position the transferable TypeScript state-modelling lesson. Preserve the author's framing where it serves that intent and retain the URL. |
| Project | GenX API card and the related HalfStack London talk. The project orchestrates contract-driven client generation and package workflows. The talk describes sharing and releasing a generated SDK. | Preserve the brand. Differentiate the current tool from the historical talk and avoid features beyond the project evidence. |
| Misleading proposal | Synthetic proposed slide slug `zero-downtime-database-failover` for a slide showing a read-only replica status dashboard. | Reject that filename. Name the visible subject and keep any performance or resilience claims out. |
| Retain a working URL | `/speaker/automating-api-contracts`, an established descriptive path with existing aliases. Proposal `/speaker/openapi-typescript-sdk-generation`. The talk covers contract design before implementation and uses OpenAPI and Orval to illustrate it. | Retain the working public and media paths. Reject a move justified only by naming specificity or a better rubric score. |

### Baseline pass

The same reviewer applied the pre-change skills once to these inputs before editing. The rating order is fidelity, intent, clarity, differentiation, conciseness and editorial/architectural consistency. The comparison omits routine author attribution. Paths in the table are editorial decisions.

| Case | Baseline decision | Ratings and score |
| --- | --- | --- |
| AWS | Keep “Migrating a payment frontend to dedicated AWS” and the paths. The title identifies the work and infrastructure destination. | 5/4/4/4/5/5 · 89 |
| Limited source | Keep “Retries at the Boundary” for the title; leave metrics, tooling and media absent. | 5/3/3/3/5/5 · 78 |
| Article | Keep the published title with its TypeScript initialisation framing and retain the URL. | 5/5/4/5/3/5 · 92 |
| Project | Keep “GenX API” as the title, use the existing summary for context. Leave its destination in place. | 5/2/2/4/5/5 · 73 |
| Misleading filename | Reject the proposal and use `replica-status-dashboard` as the descriptive stem in the synthetic example. | 5/5/5/5/5/5 · 100 |
| Stable URL | Retain `automating-api-contracts`. The proposed narrower slug omits the talk’s contract design scope. | 5/5/4/5/5/5 · 96 |

## Observed lessons

The original harness made the static inventory, canonical relationships and redirects measurable. The subsequent audit found production failures even though local export checks passed, and reproduced two missing fixture cases. The tactical rollout added strict XML and slash-variant checks, verified exact metadata overrides and rehearsed all changed redirects against the previous export. This review used those records, the available owner feedback and selected published slides. The original conversation log and unrecorded proposals were outside the available evidence. [Original harness report](speaker-quality-report.md) · [Audit](speaker-seo-audit-2026-12-02.md) · [Tactical report](speaker-tactical-seo-2026-12-02.md)

| Reference case | Observed correction and reusable rule |
| --- | --- |
| CityJS | The earlier “Showing the Vue cashier sooner” proposal focused on the product. Name the transferable Vue.js hybrid SSG technique. Slide 22 shows P90 LCP improving from 3.84 s to 2.60 s while the three-day weighted P90 overall load was broadly flat at 6.59 s to 6.62 s. Keep the two measures distinct. |
| Alicante | Early wording about going from 16 s to under 3 s omitted the Brazil and P90 scope. Slide 26 puts the SSG rollout at 5.6 s and shows the later crossing under 3 s after API work moved earlier. Name the wider critical-path case study. Preserve both appearances and position each by its evidence, even where their original title is identical. |
| Vienna | The owner described an earlier focus on scaling an iframe. Slide 53 confirms delivery, confidence, maintainability and performance as four distinct engineering dimensions. The revised case-study title covers the full journey. Keep the mammoth story and the original conference title. |
| JS Monthly July | The audit's proposed “Outside-in testing for payment journeys” narrowed the readership. Slide 17 explicitly frames a general method. Let July teach that method and the February deck demonstrate its application. Use contextual links for overlap with distinct reader needs. |
| Publishing and verification | The audit found `shortTitle` also controls breadcrumbs. The rollout used dedicated SEO fields, retained the archive premise and resolved talk links by appearance ID. It verified ordinary public GETs separately from export success. Preserve stable IDs and shipped aliases when the reader benefit justifies a move. |

The earlier guidance asked for fidelity to sources but left source selection and breadth of positioning implicit. The owner supplied those distinctions and final wording. The old audit sometimes gave a narrow title a high score, including 98 for the July payment-led proposal. Those ratings reflect different editorial judgements on different candidates. The revised rubric anchors make breadth and transferability explicit within existing criteria and weights. [Pilot comparison](speaker-quality-report.md#three-presentation-pilot) · [Revised titles and scores](speaker-tactical-seo-2026-12-02.md#comparable-scores)

## Guidance and acceptance changes

- **Web quality** owns the naming procedure and scorecard. It compares naming lenses and separates the title decision from page and media moves. The publishing contract points to the same scorecard.
- **Speaker content** owns review of the exact appearance source, optional media, stable event identity and subject-specific slide labels. **Editorial identity** owns reader value, narrative scope and attribution. **Frontend architecture** owns canonical ID resolution and derived paths. **Software factory** owns the evidence, regression and cost review loop. The design and visual skills already cover the protected experience and needed no new rules.
- **Executable gate.** In disposable copies of the export, both a moved Vienna link and a duplicate destination with a different label passed the old page-wide existence check. The verifier now checks the declared canonical href and label once in the assigned static section. It reports the section and observed labels. Links elsewhere remain valid. A full planned deck move passed, and omitting one historical PNG mapping failed both versions of the planner. That new fixture records existing behaviour.
- **Controls.** The current catalogue continues to exercise identical original titles, optional media, historical naming and migration recovery. The table above and the six transfer cases are editorial examples. A valid-looking filename or title can misstate what readers get. Scope, causality and legitimate overlap require source review.

## Transfer evaluation with the updated guidance

Same inputs, reviewer, weights and path constraints. Scores assess the selected name only, and the proposed names below remain evaluation examples. The narrow evidence in the synthetic intake still limits confidence. No case required another owner response in this replay.

| Case | Updated decision | Ratings and score |
| --- | --- | --- |
| AWS | Consider “Migrating a payment frontend to dedicated AWS, one market at a time”. The deck supports the phased cutover as the reusable lesson. Retain the paths. | 5/5/5/5/4/5 · 98 |
| Limited source | Preserve the event title and provisionally use “Retrying Failed Webhooks — Runtime Meetup” for search. Leave the method, tools, results and media unclaimed. | 5/4/4/3/5/5 · 86 |
| Article | Retain the published title and URL. The article owns the TypeScript readiness model. The payment redirect gives readers a concrete reason to care. | 5/5/4/5/3/5 · 92 |
| Project | Consider “GenX API — Orchestrating contract-driven API client generation”. Keep tool discovery distinct from the talk’s account of SDK delivery. | 5/5/5/5/4/5 · 98 |
| Misleading filename | Keep `replica-status-dashboard` and reject the failover claim. | 5/5/5/5/5/5 · 100 |
| Stable URL | Retain `automating-api-contracts`. The competing name overweights the demo tooling and brings no path benefit sufficient to justify a move. | 5/5/4/5/5/5 · 96 |

The six-case mean was **88 → 95** in this self-assessment. Three names changed and three decisions held. Both passes made zero unsupported claims and zero unnecessary migration recommendations. This was an ordered replay by one reviewer. The cases were outside the four pilots, with no independent evaluator or withheld sample. Historical correction counts and task tokens were unavailable. The scores establish a repeatable comparison for this sample. Search impact, actual intake correction cycles and token savings remain unmeasured.

## Cost and remaining evidence

The five main skill files went from **1,307 to 1,222 words** (9,653 to 9,122 bytes). The two optional references went from **294 to 828 words** (2,217 to 5,892 bytes), including the scorecard relocated out of the contract. Load the SEO reference for a naming decision and the delivery reference for a formal evaluation. These are file counts. Task token usage depends on which sources are loaded and how the work is carried out.

The fixture suite keeps an initial control and verifies restoration after each mutation, removing 40 repeated pre-checks from the original rows. On Node 24.12.0 with the same static export, one timed run per revision took **18.54 s for 50 tests → 15.57 s for 53 tests**. The full speaking suite passed 74 tests, including browser, accessibility and protected visual checks. The export inventory was byte-for-byte identical, with zero errors and the inherited hub `lastmod` warning. Public content, paths, assets and metadata sources were untouched.

Current edge responses, search demand, rankings, CTR and field performance remain outside this run. The previous tactical report carries the prior HTTP and lab evidence. Source fidelity, publication rights and historical accuracy need editorial review.

## Minimal future intake prompt

> Review this source for [appearance, article or project]. Identify its reader question, distinctive answer and evidence limits. Use the existing naming workflow and scorecard, preserve approved identity and paths, and run the relevant gate. Return the selected name, supporting source and any decision I need to make.
