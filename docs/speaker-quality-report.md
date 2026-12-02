# Speaking publishing quality harness

**PASS for the local publishing gate. REVIEW for the proposed SEO pilot.** The work adds checks around the existing publishing system. The current catalogue, route and title choices, editorial content and public media paths are preserved. The pilot is a route-only dry run. Deployment and Search Console measurements are pending a separately authorised migration.

## Baseline and audit

Baseline `9363b87fa1d6cbec5ff4ce03217b924924c8c348`, macOS arm64, Node 24.12.0, npm 11.6.2, Next.js 16.1.6, Playwright 1.58.2. The initial sandboxed build could not fetch Inter. Both compared production builds fetched the existing font with network access and used `NEXT_PUBLIC_BASE_URL=https://eduardoac.dev`. The canonical source and fresh export contain 15 detail routes, 10 decks and the speaking hub. The hub lists 14 appearances. Both exports contain 658 static Cloudflare rules, including 653 generated speaker asset aliases. `npm run speaker:verify -- --inventory` records IDs, slugs, titles, descriptions, canonical/robots directives, sitemap dates and images, schema, internal links, recording URLs and public asset paths. Keep reports outside runtime assets.

| Audit | Reproduced observation and disposition |
| --- | --- |
| F01 | All 15 local details and hub have aligned self-canonicals, crawl access and sitemap membership. Production sitemap contains the same 16 speaking URLs. A synthetic no-media page proved the noindex path. The indexed Sharon demonstration has no inbound static link. Its exact discovery warning remains open. |
| F02 | Historical material varies in depth. The October 2024 and React Advanced May 2025 records contain page-specific background with no equivalent media package. Reassess reader intent and available sources editorially. |
| F03 | The payment-talk versions link to each other and to different technical articles. HalfStack links to the GenX API portfolio entry, historical demo and current project docs. The blog author entity resolves. Broader reciprocal article/project discovery is an editorial opportunity. |
| F04 | Publisher links are static. The YouTube embed requests the privacy-enhanced host after activation. Google video detection, canonical selection and eligibility are unverified. [Video SEO](https://developers.google.com/search/docs/appearance/video) |
| F05 | CityJS and Alicante share a `workKey` and original title and publish differentiated summaries, metadata and version links. Review other overlapping topics using their original sources. |
| F06 | The speaking hub says Staff Product Engineer and the blog author profile says Senior Frontend Engineer at super.xyz. Authority over the current description belongs to Eduardo. |
| F07 | The twelve static sitemap routes, including `/speaker`, change `lastmod` on a rebuild. Talk entries omit it. The hub’s known timestamp remains a visible warning. |
| F08 | All speaking HTML resolves checked ARIA ID references. The sampled mobile axe checks found no violations under the enabled WCAG A/AA rules. A corrupted heading reference failed the export gate. |
| F09 | The representative details load two or three images on initial view, with no original downloads or video frames. The JS transfer and simulated LCP remain opportunities. |
| F10 | Live home, speaking hub and sampled details show the modern menu with Speaking. Live About and Projects omit Speaking from their header menus. Both return 200. |
| F11–12 | Three pilot URLs are event-first. Their existing deck directories identify work and dates, and previews are numbered and usually descriptive. Technical-first naming has to earn its migration cost. |

Production spot checks returned 200 for the hub, three pilot routes, robots and sitemap. The previous CityJS April route returned a direct 301 to `/speaker/automating-api-contracts`. A historical Alicante slide download returned 301 then 200 as `image/png`. Results describe sampled public HTTP behaviour on 2 December 2026. Local checks inspect Pages configuration and cannot evaluate dashboard rules or future HTTP responses.

## Capability assessment and implementation

| Capability | Baseline | Decision |
| --- | --- | --- |
| Catalogue, event precision, work/appearance IDs, permissions, preview/download rules and article references | Satisfied | Keep the model, source exporter and incremental intake. Document derived indexability and require editorial review of rights and claims. Existing `shortTitle` and `premise` supply metadata and visible context. Independent SEO overrides would require a future runtime change. |
| Unsafe path and collision diagnostics | Partially satisfied | Tighten source path containment and identify the conflicting key or directory. Support one-record source checks while retaining catalogue-wide uniqueness. |
| Canonical, sitemap and robots, indexable discovery, schema, internal anchors and media | Partially satisfied | Keep Next generation as is. Inspect actual exported documents and reuse the HTML reader for the existing blog canonical check. |
| Compatibility of routes, assets and Cloudflare aliases | Partially satisfied | Extend native Git-ref checks with emitted redirect graph validation and a route-only planning mode. Derive historical asset rules from stable IDs. Use a previous exported `_redirects` when assessing edits to alias generation itself. |
| Static resource delivery, interaction, axe, protected captures and analytics | Satisfied in covered states | Keep native browser and image checks. Use reviewed captures for pixel assertions. Keep stable `appearance_id`, `work_id`, `talk_id`, deck and slide IDs. Existing page-view route values follow the public URL. |
| Mutation acceptance and compact machine evidence | Missing | Add literal fixture outcomes and controlled source, export, hosting and pixel violations. Report actionable evidence in JSON. |
| Independent review, rankings, Search Console, field CWV and publisher permission | Unverified | Record evidence gaps. Verify with the owner or the relevant public/first-party system before making claims. |
| Mandatory video schema, title length or keyword quotas | Not applicable | Use the current publisher-link contract and evidence-based editorial review. |

Reusing the pre-existing tests alone is cheapest, but they left crawl, graph and export blind spots and tied browser cost to every check. A generic site-wide validation platform would add policy adapters, operating cost and maintenance before a demonstrated second need. The selected approach promotes the already locked HTML parser to a direct dev dependency, reuses it in speaking and blog verification, and adds speaking-specific assertions in the existing npm/CI lifecycle. No second catalogue, model or runtime dependency was introduced.

| Files | Responsibility |
| --- | --- |
| `scripts/validate-speaker-content.js` | Source containment, uniqueness, diagnostics and scoped intake checks. |
| `scripts/lib/exported-html.js`, `scripts/verify-speaker-output.js`, `scripts/verify-blog-output.js` | Shared static HTML reading and speaking export inspection, with the existing blog verifier retaining its own rules. |
| `scripts/lib/speaker-compatibility.js`, `scripts/generate-speaker-redirects.js` | Evaluate redirect integrity, allow dry-run route planning and derive existing aliases by stable ID. |
| `tests/speaker-quality.test.mjs`, `tests/fixtures/speaker-quality-acceptance.json`, `tests/speaker.test.mjs` | Frozen outcomes, mutation replay, verified restoration and alignment on permanent redirects. |
| npm scripts, PR and Pages workflows | Run source and export gates in the build, compare the reviewed Git parent in CI, and run speaking journeys before release. |
| README, contract, pilot manifest and five owning skill references | Commands, interpretation, naming and evidence rules. Existing visual skill already covers protected captures and approval. |

## Verification

| Executed | Result |
| --- | --- |
| `npm run build` then `npm run test:speaker` at baseline | 21 tests passed. Blog source had 3 pre-existing image warnings and the export had 71 budget warnings. Image validator had zero warnings. |
| `npm run speaker:check` with the reviewed Git ref and baseline capture directory | The build and 66 tests passed, followed by a final `npm run test:speaker` with 69 passing tests. Static verification reported 0 errors and 2 known warnings. Image results and blog warning counts matched the baseline. |
| `npm run speaker:validate -- --id react-alicante-2026`, `npm run speaker:verify -- --inventory`, `npm run speaker:verify -- --plan docs/speaker-quality-pilot.json` | Intake and export passed. All six proposed permanent mappings passed dry-run validation. |
| `npm run lint`, `npm run typecheck`, `npm run worker:typecheck`, `npm run test:service-worker`, `git diff --check` | Passed locally. Five service-worker and legacy-route tests passed. |
| `node --test tests/speaker-quality.test.mjs` | 48 tests including suite containers. The gate caught all 35 frozen deterministic violations, three extra static/hosting violations, and the protected pixel mutation. Valid states passed after restoration. No surviving tested fault or false positive in the final run. |
| Existing blog budget check on a temporary export | An extra 150,007 bytes on a previously under-budget article produced its expected 252 KiB warning against the 220 KiB threshold. The warning count returned from 72 to 71 after restoring it. |

The source and export fixtures were authored in this task. An early runner assertion read the wrong child-process output property. Fixing that assertion left the frozen expected outcomes intact. The separate export fixture exercises built HTML, sitemap, robots and hosting files without running Next’s generation code. Subjective title, performance-claim, rights and overlap scenarios remain editorial. Video eligibility remains unverified.

The 16 speaking inventories matched after excluding the known hub build timestamp. All 102 exported HTML pages had identical static bodies and metadata, ignoring hydration scripts and resource hints. All public images, fonts, downloads, redirect rules and route filenames matched. Next regenerated build IDs and chunk references. The final build regrouped the same 1,155 top-level CSS rules into one fewer file, giving 2,915 files versus 2,916. Twelve build-generated sitemap dates changed. No catalogue, application or public asset source changed.

### Visual and delivery evidence

The native Chromium suite compared all 24 protected archive, filtered archive and invitation captures across four widths and both themes. It verified featured/latest composition, slide navigation and expanded view, downloads, recording activation, keyboard access, mobile axe and analytics consent/events. Of 74 review captures, 72 were byte-identical. Two AWS captures differed near the lower viewport edge. The AWS pairs matched with a fixed ready state in both themes. About, Projects and the blog author page also matched at mobile and desktop widths in both themes. A desktop light-theme home capture differed on the first pass and matched when visible images had loaded.

Three fresh Chromium contexts per route and build, 390 × 844, light theme, no service worker, with third-party requests blocked. Initial images all had dimensions. Image transfer and request counts matched in all samples. The final build transferred 11 fewer JS bytes per route, measured with loopback response overhead. No player or original was requested initially. Alicante attempted the privacy-enhanced player only after explicit activation. Chromium’s recorded no-input shift sums matched at 0.000 for the hub and about 0.026 for the details.

| Route | Initial images | Initial JS | Lighthouse mobile lab before → after |
| --- | ---: | ---: | --- |
| Speaking hub | 5 / 90,480 B | 11 / 709,016 → 709,005 B | — |
| JS Monthly July, slides only | 2 / 28,512 B | 13 / 730,345 → 730,334 B | score 65 → 75, LCP 7.66 → 6.72 s, CLS 0.022 → 0.022 |
| React Alicante, slides and video | 3 / 42,006 B | 13 / 730,345 → 730,334 B | score 73 → 76, LCP 7.36 → 6.42 s, CLS 0.025 → 0.025 |

Lighthouse 13.6.0 with Headless Chrome 158, default mobile simulation, one run per route on the baseline and the first validated candidate build. Equivalent request profiles and a noisy lab sample support preserving the delivery budget. The score and timing spread do not establish a speed gain. Existing blog size warnings remain. No project speaking-specific time budget or production field CWV was available.

### Execution cost

Five local process runs per operation using Node 24.12.0, a dry-run delivered talk, a synthetic one-slide approved deck, and a broken article reference corrected by replaying the valid request. Reproduce by running the same `speaker:intake` request through the baseline and current validator, using identical approved fixture inputs and no `--apply`.

| Comparable operation | Baseline median | Candidate median |
| --- | ---: | ---: |
| Dry-run intake without media | 58 ms | 57 ms |
| Dry-run intake with slides | 193 ms | 194 ms |
| Reject broken reference and rerun corrected fixture | 113 ms | 112 ms |
| Dry-run proposed route migration | No equivalent standalone gate | 56 ms |
| Inspect full speaking export | No equivalent standalone gate | 119 ms |

The baseline build and 21-test suite took 24.39 s and 25.37 s on this machine. One candidate `speaker:check` with visual comparison and 66 tests took 54.34 s. These single samples include different checks and process loads. Tokens, task time, interventions and historic correction savings are unverified. For a later comparison, run the same four task briefs and fixtures with the same tooling and acceptance criteria. Record task telemetry independently of command runtime, including whether each stop needed human intervention.

## Three-presentation pilot

The [dry-run plan](speaker-quality-pilot.json) covers the supplied candidate route slugs. It preserves all 187 unique preview, responsive preview and download paths on the three decks. None has a public deck PDF. Alicante’s existing historical media aliases remain in place. The detailed path inventory comes from the command above. No routing, metadata, redirect or asset changes were applied to the pilot.

Scores are editorial assessments based on the ordered weights in the [contract](speaker-quality-contract.md#editorial-scorecard). The vector order is fidelity, intent, clarity, differentiation, conciseness and consistency. SEO title scores exclude the common author suffix.

| Presentation and element | Existing score | Supplied proposal score | Evidence and judgement |
| --- | --- | --- | --- |
| Alicante · title | 68 (5/2/2/3/5/4) | 82 (3/5/4/5/4/4) | “From Isolation to Acceleration” is accurate but broad. The proposed “From 16s to Under 3s” omits Brazil and P90. Slide 26 reports an approximately 16.8 s starting point, about 5.6 s when SSG rolled out fully, then below 3 s after API work moved earlier. The July point is 2.4 s. Reject the supplied wording for metadata. “Payment iframe performance in Brazil at React Alicante 2026” scores 95 and keeps the claim in its sourced context. [Event publisher](https://frontieralicante.com/talks/2026) |
| Alicante · slug / directory | 75 / 75 | 96 / retained | Candidate route identifies topic, event and year. The existing dated directory ties the published slides and downloads to that exact version. |
| CityJS · title | 73 (5/2/3/4/4/4) | 81 (3/5/4/4/4/5) | Slide 22 reports Brazil trial P90 LCP 3.84 → 2.60 s and three-day weighted P90 overall load 6.59 → 6.62 s. “Optimising SPA Startup” blurs the earlier first rendering with overall readiness. “Showing the Vue cashier sooner with hybrid static rendering at CityJS London 2026” scores 96. [Event organiser](https://luma.com/wubadkjm) |
| CityJS · slug / directory | 75 / 75 | 83 / retained | The proposed route communicates SSG but gives startup a broad meaning and drops London. Preserve the dated directory and existing April/September version link. |
| HalfStack · title | 89 (5/4/4/4/5/5) | 98 (5/5/5/5/4/5) | The original uses “Shift left”. The proposal names the contract and client generation directly. Slides 5–6 show OpenAPI/Orval, slide 9 shares a package, and slide 18 calls GenX API “Coming soon”. Keep later CLI capabilities identified as later developments. [Official programme](https://halfstackconf.com/london/2025) |
| HalfStack · slug / directory | 75 / 95 | 95 / retained | Topic slug is clearer. “HalfStack 2025” is less specific than the London edition. The existing directory already names the work and exact date. |

The existing asset roots are `/slides/from-isolation-to-acceleration-2026-09-25/` (29 slides, 58 paths), `/slides/from-isolation-to-acceleration-2026-04-17/` (24 slides, 72 paths) and `/slides/shift-left-on-api-client-generation-2025-11-12/` (19 slides, 57 paths). Descriptive numbered stems already carry the slide subject. Generic opening/closing and recap names serve viewer navigation and offer little independent discoverability. Download names are longer to retain deck/date context. The plan retains filename scores for all paths because it retains the names and associations. The filename assessment rates descriptive and narrative preview stems 78–97 and generic opening/closing and recap stems 63. Responsive and download filenames take readability deductions for their added context. The comparison used approved catalogue captions and selected public slides. A full visual fact-check of every slide was outside this review.

Alicante and CityJS are related versions. Updating either route would require correcting version links, archive and featured or recording links, canonical, social metadata, sitemap and breadcrumb destinations. Alicante links to the Android WebView article. CityJS links to the initialisation and metrics articles. HalfStack links to continuous deployment, the Orval demo and GenX API project/context. Preserve stable record and slide IDs and monitor page-path continuity in analytics. Retain all three current URLs pending Search Console and backlink evidence. HalfStack is the strongest title-only candidate. The benefit of the three route moves remains unverified against their redirects and link-update cost.

## SEO assessment and next measurement

| Original category | Weight | Local and sampled public evidence points |
| --- | ---: | ---: |
| Technical SEO | 20 | 17 |
| Content quality and uniqueness | 20 | 16 |
| Search intent and topical authority | 15 | Unassessed |
| Information architecture | 10 | 8 |
| Internal linking | 10 | 8 |
| E-E-A-T and entity authority | 10 | 8 |
| Performance and UX | 10 | 6 |
| Structured data | 5 | 4 |
| Total | 100 | 67 / 85 assessed, 78.8% normalised |

This is a scoped engineering assessment before and after, using the same evidence and criteria. Confidence is high for export structure and compatibility within the tested scope, moderate for the editorial and lab judgements, and unavailable for query intent, ranking, demand, Search Console indexing and field performance. The harness’s effectiveness is the measured acceptance and mutation result. Projected naming benefits remain separate from the current SEO score.

Before a future move, capture the old URLs in Search Console URL Inspection, including Google-selected canonical and indexing status. Export at least 28 complete days of page and query clicks, impressions, CTR and position. Segment by device, country and search type. Record links and downloads with available backlink and analytics data. After rollout, verify each redirect chain and legacy download, publish the canonical sitemap and use URL Inspection for old and new URLs. Compare equivalent 28-day periods after recrawl and attribute old/new URLs to the same stable appearance ID. Use unaffected speaking routes as controls. Note conference and recording releases, seasonality, algorithm changes, low volume and any simultaneous content/nav changes. [Performance reporting](https://support.google.com/webmasters/answer/7576553) · [URL Inspection](https://support.google.com/webmasters/answer/9012289)
