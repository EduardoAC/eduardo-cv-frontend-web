# AWS speaking migration and catalogue URL audit

The reviewed baseline was `cca3abe`. The catalogue contained 15 appearances. The baseline static export was preserved before editing and passed the existing export check. The candidate ships the approved AWS page and dated deck move, with the original conference identity, recording, deck revision, slide fragments and analytics scope preserved. Only one HTML route and its metadata changed across 102 exported pages.

| Surface | Before | Candidate |
| --- | --- | --- |
| SEO title | Migrating a payment frontend to dedicated AWS \| Eduardo Aparicio Cardenes | Multi-Tenant Frontend Migration on AWS: From Console to Terraform \| Eduardo Aparicio Cardenes |
| Meta description | We moved a live payment frontend from shared AWS infrastructure to dedicated stacks, one jurisdiction at a time. Running both in parallel let us switch each market back without another release. | How we migrated a live payment frontend from shared, manually managed AWS infrastructure to dedicated, jurisdiction-owned Terraform stacks with zero production incidents. |
| Canonical | `https://eduardoac.dev/speaker/aws-ug-uk-2026` | `https://eduardoac.dev/speaker/aws-multi-tenant-frontend-migration-from-console-to-terraform` |
| Deck directory | `/slides/zero-incidents-aws-migration-2026-11-18/` | `/slides/aws-multi-tenant-frontend-migration-from-console-to-terraform-2026-11-18/` |

## Editorial evidence

The page explains the move to dedicated accounts and jurisdiction-owned stacks alongside the move from manual Console changes to reviewed Terraform. It includes the approved introduction, five background sections, eight ordered playbook steps, five takeaways and conclusion. The original H1 remains “Zero Incidents, €300M+ in Monthly Deposits: Migrating a Multi-Jurisdiction Frontend from Shared to Dedicated AWS.” The copy credits Pavel Baturko and both contributing teams.

The publisher confirms the title, 18 November 2026 date and both transformations. The 48-slide presentation corroborates architecture and shared WAF/CloudFront Functions (slides 12–13), alias constraints and browser origins (19–22), dual deployment and rollout (25–32), legacy cutovers and retirement (35–45), and the playbook (46). Slide 32 scopes the 97.2% figure to CDN requests in the seven days before the final move. Slides 38 and 44 distinguish legacy-hostname interruptions from zero attributed production incidents and zero rollbacks. Slide 45 separately records a sequencing gap as a lesson. The copy uses the owner-approved 17-month ticket-to-closure chronology and rationale on avoiding early abstractions. The separately named 41-page presenter-notes PDF was unavailable for independent cross-checking. No private notes or new source files were published. [AWS User Group UK session and recording](https://awsuguk.org/videos/eduardo-aparicio-cardenes-18-11-2026/)

The AWS talk follows the complete cutover and retirement playbook. The AWS article gives the written architectural rationale. Vienna covers four dimensions of Player Cashier’s wider engineering evolution. Four approved anchors link the AWS talk, article and Vienna in both directions. Talk references use the stable appearance IDs. The article uses its existing Markdown link format. CityJS remains the Vue hybrid rendering experiment, Alicante the broader production iframe critical path, July JS Monthly the outside-in method, HalfStack London generated SDK ownership and releases, and Automating API Contracts agreement and generation before implementation.

## URL review

All 15 candidate detail pages returned direct `200` with matching canonicals in the Wrangler preview. All ten old page variants for the five recent moves returned one `301` to their direct final target. The static verifier confirmed sitemap, social tags, breadcrumbs and structured data. The public read-only checks sampled the Cloudflare London edge on 2 December. The four new canonical paths below returned `404` with `CF-Cache-Status: MISS`. Their old unslashed URLs returned self-canonical `200` and their slash variants returned `308` to the old URL. The April migration returned `301` for both old variants and `200` at the new URL. The other ten candidate URLs returned self-canonical `200` publicly. This establishes the observed release state at one edge.

| Old stem under `/speaker/` | Candidate or released stem | Local old + slash → target | Public target |
| --- | --- | --- | --- |
| `aws-ug-uk-2026` | `aws-multi-tenant-frontend-migration-from-console-to-terraform` | 301 → 200 | 404 · `a63dd1aaadc1a56d-LHR` |
| `cityjs-london-2026` | `vue-hybrid-static-rendering` | 301 → 200 | 404 · `a63dd1ab9f57a56d-LHR` |
| `react-alicante-2026` | `payment-iframe-performance` | 301 → 200 | 404 · `a63dd1aaab0ccd3d-LHR` |
| `jsmonthly-london-july-2026` | `outside-in-testing-at-system-boundaries` | 301 → 200 | 404 · `a63dd1aabe936dcf-LHR` |
| `cityjs-jsmonthly-april-2025` | `automating-api-contracts` | 301 → 200 | 200 · `a63dd1ac98f8a56d-LHR` |

The scorecard below uses the previous six weights. Unchanged paths carry their prior ratings. Recent path and AWS scores are editorial assessments of discoverability and fit. The site-wide SEO score from the previous rollout used a broader evidence mask. There is no comparable new site-wide score or measured Search Console outcome. [Prior inventory](speaker-seo-audit-2026-12-02.md#inventory-and-editorial-assessment) · [Prior migration scores](speaker-tactical-seo-2026-12-02.md#comparable-scores)

| Current candidate slug | Score | Editorial finding |
| --- | ---: | --- |
| `aws-multi-tenant-frontend-migration-from-console-to-terraform` | 98 | The change in infrastructure management and the frontend migration are clear. The title and page supply the dedicated ownership outcome. |
| `vue-hybrid-static-rendering` | 95 | Names the distinctive Vue rendering approach. |
| `payment-iframe-performance` | 95 | Names the production problem that unites the wider rollout. |
| `outside-in-testing-at-system-boundaries` | 96 | Names the method and where to apply it. |
| `automating-api-contracts` | 93 | Names the transferable contract-first workflow. |
| `mentorship-at-scale` | 89 | Clear subject and useful episode identity. |
| `building-payment-confidence-2026-02-26` | 81 | Names the domain and goal. The dated label leaves integration testing implicit. |
| `moving-fast-with-confidence-2026-02-20` | 68 | Historical title and date. The delivery workflow is implicit. |
| `can-ai-take-this` | 71 | Recognisable episode title with a broad AI topic. |
| `halfstack-vienna-2026` | 75 | Accurate event identity with little subject detail. The four-part engineering evolution supports a future topic-led proposal. |
| `halfstack-london-2025` | 75 | Accurate event identity. Lifecycle ownership and releasing generated clients are absent from the URL. |
| `react-native-london-may-2025` | 75 | Strong historical identification. The experimentation and engineering guardrails are implicit. |
| `react-advanced-london-may-2025` | 75 | Identifies an appearance with a short outline. More evidence would help distinguish it from April and HalfStack London. |
| `jsmonthly-london-october-2024` | 75 | Identifies the historical metrics appearance. The companion article gives readers the deeper treatment. |
| `sharon-hack-the-visual-2015` | 75 | Names the historical project, with discovery through its Projects card. |

For AWS, ratings are ordered fidelity, intent, clarity, differentiation, conciseness and consistency. The earlier audit gave the title 95. Its later retrospective scored the same title 89 when reviewing the source and reader question together. The comparison below reuses that stricter title assessment and the unchanged route and directory baseline.

| Surface | Before | Candidate | Reason for change |
| --- | --- | --- | --- |
| SEO title | 5/4/4/4/5/5 · **89** | 5/5/5/5/4/5 · **98** | Multi-tenant scope and an explicit operating-model change distinguish the talk from the article. |
| Public path | 5/2/3/4/5/4 · **75** | 5/5/5/5/4/5 · **98** | The 61-character stem communicates platform, architecture, domain, journey and operating models. |
| Dated deck directory | 5/4/4/4/4/5 · **87** | 5/5/5/5/3/5 · **96** | The descriptive stem and event date identify the published revision, with a longer basename. |

## Compatibility and quality

- The initial plan passed before moving routes or files. The expanded plan used the frozen catalogue and export to check responsive covers. The saved export had 858 static rules. The candidate has 1,017 static and zero dynamic rules. That leaves 983 static and 100 dynamic slots. The longest declaration is 393 characters. All previous sources were retained and the 289 older AWS aliases now point directly to final assets. [Cloudflare Pages redirect limits](https://developers.cloudflare.com/pages/configuration/redirects/)
- The AWS move includes 48 previews, 48 `-768w` previews, 48 original PNGs and three rendered cover variants. The broader audit uncovered ten more rendered cover URLs across the previous CityJS, Alicante and July moves. The generator reuses its output-path and width calculations to redirect all 13 cover variants and removes stale copies from the generated export. All 157 checked media paths matched the prior exported SHA-256 values. Wrangler 4.108.0 with compatibility date `2026-07-06` served 448 changed sources as direct `301` and 158 distinct targets as `200`, including MIME and served-byte checks. The old AWS slash URL preserved `#slide-eight-steps` and downloaded its matching PNG in Chromium.
- Full speaking gate passed **79 tests**. The controlled faults covered malformed XML, missing slash and responsive variants, missing generated cover mapping, removed historical alias, wrong canonical, migration identity changes and swapped playbook steps. The strict `xmllint` check, ESLint and five service-worker tests passed. The production build ran TypeScript checks. The existing hub `lastmod` warning, three blog source warnings and 71 blog output warnings remain.
- All 24 protected archive, filtered archive and invitation captures matched. The digest over the file hashes is `26fe1ffa402d74a762eb7b4194fd7d274e072a2d4bfb5063adc69ba0f292d62c`. No baselines were replaced. The browser suite verified the featured talk, latest previews, keyboard, slides, sharing, recording and analytics. The affected pages were also reviewed at 320, 390 and 1440 in both themes with no horizontal overflow. Sampled axe checks passed for the AWS detail and Vienna. The article has the same two existing dark-theme contrast findings on unchanged links in both exports.
- Three interleaved Chromium 145 samples per page and build used 390 × 844, fresh contexts, local-only traffic, blocked service workers, 50 ms latency and 2× CPU throttling. Baseline requests used `http://127.0.0.1:63736` and candidate requests `http://127.0.0.1:63737` with the respective path in the table or unchanged path. Every navigation returned `200` directly. The AWS cover and other initial image requests were unchanged at two images and 45,174 bytes. AWS initial JS was 719,714 → 720,027 bytes, HTML 132,761 → 160,738 bytes. The hub, Vienna, article and Experience retained the same initial image counts and bytes. No slide originals or recording players loaded initially.
- Three Lighthouse 13.6 mobile runs per build with Chrome 158 had AWS LCP median 7.38 s (7.31–7.81) → 2.10 s (2.10–2.11). CLS moved from 0.0235 to 0.0082. The reported LCP element changed from the recording poster to introduction text because the approved introduction changes the mobile fold. The runs describe the sampled page composition and lab conditions. They establish neither a like-for-like image rendering gain nor a field result. The subsequent cover-redirect fix changed export rules and stale assets only.

After an authorised release, use ordinary GETs for the five current canonical routes, both historical variants and representative media across the four moved decks. Record the first status and `Location`, terminal status and URL, content type, `CF-Cache-Status`, `Age` where present and `CF-Ray`. Compare AWS previews, `-768w`, rendered `srcset` covers and PNGs with the release checksums. Recheck the hub previews, AWS article, Vienna, Experience, sitemap and the preserved slide fragment. A fresh query can help diagnose edge caching after checking the ordinary public URL. This task ran local and read-only production checks.

## Tracked software factory improvements

| Tracked file | Layer | Durable change and validation |
| --- | --- | --- |
| `AGENTS.md` | Rules | Every completion reviews reusable findings and verifies their tracked home. The rule points to the existing workflow. |
| `.agents/context/project.md` | Owner preferences | Captures topic-led discovery, conference identity and meaningful length trade-offs. |
| `.agents/context/speaker.md` | Intake | Replaces the separate short-deck-slug recommendation with the shared naming workflow. |
| `.agents/skills/editorial-identity/SKILL.md` | Editorial | Preserves contributors, scope, shared boundaries and evidence when differentiating related work. |
| `.agents/skills/speaker-content/SKILL.md` | Source fidelity | Uses event-version evidence through the conclusion, distinguishes notes from public evidence and records unavailable sources. |
| `.agents/skills/frontend-architecture/SKILL.md` | Compatibility | Verifies stable IDs and rendered `srcset` URLs against actual exports. The missing-cover fixture exercises the new contract. |
| `.agents/skills/web-quality/references/seo.md` | Naming and rubric | Adds operating-model and technology-role analysis, reader comparison and migration costs. The six weights and 0–5 scale stay comparable. |
| `.agents/skills/software-factory/SKILL.md` | Closeout | Replaces the feedback-only trigger with a tracked evidence review. |
| `.agents/skills/software-factory/references/delivery.md` | Replay | Specifies frozen source inputs, fresh evaluation arms, elapsed cost and Git persistence checks. |
| `scripts/lib/speaker-compatibility.js`, `tests/speaker-quality.test.mjs`, `tests/fixtures/speaker-quality-acceptance.json` | Gates | Protect migration identity and actual responsive cover paths and record controlled failures. The pre-existing redirect and export gate handles the new coverage. |

The guidance changes at `b3306ee` add 1,876 bytes across the nine rule, skill and context files. The more detailed naming and evaluation material stays in references loaded on demand. The later cover fix adds one clarification to the architecture skill. Relative guidance links resolved. Effective ignore checks found no exclusions for the learning files. This report has one exact allow-list entry under the existing `docs` policy. No force-adds were used.

## Source-backed naming replay

Both arms used the same frozen source revision `cca3abe`, six scoring weights and seven cases. The Nginx article was held out from guidance development. The original arm used a fresh agent context with the tracked baseline skills and finished in about 131 seconds. It identified distinct reader needs and reported no unsupported proposed-title claims. The attempted second fresh context for the revised guidance hit the environment’s usage limit. The updated arm was therefore replayed within the task using the frozen public source, so the evaluator knew the project history and the result has lower evidential weight. Approved production names were excluded from the agent brief. No benchmark names were applied to unrelated content.

| Case and evidence | Baseline title proposal and score | Revised workflow proposal and score |
| --- | --- | --- |
| AWS · slides 12–13, 25–32 and 44–46 | Migrating a Payment Frontend from Shared to Dedicated AWS Accounts · 97 | Migrating a Multi-Tenant AWS Frontend to Dedicated Accounts and Reviewed Terraform · 98 |
| CityJS · slides 17–23 | Profiling Payment Iframe Startup and Trialling Hybrid Static Rendering · 94 | Showing a Vue Payment Iframe Sooner with Hybrid Static Rendering · 98 |
| Alicante · slides 9, 15–26 and 28 | Shortening Payment Iframe Startup on Slower Devices and Networks · 95 | Shortening a Payment Iframe’s Startup Critical Path in Production · 98 |
| July JS Monthly · slides 14–18 and 24–30 | Outside-In Testing for Critical User Journeys · 97 | Outside-In Testing at System Boundaries · 100 |
| Vienna · slides 16, 24, 32, 50 and 53 | Scaling a Payment Iframe Through Four Engineering Changes · 89 | How a Payment Frontend Evolved Across Delivery, Confidence, Maintainability and Performance · 92 |
| HalfStack London · slides 8–17 | Orchestrating Generation and Releases for Shared API Clients · 96 | Owning and Releasing Generated API Clients as a Shared SDK · 100 |
| Nginx article · Background, transition and pipeline | Moving React Microfrontends from Nginx to S3 and CloudFront · 98 | Moving React Microfrontends from Nginx to S3 and CloudFront · 98 |

The revised walkthrough scores 97.7 on average versus the baseline evaluator’s 95.1. The stronger distinctions in this sample are reviewed Terraform as the AWS operating model, first-screen rendering versus overall readiness, outside-in as a transferable method, and SDK ownership versus contract design. The Vienna alternative remains long and gives up its evocative narrative title for search-facing wording. The revised walk confirms seven viable keep or metadata-only recommendations from the frozen inputs, which lack backlink and demand evidence for broader moves. The owner’s explicit AWS release decision and full compatibility plan belong to implementation. The article still describes an earlier hosting move with a manual production gate. No evidence supports a fully automated rollout, guaranteed readiness gains from SSG, current GenX features based on the 2025 talk, or a zero-downtime generalisation. No measured score regression arose in the sample. Different evaluators and unavailable independent revised results prevent attributing the difference to the guidance alone. The baseline evaluator counted 48,585 bytes of extracted slide fields from 207 records. The in-task replay reviewed the same source revision and logged roughly two minutes of wall time during delivery. Token telemetry and measured owner-intervention changes were unavailable.
