# Content and visual implementation specification

Version 2.0 | 12 December 2026 | Companion to SEED.md

## Authority and scope

The first PR is D01a only: Learning and Improvements indexes and their detail templates, plus narrowly scoped shared editorial primitives. D01b: overview, Analytics and navigation. D01c: capability indexes/profiles and execution templates. Each requires its own validated pushed PR. The full preview shows the intended end state across these three slices; do not implement future slices early. D02 onwards retain the telemetry milestones in SEED.md.

Public content was inspected on 12 December 2026: `/projects/software-factory` and `/analytics`, `/agents`, `/skills`, `/tools`, `/improvements`, `/learning`, plus the featured case study; `/blog`, `/mentoring`, `/speaker` serve as design authority. Actual rendered CSS and private repository are not available in this preparation. The prototype uses neutral illustrative colours and system typography; replace them with real reference roles before coding. Routes shown are relative to the Factory root unless stated otherwise. Discover detail slugs from the registry; do not derive or change them from titles. Source data supersedes dated preview counts; no invented observations.

## Design mapping (mandatory)

| Element | Reference role | Requirement |
|---|---|---|
| Main container and gutters | Blog index; Mentoring | Same width/gutters and breakpoint behaviour for matching role |
| Page title and lead | Blog index | Same computed font family, size, weight, line height and colour; avoid dashboard-scale headings |
| Article/detail title, metadata, prose | Blog article | Use its reading width, text rhythm and heading scale |
| Learning cards | Blog article listing | Reuse actual shared card and thumbnail pattern where suitable; preserve existing images and alt text |
| Improvement cards | Same Blog listing role | Same background, border, radius, padding, heading, metadata and links as equivalent Learning cards; omit image when no relevant asset exists |
| Capability lists | Blog topic/archive cards | Same compact typography, surface and link hierarchy |
| Featured case study | Mentoring featured story / Speaking featured content | One visually meaningful featured area, use current asset and approved component |
| Metric groups | Mentoring impact metrics | Reuse numeric hierarchy, restrained accent, context captions; show scope adjacent |
| Inline link | Blog article inline link | Inherit paragraph font size and line height; use editorial decoration, focus and hover; no global anchor scale |
| Card title link | Blog listing title | Inherit title typography, not CTA typography |
| Card action | Blog Read article | Match actual text action role; do not enlarge every anchor |
| Table/filter/chart | Existing Factory behaviour + editorial tokens | Keep data, interactions and semantics; consistent readable labels, overflow confined to table, visible focus |
| Navigation | Current site navigation / Speaking archive | Active state, readable labels, responsive wrapping; preserve routes |

Record actual computed reference values and target values in evidence, with selector, source, viewport and theme. No new arbitrary palette, card theme, font scale, shadow or excessive dashboard chrome. Correct root causes in scoped CSS. No global changes to Blog, Speaking, Mentoring to fit Factory. In both themes, same role = same token. Do not copy preview hex values into production. Responsive examples use 375/768/1440 px, actual breakpoints from repository. Existing accessibility and SEO remain intact.

## D01a exact content

### Learning index
H1: What I am learning

Practical lessons from building an AI-assisted engineering system. I share decisions that worked, mistakes worth avoiding and techniques you can apply in your own projects.

Use existing article titles/URLs, dates, images and alt text. The following is the approved summary replacement set. CTA: Read article (only if the existing listing pattern uses a separate action; avoid duplicate redundant tab stops).

#### Building the Software Factory with the Software Factory

How I verified automatic prompt capture in the active checkout, reconciled the recorded usage and turned the finding into a reusable rule.

Suggested topic label: Case study. Use existing taxonomy where available; no new taxonomic routes.

#### A Squash Merge Can Hide a Finished Branch

How to check branch content and merged pull requests before removing worktrees or local branches.

Suggested topic label: Git and delivery. Use existing taxonomy where available; no new taxonomic routes.

#### Visual regression is not a design review

Why comparing with a previous screenshot can preserve the wrong design, and how to choose a meaningful reference.

Suggested topic label: Design quality. Use existing taxonomy where available; no new taxonomic routes.

#### The hidden cost of a long AI conversation

Why a short answer can still require substantial input processing, and what two measured prompt windows reveal.

Suggested topic label: AI efficiency. Use existing taxonomy where available; no new taxonomic routes.

#### Measuring the factory without making it more expensive

How deterministic collection separates routine measurement from model reasoning, and why shared usage needs explicit boundaries.

Suggested topic label: Observability. Use existing taxonomy where available; no new taxonomic routes.

#### Turning a prototype into a maintainable page

How to translate an approved prototype into maintainable components and use the Blog pipeline for engineering articles.

Suggested topic label: Frontend architecture. Use existing taxonomy where available; no new taxonomic routes.

### Improvements index
H1: Improvement history

Every improvement is an investment. I record the problem, what changed, the evidence that it worked and what still needs to be measured. The goal is to demonstrate efficiency through comparable accepted work, not assume it.

H2: Self-improvement efficiency

The original Evolution setup consumed 2,792,706 reconciled tokens across three prompts. This is shared preflight investment, not the cost of any individual improvement.

Savings and break-even have not been established. I need comparable accepted outcomes before making an efficiency claim. [Read the measured feature case study](existing featured case study route).

The link belongs to the same paragraph, uses identical computed font size and line height, and follows Blog inline link styling. It must not inherit card title or CTA sizing. Use the actual existing href, not the placeholder above.

H2: Engineering changes

#### Verify capture in the active checkout

5 December 2026

A collector passing tests is not proof that the real checkout is instrumented. An ordinary prompt produced a canonical record and its requests reconciled after Stop.

Related capabilities: Software factory · Native telemetry collector · Factory telemetry report. Preserve existing links. CTA: Read improvement.

#### Give historical windows their own scope

5 December 2026

Historical observations now retain their own measurement boundaries. Readers can inspect each window without assuming it represents an entire delivery.

Related capabilities: Software factory · Factory outcome audit · Factory telemetry report. Preserve existing links. CTA: Read improvement.

### Learning detail template
Back to Learning (quiet text link); existing title (H1); existing date and metadata if available; short standfirst matching the index summary; existing hero asset if any; readable article body. Preserve all original technical evidence, citations and code examples. Use these section roles where compatible with the original article: Context, What I found, What I changed or learnt, What the evidence shows, What you can apply. No forced generic headings if original narrative is stronger. End with practical takeaway and related existing lessons. Reuse Blog rendering pipeline, including code blocks, figures, captions and prose links. Never invent dates or reading times; derive from actual content if the existing pipeline supports it.

### Improvement detail template
Back to Improvements; existing title and date; standfirst from index; Problem, Change, Observed outcome, Investment and measurement scope, Next validation, Related capabilities. Preserve full existing evidence and links. Use explicit unavailable states for exclusive cost, savings and break-even. Do not imply that an observed correctness improvement has a measured efficiency benefit.

### Featured case study (existing article)
H1: Building the Software Factory with the Software Factory

Standfirst: I built the factory using the same engineering process it is designed to improve. The first challenge was not collecting more metrics. It was verifying that the measurements actually described the work being performed.

Opening: The collector passed its tests, but the active checkout had not yet demonstrated automatic capture of an ordinary prompt. I verified the real execution path, corrected the capture setup and reconciled the native requests. The resulting evidence provides a baseline for later work, not proof of savings.

Retain the existing case study body and verified acceptance evidence; use the following callout near the relevant evidence: “The original Evolution evidence covers four reconciled root prompts. Separately observed reviewer windows may overlap those prompts. Individual skill and tool consumption, monetary expenditure and savings remain unresolved.”

Takeaway: Test instrumentation in the environment where engineering work actually happens, preserve measurement boundaries, and make repeatable checks part of the next delivery.

### Improvement detail: Verify capture in the active checkout
Problem: Passing collector tests did not establish that a real prompt in the active checkout was being captured.

Change: Verify the native lifecycle and canonical record in the actual checkout, then reconcile the requests at Stop.

Observed outcome: An ordinary prompt produced a reconciled record. Preserve and link the original evidence.

Investment: No exclusive allocation. Shared preflight investment belongs to the feature boundary, not this individual change.

Next validation: Confirm ordinary prompts continue to produce reconciled records in later deliveries, including interrupted runs where observable.

### Improvement detail: Give historical windows their own scope
Problem: Historical windows can overlap or omit phases of the same task, so adding them may overstate consumption.

Change: Preserve each original window and its measurement boundary; expose links to supporting evidence.

Observed outcome: Readers can inspect figures without implying a combined unique total.

Investment: Not exclusively allocated.

Next validation: Reconcile future prompt and delegated execution events when the provider exposes reliable ownership.

## D01b exact content

### Overview
Eyebrow: Engineering experiment · Ongoing

H1: Building a Software Factory That Learns

Lead: What if every engineering task made the next one cheaper, faster and more reliable?

I use my own website as a real engineering environment to explore how AI agents, reusable skills and deterministic verification can improve the way we build software. I measure the resources each task consumes, assess the quality of the outcome and turn what I learn into reusable engineering practices.

The goal is to understand whether comparable work becomes cheaper, faster and more reliable without compromising quality. I share the results, decisions and measurement limitations so other engineers can apply what I learn.

Actions: Explore the analytics / Read the latest case study. Preserve real existing destinations.

H2: Every delivery informs the next

Measure what the work consumes. Understand where effort goes. Build reusable improvements. Repeat with equivalent quality requirements. A lesson becomes an efficiency improvement only when comparable evidence supports it.

Four steps: Measure (Capture the resources consumed); Understand (Identify where effort goes); Build (Turn evidence into reusable engineering practices); Repeat (Verify the next comparable outcome).

H2: The experiment in numbers

Keep the current scoped metrics, derived from source: measured root consumption, independent release audit, original delivery elapsed time, deterministic closeout. Do not mix scopes or call them all-time metrics.

H2: What does engineering delivery cost?

Token consumption reveals how much model work was observed. It does not, by itself, establish billed cost or efficiency. Explore the recorded executions and the limits of their measurements.

Retain current chart, exact values, reviewer streams and explicit scope. Action: Explore all analytics.

H2: Does the factory become more efficient?

Improving the factory consumes resources. I record that investment and compare later accepted work against equivalent quality requirements. Savings are only established when the evidence supports them.

Featured case study: existing title, summary from Learning, original before/after and evidence. Action: Read the complete case study. Link to Improvements: Explore improvements.

H2: Meet the factory

Agents execute and review work, skills preserve engineering knowledge, and tools perform operations and checks. Explore how these capabilities work together and what has been measured.

H2: What has improved

See the engineering decisions, their observed outcomes and the next validation needed. Use existing improvement records, not synthetic entries.

H2: What I am learning

Practical lessons from the experiment, with evidence and takeaways that other engineers can apply. Use Learning article cards and actual assets.

Measurement note: Figures retain their original measurement windows. Missing attribution, overlapping reviewer streams and unavailable monetary costs are reported explicitly. Link to existing accounting detail and methodology.

### Analytics
H1: Factory analytics

Understand the measured resources behind engineering work, how that work was verified and where measurement is still incomplete.

H2: Cost per execution

Compare measured consumption within the selected scope. A lower total may reflect less work rather than greater efficiency.

Keep existing filters, grouped series, exact data, measured coverage and all prompt links/JSON. Use one concise scope caption alongside each chart. Existing SEO experiment, original Evolution feature and historical windows must remain separate, in their existing data boundaries; organise into named sections with explanatory lead and actual tables. No new data or grouping semantics in D01b.

H2: Published prompt telemetry

Open a recorded prompt to inspect its observed model requests, execution streams, activity and measurement coverage.

H2: Self-improvement efficiency

Comparable accepted work is needed to establish savings or break-even. [Explore the investment behind each improvement](existing Improvements route) or [read the feature case study](existing case study route).

Both anchors inherit surrounding paragraph typography. Preserve all existing accounting methodology under descriptive headings or accessible disclosures; do not delete content to simplify appearance.

## D01c exact content

### Agents index
H1: Agents

Agents have defined responsibilities within the factory. Explore how specialist roles execute or review work, which skills guide them and what evidence exists for their contribution.

Cards use the following short descriptions, mapped by stable existing registry ID. Preserve authoritative configuration/long descriptions in the detail pages.

- **Design style reviewer:** Checks visual consistency, user experience and accessibility against the approved design references.
- **Editorial content reviewer:** Checks author voice, reader value, factual meaning and publication claims.
- **Engineering quality reviewer:** Checks architecture, correctness, accessibility, performance, security and test evidence.
- **Evidence scout:** Finds relevant existing skills, context and evidence when discovery is genuinely broad.
- **Factory learning reviewer:** Examines repeated defects, acceptance gaps or measured inefficiency for reusable learning.
- **Quality escalation reviewer:** Resolves a specific disputed architecture, editorial, UX or verification decision.
- **SEO escalation reviewer:** Resolves a specific disputed SEO, routing, CDN or deployment issue.
- **SEO release reviewer:** Checks discoverability, metadata, canonical routes and cache-aware release evidence.

### Skills index
H1: Skills

Skills are reusable engineering knowledge. Explore the guidance that shapes each execution, when it is used and how learning carries forward into the next task.

Cards use the following short descriptions, mapped by stable existing registry ID. Preserve authoritative configuration/long descriptions in the detail pages.

- **Editorial identity:** Preserves author voice, factual meaning and publication permissions.
- **Factory outcome audit:** Independently verifies an iteration against its approved contract, implementation, evidence and acceptance checks.
- **Frontend architecture:** Guides component reuse, state ownership and rendering boundaries.
- **Software factory:** Coordinates bounded delivery, reuses existing capabilities and verifies acceptance.
- **Speaker content:** Maintains speaking appearances, recording links and slide decks from supplied material.
- **Visual regression:** Checks rendered output against explicit baselines at fixed viewport and theme settings.
- **Web experience design:** Guides responsive composition using existing typography, tokens and assets.
- **Web quality:** Diagnoses technical SEO and performance using reproducible measurements and budgets.

### Tools index
H1: Tools

Tools perform specific operations, collect measurements and verify outcomes. Explore what each tool does, how it participates in delivery and which usage is observable.

Cards use the following short descriptions, mapped by stable existing registry ID. Preserve authoritative configuration/long descriptions in the detail pages.

- **Shell:** Runs scoped repository commands and deterministic checks.
- **Browser verification:** Inspects rendered pages at fixed viewport and theme settings.
- **Native telemetry collector:** Records prompt lifecycle events and native counters in private canonical storage.
- **Factory acceptance checks:** Validates repository outputs and evidence independently of generated prose.
- **Factory telemetry report:** Validates canonical records and produces reviewed evidence for analysis.

### Capability detail templates
Back to corresponding index. Existing display name (H1); summary above; existing version/configuration if verified. H2 Purpose and responsibility; H2 How it participates; H2 Observed execution evidence; H2 Related capabilities. Agent page retains model/effort and review contracts where available; skill page retains activation conditions, versioned guidance and associations; tool page retains invocation details, runtime and observed direct resources. Use “Not measured” for unavailable metrics, never substitute zero. Keep full original evidence and references.

### Execution detail template
Back to Analytics; existing execution title; summary from actual task record; scope and timestamps; existing outcome and coverage; measured total and breakdown by native counters; model requests; observed activity; attribution limitations; related evidence and JSON. Keep existing values and tables. In D01c there is no new exclusive agent/skill/tool attribution. The prototype includes the published hook-verification total only as an example of layout. Do not invent accepted outcome or new provenance.

## Later-phase preview: D06

The `Future breakdown` tab in preview.html is a synthetic 1,000,000-token fixture to verify layout, nesting and interaction. It is not existing telemetry. Deliver D02 through D05 first. D06 must render inclusive and exclusive numbers without double counting. Direct model usage, root skills/tools and shared/unattributed buckets are visible. Preserve missing attribution and display monetary estimates only where supported. The fixture is a layout test, never a production fallback. See SEED.md for the attribution and accounting contract.

## Concrete acceptance evidence by PR

D01a: compare Learning/Improvement card computed surface/typography; compare paragraph and inline case study anchor font size/line-height; open all current learning/improvement entries, preserve every asset and link; validate shared CSS impact on all Factory routes and protected references. Review at 375/768/1440, both themes. D01b: compare header, metrics, featured case study and nav against relevant references, check all existing analytics filters/tables and historical figures byte-for-byte or normalized parity. D01c: verify each generated entity and execution page including deep links, data evidence, small-screen tables and no unknown-to-zero conversions. Each slice independently passes build, scoped tests, accessibility, SEO, independent review, 95/100 assessed target and hard gates from SEED.md. Commit and push early; publish PR at validated boundary. Use real screenshots from local build, not screenshots of this prototype as implementation evidence.
