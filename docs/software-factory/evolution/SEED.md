# Software Factory evolution: delivery seed

Version: 2.0 | 12 December 2026 | Owner: Eduardo Aparicio Cardenes

## 0. Purpose and authority

This seed is the durable implementation contract for an incremental evolution of the Software Factory library and its public website at https://eduardoac.dev/projects/software-factory. It is not permission to implement every phase in one run. Each invocation authorises one deliverable (or one independently releasable slice) only. The first invocation authorises D01a only. The companion CONTENT-AND-DESIGN.md and preview.html are normative for copy, hierarchy and interaction; their illustrative CSS is not production authority.

The project explores whether AI-assisted engineering can become cheaper, faster and more reliable through measured execution, versioned reusable learning and equivalent quality gates. The website is a real engineering environment, not a fabricated demonstration. The public experience should help another engineer understand the experiment, inspect its evidence, learn from decisions and apply useful lessons to their own work. It should also showcase Eduardo's engineering judgement, not merely list agents and token counters.

Priorities in order: (1) make the current website coherent and valuable to readers; (2) improve actual measurement and attribution in the library; (3) expose verified measurements in a coherent UI; (4) establish comparable efficiency evidence. Never make a visual improvement contingent on future telemetry. Never manufacture evidence to fill a visual component.

Approved visual authority: the current merged implementations of Blog (including article detail), Mentoring and Speaking (including detail pages). Existing Factory styling is a baseline to improve, not a design authority. Older Projects styling is not authoritative. Use British English and Eduardo Aparicio Cardenes without accents. Never use em dashes in authored content.

## 1. Non-negotiable delivery protocol

### 1.1 Start and discovery

- Initialise existing native prompt capture before discovery, including all delegated agent/reviewer requests. Verify capture in the active checkout. If unavailable, retain explicit partial measurement evidence; do not fabricate or silently omit consumption. If the current prompt was not captured from its start, mark the boundary honestly.
- Inspect repository instructions, existing agent definitions and orchestration, `agents/AGENT-TASKS.md` if present, skills, model allocation, telemetry contracts, historical records, analytics, acceptance harness and pending work. Discover equivalents if paths differ. Reuse existing capabilities before introducing new agents or abstractions.
- Read the installed factory skills for editorial identity, frontend architecture, software factory, visual regression, web experience design and web quality (or their actual equivalents). Apply their requirements, including independent review. Update durable guidance only when an evidenced reusable improvement is found.
- Inspect git status, remote, current worktrees, open PRs where accessible, and latest main. Do not overwrite user changes, discard unrelated work or switch a dirty checkout destructively. Use a dedicated branch/worktree from latest merged main. If an earlier deliverable has not merged, report that dependency; do not stack silently.
- Record exact scope, baseline commit, current telemetry status, route inventory where relevant, affected files, acceptance gates and expected review evidence. Keep discovery proportionate to the selected deliverable; do not repeat unchanged discovery across prompts.

### 1.2 Allocation-aware execution

The owner frequently reaches the five-hour provider usage limit. Optimise for completed releasable increments rather than amount of code written.

- One active independently mergeable slice per run. No speculative changes for later deliverables. Avoid unrelated refactors, dependencies or broad agent fan-out. Choose the least costly capable model/effort where the runtime permits, without lowering quality requirements.
- Subdivide a deliverable before implementation into complete vertical slices with explicit boundaries, tests and publication value. For D01 the three slices D01a/D01b/D01c are mandatory separate PRs. Do not wait for the entire programme to finish before publishing a useful slice.
- Check real remaining allocation when exposed by the runtime. Do not confuse model context capacity, API cost, elapsed wall time or tokens with subscription quota. If not observable, say so and use small bounded scopes. Reserve capacity for deterministic validation, independent review, correction and git/PR closeout. Do not begin a new slice when capacity is uncertain and existing work still needs closeout.
- After each coherent change: run focused tests, commit, persist checkpoint and push the branch when authorised and available. Keep commits buildable. Before ending a run, finish the selected slice's acceptance checks, independent review and PR. If interrupted, the remote checkpoint can be resumed; never label unchecked work ready. A hard provider cutoff cannot be guaranteed to allow a final push.
- Use existing deterministic closeout hooks where available. No extra LLM requests solely to report or calculate routine telemetry. Necessary independent quality reviews remain in scope and their usage is included. Record failures, retries and interrupted runs as evidence rather than deleting them.
- Push the feature branch and create a non-draft PR once all gates pass (unless repository convention requires draft). Do not merge or deploy without authorisation. If authentication/network/tooling prevents push/PR, record the exact failure and commands/branch/commit needed; do not claim success. Partial slices may use a draft PR explicitly marked not ready.
- End at the PR boundary. Do not start the next deliverable automatically, even if allocation remains. Later prompts resume the seed after confirming the previous PR is merged and verifying main. If a prior slice is unfinished, resume it before starting another.

### 1.3 Durable checkpoint and handoff

Store this seed in the repository's existing factory planning location (proposed fallback `docs/software-factory/evolution/SEED.md`). Use an adjacent `STATE.md` or equivalent existing ledger and a per-deliverable evidence record. Do not create a duplicate telemetry system. Use private/ignored storage for raw evidence, public-safe summaries for tracked files.

Update state before/after each implementation slice and each validation milestone. Include seed version, deliverable/slice ID, status (not-started/in-progress/blocked/ready-for-review/merged), base SHA, branch, latest commit and last pushed SHA, PR URL if real, exact completed and outstanding scope, gate evidence and commands, known regressions/blockers, telemetry trace IDs and measured/unavailable fields, next bounded action. Record timestamps and paths to artifacts; avoid secrets, prompt contents and absolute private paths in public files. Resume by reading state and verifying git and tests, not reconstructing a large conversation. If new guidance conflicts with seed, record the decision rather than silently expanding scope.

## 2. D01: Editorial identity and visual consistency (FIRST DELIVERABLE)

Outcome: a coherent, readable public Software Factory across all its existing routes, with a clear purpose and useful content. No changes to token attribution contracts, collectors, aggregation methodology, historical figures, route URLs or SEO migration unless fixing a directly caused regression. Do not create new charts or synthetic data. Keep all current functional filters, navigation and evidence links.

### 2.1 Route inventory and design baseline

Discover actual route templates and every generated public route from source, content registries, static export/sitemap and internal links. Include overview, analytics, agents, skills, tools, improvements, learning, all entity profiles, execution details, case studies and article detail, even if not linked by top-level navigation. Record route counts and templates; do not hard-code a previously observed count. Check shared and unique states. Use local production-equivalent build and rendered browser, not just a text crawl or source inspection.

Capture approved references at the same viewport/theme as the target: Blog index and article detail for card/prose/text/link styling; Mentoring for section rhythm, feature composition and impact metrics; Speaking index and detail for archives, metadata and featured content. Extract actual computed font family, sizes, line height, weight, letter spacing, colour, link decoration, containers, gutters, spacing, surface/background, borders, radius, focus and breakpoints from source and rendered styles. Document reference selector/component and actual values; use existing semantic tokens and primitives, do not invent hex values or a new type scale. Prefer the Blog article/listing as primary typography authority. If reference pages differ, choose by component role and document the rationale.

### 2.2 Specific defects to correct

These are owner-observed styling defects to verify in the browser, not pre-measured CSS values:

| Target | Required correction |
| --- | --- |
| Factory overall | Reconcile blue/grey palette and multiple incompatible greys with the existing editorial theme. Accent use must be purposeful; neutral text/surfaces must come from shared semantic tokens in both themes. |
| All prose and links | Factory body and link font sizes appear larger than Blog. Match corresponding Blog roles, not arbitrary global shrinkage. Inline links inherit surrounding font size and line height; weight, colour and decoration follow the approved pattern. |
| Improvements overview, Self-improvement efficiency | The inline link “Read the measured feature case study” must not visually dominate surrounding prose. Render it as a normal inline article link, preserving semantics and keyboard focus. Audit every surrounding link and other instances of the same defect. |
| Improvements versus Learning cards | Match equivalent card surfaces, borders, radius, padding, title scale, description and metadata. Distinguish featured content only through existing approved featured patterns. Do not make separate grey/blue palettes per section. |
| Learning index and article detail | Reuse Blog listing and article typography/layout, including summaries, images, metadata, code, tables, captions, headings and inline links. Retain relevant existing articles and routes. |
| Overview | Match Mentoring/Speaking section rhythm, introductory hierarchy, feature composition and impact metric patterns. Make links and action prominence intentional. |
| Analytics and detail pages | Keep data legible, use semantic text and surfaces, consistent numeric formatting and appropriate responsive tables. Data density may differ from editorial prose, but typography and interaction must belong to the same system. |
| Agents/skills/tools indexes and profiles | Use equivalent listing and detail conventions, coherent relationship links and readable role/purpose descriptions. Preserve all valid links and existing evidence. |
| Global Factory subnavigation | Consistent current-page indication, readable link sizes, wrapping or accessible mobile handling, no overflow or competition with the site header. |

Inspect broad selectors, anchor overrides, inheritance, heading styles, nested cards and hard-coded values before adding styles. Use tactical scoped corrections and existing shared editorial utilities/components where available. Consolidate duplicated Factory styles only when safe. Do not globally alter approved reference pages to make them match the Factory. Retain semantic heading hierarchy and avoid treating every link as a CTA. No blanket `!important`, arbitrary new colours or one-off font sizes unless explicitly justified by a semantic role. Chart colours may encode data but are not a second branding system. Preserve accessibility and dark mode.

### 2.3 Editorial intent and canonical copy seed

Use the following copy as the starting point. Keep it concise, first person where appropriate, grounded in verified facts. It is acceptable to tighten wording without changing meaning; document material deviations. Do not claim proven savings, autonomous self-improvement or reliable attribution until evidence establishes them. Existing historical values, dates, evidence and source links remain authoritative.

**Overview H1:** Building a Software Factory That Learns

**Lead:** What if every engineering task made the next one cheaper, faster and more reliable?

**Introduction:** I use my own website as a real engineering environment to explore how AI agents, reusable skills and automated verification can improve the way we build software. I measure the resources each task consumes, assess the quality of the outcome and turn what I learn into reusable engineering practices.

The goal is to understand whether comparable work becomes more efficient over time without compromising quality. I share the results, the decisions behind them and the limitations of what I can measure so other engineers can learn from the experiment.

**Primary action:** Explore the analytics. **Secondary action:** Read the latest case study. Use existing valid routes.

**Learning loop H2:** Every delivery informs the next

**Copy:** I measure what an execution consumes, understand where the effort goes, build improvements and verify their effect on the next comparable task. The quality requirements remain the same. A lesson is only an improvement when the evidence supports it.

The four steps are Measure, Understand, Build, Repeat. Use the existing loop representation if present; adapt visually to the approved editorial pattern, not a new diagram dependency.

**Evidence section H2:** What does engineering delivery cost?

**Copy:** Explore measured token consumption and execution effort, including what is known and what cannot yet be attributed. Token usage is not the same as money spent.

**Improvements H2:** Does the factory become more efficient?

**Copy:** Improving the factory takes time and resources. I record that investment and compare later accepted work against equivalent quality requirements to understand whether the change pays off. Where savings have not been demonstrated, I report that explicitly.

**Capabilities H2:** Meet the factory

**Copy:** Agents coordinate and execute work. Skills carry reusable engineering knowledge. Tools perform specific operations and help verify results. Together they make it possible to understand how a task was delivered and improve the next one.

**Learning H2:** What I am learning

**Copy:** Practical engineering lessons from building the factory: decisions that worked, mistakes worth avoiding and techniques other engineers can use. Each lesson should explain the problem, the decision, the evidence and the practical takeaway.

**Measurement note:** Explain the scope of each published dataset, missing measurements and the distinction between measured consumption, attributed usage and monetary cost. Link to existing detailed methodology instead of repeating dense explanations everywhere.

### 2.4 Page-by-page reader objectives

- Overview: within 30 seconds, a new reader can explain what the experiment is, why it matters, how the loop works, what has been measured and where to learn more. Scope metrics near the numbers; avoid a wall of methodology. Retain the measured case study, outcome evidence and navigation.
- Analytics: clearly explain the selected dataset, time windows, metrics, limitations, and links to executions. Preserve existing charts and exact values. Organise existing content so evidence comes before detailed accounting notes. Do not imply root and reviewer streams are additive without proof.
- Agents, skills and tools: briefly define each capability type in plain English; explain why a reader might inspect it. Every profile communicates responsibility, how it participates, existing observed evidence and related capabilities. Separate registered capabilities from observed invocations. Empty evidence is “Not measured” or “No observed executions in this dataset”, not zero unless verified.
- Improvements: describe problem, investment, change, observed outcome and next validation; use readable list/card conventions. Keep shared preflight investment distinct from exclusive improvement costs. No unsupported break-even claims.
- Learning: introduce reader value, use Blog-style cards and meaningful summaries. Preserve original claims and article URLs. Articles should give actionable lessons rather than internal implementation status dumps; retain existing examples and evidence, improve clarity without inventing personal experiences.
- Execution and case study details: contextualise task and outcome before technical tables. Keep detailed evidence, provenance, scope and limitations accessible. Use consistent titles, paragraphs, metadata, links and section rhythm.

### 2.5 D01 mandatory publication slices

D01a: shared editorial styles + Learning and Improvements indexes/details. Fix inline link issue and surface mismatch first. Validate all routes affected by shared changes, including untouched reference pages. Deliver a complete PR.

D01b: overview narrative, hierarchy, featured evidence and metrics, plus shared navigation and Analytics styling. Preserve existing data and interactions. Deliver a complete PR.

D01c: agents, skills, tools and execution/detail templates; remaining content alignment and full ecosystem re-audit. Deliver a complete PR. Each slice is a separate PR. The first prompt authorises D01a only; wait for merge and renewed instruction before D01b.

### 2.6 D01 acceptance and evidence

- All in-scope routes build and resolve, no unintended URL/canonical/metadata/sitemap/internal-link changes or 404s. No new console/hydration errors. Existing checks pass; do not weaken checks.
- Browser screenshots and computed-style evidence at representative mobile (~375px), tablet (~768px), desktop (~1440px), light/dark, plus relevant interactive and overflow states. Use actual supported breakpoints. All route templates and all concrete routes in the slice are checked; automate route traversal and screenshots when economical, use independent visual review of templates and anomalies. Record coverage accurately.
- Explicit before/after comparison of the inline Improvements case-study link and paragraph, Learning versus Improvements card surfaces/typography, plus representative Factory versus Blog equivalents. Links inherit the intended role; no new unexplained visual deviations. Use approved reference screenshots for semantic visual review, not only old Factory screenshots for regression.
- Responsive layout, keyboard navigation, visible focus, contrast (WCAG AA applicable), meaningful headings, tables and accessible chart labels. No body horizontal overflow at mobile. Check light/dark independently.
- No changes to historical telemetry, no fabricated data, no regression in data display, filters or relationships. Compare existing values before/after deterministically.
- Independent review: design consistency 30, editorial clarity/value 25, usability 15, accessibility/responsiveness 10, technical/regression safety 10, SEO/discovery 10. Target >=95/100 for assessed scope; each applicable hard gate must pass. Report numerator/denominator, unassessed items and evidence. Do not claim full D01 completion for a partial slice. If full score or a hard gate is missing, correct or mark PR draft/blocked.

## 3. D02: Library trace contracts and reconciliation

After D01 is merged, inspect actual library schema, native capture and consumers. Extend rather than replace. Keep provider-neutral domain types and provider-specific adapters. Establish versioned trace/span/usage-event contracts, fixtures and deterministic reconciliation. No production UI change needed. Existing telemetry readers remain compatible; historic evidence stays immutable and scoped.

Model one root prompt with correlated nested spans for agent, skill, tool, model request, direct work and shared/unattributed consumption. Use stable trace/span/parent IDs, capability identity/version, attempts, retry relationship, timestamps, status, provider/model/effort and evidence references. Support parallel, nested, failed, cancelled and interrupted activity. Distinguish one user prompt from conversation/session and task grouping. Native request events are the canonical source of token counts; deduplicate with provider/request identity or documented stable event identity. Normalize cached/uncached input, output and reasoning without adding subset counters twice. Preserve native raw counters and provider semantics. Unknown is null with reason; zero only when evidenced.

Invariant: for every complete reconciled trace, root inclusive usage = root exclusive usage + sum of immediate child inclusive usage. Apply recursively. Every usage event contributes once to exclusive accounting. Separate inclusive totals and overlapping associations, do not sum agent totals with their contained skills/tools. If observed root windows overlap reviewer streams and inclusion cannot be established, retain separate non-additive scopes. If root consumption is unknown, show observed subtotal and incomplete coverage, not a fabricated grand total.

Support attribution methods: native-measured, deterministic scoped allocation (request ownership), estimated (optional, separate, methodology and confidence), shared/unattributed. Where a model request contains several capabilities and scope ownership cannot be proven, keep the request in a shared/direct bucket and record associations separately. No equal splits or LLM-estimated token allocation to force coverage.

Acceptance: fixtures for nesting, root skill/tool, parallel agents, retries, missing events, duplicate events, partial and overlapping windows, cached/reasoning subsets, unknown counters, out-of-order events, schema compatibility and repeatable aggregation. No extra LLM calls solely for measurement. Commit/push/PR.

## 4. D03: Automatic prompt and agent attribution

Instrument runtime lifecycle using discovered provider capabilities. Capture every ordinary root prompt and delegated agent/reviewer attempt automatically, including failures and interruptions. Propagate trace/span context across process/async boundaries where supported. Record native request usage with stable ownership, distinguish configured/served model and effort where available. Agent inclusive totals include descendants; exclusive totals contain only agent-direct allocation. Root direct/orchestration consumption remains visible. If provider cannot correlate child requests or separates counters ambiguously, mark unresolved instead of inventing attribution.

Validate real ordinary prompt in active checkout plus delegated and failed/retried examples where supported, against native evidence; use fixtures for unavailable failure paths. Retain append-only evidence and reproducible finalized snapshots. Demonstrate deduplication and no manual report prompt required. Track deterministic collector overhead; do not claim unmeasured savings. Commit/push/PR.

## 5. D04: Skill attribution

Instrument observable skill load and activation, identity/version and scoped model requests. Skills are instruction/context assets, not necessarily separate model calls. Measure exact owned request usage where possible; record actual context footprint separately if provider/tokenizer evidence supports it, including whether measured or estimated. Repeated context transmission and caching must respect provider counters; never add context footprint to total usage again. If several skills share a request, show associations, shared usage and unknown exclusive allocation. Record invocation history and distinguish loaded from actively executed where runtime can tell. Root-level skills and agent-owned skills both supported. Avoid artificial model calls or splitting a request just to make attribution look complete.

Acceptance: real observed activation where runtime allows; fixtures for nested/multiple skills, overlapping context, repeated activation, root skills and unknown attribution. Document provider limitations and measured coverage. Commit/push/PR.

## 6. D05: Tool attribution

Capture tool invocation IDs, parent activity, status, start/end, duration, retry, direct resource usage and direct external charges when observable. Tools do not inherently consume model tokens. Attribute model-generated arguments, tool-result processing and tool-owned requests only with reliable native/scoped evidence; record payload footprint separately if known. Do not conflate bytes, local compute, duration, tool billing and tokens. A tool with known zero direct model requests can still have unknown associated model-token usage. Support nested, root-level and parallel tools, including deterministic collector/reviewer tools. Protect raw arguments/results and sensitive data.

Acceptance: real observed tool invocations and fixtures covering failures, retries, nested/root tools, tool result context, shared requests, missing counters, and direct charges. Reconcile with root and agents without double counting. Commit/push/PR.

## 7. D06: Public execution breakdown and analytics

Build deterministic validated public projection from private telemetry. Preserve historical schema/boundaries; legacy executions display their existing values with explicit unavailable attribution. No raw prompts, secrets, private arguments, tool outputs, customer identifiers or private paths. Use allowlisted fields and leakage tests. No model calls to aggregate. Keep projections reproducible, versioned and separate from immutable source events.

Show per-prompt total, measurement scope/status, token composition, inclusive/exclusive consumption, share of root (only with reliable denominator), duration, outcome, retries, attribution method/coverage and linked evidence where public. Support expandable tree with arbitrarily nested agents/skills/tools and root direct skills/tools. Include shared/unattributed and direct buckets. Use lazy or bounded rendering for large traces, keyboard-operable disclosure, mobile-readable rows and accessible tables. Follow D01 style authority. Do not show fabricated costs or sample data in production.

Illustrative fixture ONLY (not actual telemetry):

```text
Prompt A                         1,000,000 tokens
  Agent 1                          400,000 inclusive
    Skill 1                        160,000 allocated
    Skill 2                        120,000 allocated
    Tool-related model usage        40,000 allocated
    Agent-direct                    80,000
  Agent 2                          220,000 inclusive
    Skill 3                        120,000 allocated
    Skill 4                         70,000 allocated
    Agent-direct                    30,000
  Agent 3                          150,000 inclusive
  Root skill                       100,000 allocated
  Root tool-related usage           50,000 allocated
  Root direct                       60,000
  Shared/unattributed               20,000
```

Agent 3 may be expanded to its observed child structure or shown as direct inclusive=exclusive in the fixture. Root sums 1M. Display unknown separately from verified zero. Do not imply allocated usage is independently billed. Show inclusive/exclusive labels and calculation scope in accessible help, and avoid summing overlapping associations. Allow filtering by execution/date/provider/model/outcome where data permits, daily/weekly/monthly views and direct links to capability profiles. Separate actual billed amount, verified historical API-equivalent estimate and subscription allocation; no unsupported pricing assumptions. If needed split projection and UI into separate independently deployable PRs, with backward-compatible consumers.

Acceptance: exact fixture reconciliation, legacy/partial/empty states, privacy, functional keyboard/mobile interaction, performance, URL/SEO and D01 visual regression. Commit/push/PR.

## 8. D07: Capability analytics profiles

Generate agent, skill and tool analytics from the same public projection. Each profile exposes purpose, version, observed executions, attributable usage, measurement coverage, associated capabilities, failures/retries and history. Agents show inclusive/exclusive separately; skills show measured/scoped/unknown usage and context footprint separately; tools show duration/direct resources and associated model consumption separately. Aggregate only non-overlapping exclusive events in category totals; inclusive rollups labelled non-additive. Link profiles to actual executions. Preserve editorial value and existing URLs. Add useful time filters and consistent numeric formatting; do not add charts where data is insufficient. Tests validate parity with execution totals, coverage and navigation. Commit/push/PR.

## 9. D08: Comparable efficiency and reusable learning

Connect improvements to versioned capabilities, investment traces, accepted comparable tasks and independent quality evidence. Track total tokens, cached/uncached, durations, actual/estimated economic measures separately, all reviewer/retry/failure costs, measurement coverage and quality gate equivalence. Establish task cohort, workload, acceptance criteria, provider/model/effort and relevant environment boundaries. Compare per accepted comparable task, not aggregate consumption alone. Avoid causal claims from uncontrolled trends. Show break-even only when valid baseline and recurring savings exist; formula uses compatible units and includes implementation investment. Preserve historical boundaries; missing data prevents unsupported conclusions. Publish lessons with problem, decision, evidence, actionable takeaway and limitations. Record investment in this programme as measured, not automatically as a saving. Commit/push/PR.

## 10. Cross-deliverable release and reporting contract

Every PR has a single goal, clear user value, scope/out-of-scope, before/after evidence, tests and independent review evidence, telemetry completeness/limitations, compatibility and rollback notes. Use existing CI/acceptance harness; if adding checks, reuse deterministic tests and avoid redundant reviews without skipping required gates. Hard gates: no fabricated measurements; no double counting; no historical mutation; no leakage; no regression of protected website routes; no reduction of quality gates to save tokens; no additional model requests solely for routine measurement. Where a gate is not applicable, explain why; where unassessed, mark it unassessed. For telemetry deliverables report correctness, coverage, portability, safety, overhead and compatibility separately from visual scores. No score inflation or “ready” claims for unknown hard gates.

Final response for each run: deliverable/slice and exact completion status; branch, commit and real PR link; concise user-visible changes; gate results and independent score with evidence/coverage; measured usage including agents/reviewers/retries or explicit unavailable fields; blockers/decisions; next bounded action and persisted checkpoint. Do not run the next deliverable in the same invocation.


## 11. Version 2 implementation assets

Read `CONTENT-AND-DESIGN.md` alongside this seed. Open `preview.html` locally, including the desktop/mobile and light/dark controls. Use it as a visual composition reference, not production HTML or a substitute for the approved website styles. The preview has representative detail templates; actual entries, IDs, images and full evidence come from the repository. Later-phase sample data must never be published. D01a is the first and only authorised PR.
