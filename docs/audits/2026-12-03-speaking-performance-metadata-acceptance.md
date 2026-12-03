# Speaking performance metadata iteration · frozen acceptance

Status: Frozen before implementation. The final outcome audit and evidence will be recorded below after implementation.

## Contract and baseline

- Binding contract: `/Users/eduardo/Downloads/2026-12-03-approved-speaking-metadata-from-main.md`.
- Branch: `feature/speaker-performance-metadata`.
- Base ref and frozen SHA: `main` / `origin/main`, `82befba3f6358ecd3090bf2f0e753b96733544f7`.
- Previous accepted branch: `feature/speaker-engineering-authority-and-metadata`, integrated into main by PR #158. Its tree SHA and main's tree SHA were both `7df40d1938818c2c411bfc12c19c13d3019b6419` at branch creation. No commits will be replayed.
- Remote freshness: `git ls-remote --heads origin main` could not resolve `github.com`; local `main` and cached `origin/main` both point to the frozen base. No claim that the remote was freshly checked.
- Initial worktree: clean tracked files; pre-existing untracked owner material under `seo-factory-v2/` is preserved and excluded from this change.
- Runtime: repository requirement `.nvmrc` / `package.json` is Node `>=24.12.0 <25`; baseline checks use Node `24.14.0`.
- Baseline export: `node scripts/verify-speaker-output.js --json --inventory`, against the existing `dist/` export at the frozen base: 15 appearances, 1,017 redirects, 0 errors, 0 warnings. Full inventory saved outside runtime/tracked files at `/private/tmp/speaker-metadata-baseline.json`; normalized inventory SHA-256 `5e0d072019a6b51c1d02abcc81a6c56574084ee5af081c14bf5e5f740fb81845`.

## Exact approved metadata manifest

The catalogue's `seo.title` and `seo.description` remain the single application sources. The canonical, original conference title, event, recording, slide count and social image below are protected values from the binding contract and must match the frozen source/export.

| Route | Action | Exact title in HTML, Open Graph and Twitter | Exact description in all three channels | Protected identity and media |
|---|---|---|---|---|
| `/speaker/halfstack-vienna-2026` | Verify and retain | `Scaling a Payment Frontend: 20 Months of Engineering Evolution` | `How our team took a payment iframe from release trains to continuous deployment, tested real journeys, moved shared code into Nx and cut startup time in Brazil.` | H1 `The Little iFrame That Wanted to Become the Biggest Payment Platform`; HalfStack Vienna; canonical `https://eduardoac.dev/speaker/halfstack-vienna-2026`; recording `https://www.wearedevelopers.com/videos/100640-the-little-iframe-that-wanted-to-become-the-biggest-payment-platform`; 55 slides; image `https://eduardoac.dev/slides/the-little-iframe-2026-11-16/01-opening.webp`. |
| `/speaker/payment-iframe-performance` | Update metadata | `Optimising the Payment Frontend Critical Path: From 16s to Under 3s` | `Discover how we reduced P90 payment frontend startup time in Brazil from 16 seconds to under three by eliminating blocking operations, parallelising requests and introducing hybrid static rendering.` | H1 `From Isolation to Acceleration: Building the fastest payment platform on an iFrame`; React Alicante; canonical `https://eduardoac.dev/speaker/payment-iframe-performance`; recording `https://youtu.be/oW3AV8g2gSo`; 29 slides; image `https://eduardoac.dev/slides/payment-iframe-performance-2026-09-25/01-opening.webp`. |
| `/speaker/vue-hybrid-static-rendering` | Update metadata | `Improving Vue SPA Performance with Hybrid Static Site Generation` | `How we wrapped an existing Vue SPA with static generation to render the first screen earlier, and measured rendering separately from full cashier readiness.` | H1 `From Isolation to Acceleration: Building the fastest payment platform on an iFrame`; CityJS London; canonical `https://eduardoac.dev/speaker/vue-hybrid-static-rendering`; recording `https://www.youtube.com/watch?v=_UNpsNR2kxU`; 24 slides; image `https://eduardoac.dev/slides/vue-hybrid-static-rendering-2026-04-17/01-opening.webp`. |

No author, event, year, brand, keyword or other suffix is allowed in these three exact metadata titles. Full visible author attribution and author entities remain protected. The conference H1, schema identity and archive identity are not the editorial metadata title. Preserve the social image and card type, plus all body content, canonical URLs, redirects, media, slides, links, interactions and other pages' metadata.

## Frozen mandatory gates

| ID | Acceptance requirement |
|---|---|
| M01 | Independently extract decoded HTML, Open Graph and Twitter titles for all three pages; exact equality to the manifest, with no suffix or wording drift. |
| M02 | Extract the three description channels for each page; exact equality to the manifest and source-fidelity verification. Any source conflict blocks that page's edit. |
| M03 | One editorial title and the existing description field per appearance; no redundant application fields or unnecessary abstraction; retain legitimate existing metadata capabilities. |
| M04 | Evidence distinguishes Vienna's 20-month engineering journey, Alicante's combined Brazil P90 startup outcome, and CityJS's isolated Vue rendering experiment. Do not attribute Alicante's end-to-end result to CityJS or to static rendering alone. |
| M05 | Compare protected output and identity to the baseline; preserve visible attribution, media, slide order/downloads, links, interaction, analytics, schema, layout, archive, invitation, featured talks and recording surfaces. |
| M06 | Verify branch/base isolation, previous-branch preservation and scope. Compare generated metadata for every page to the frozen baseline; only authorised metadata may change and Vienna remains unchanged if compliant. |
| M07 | Persist genuinely reusable learning in existing tracked guidance or acceptance fixtures where justified; avoid duplicate or page-specific universal rules. |
| M08 | Distinct read-only outcome audit, applicable passing checks, full gate matrix, repair history, incremental benchmark and final evidence-only reconciliation. |

## Source evidence boundary

- Vienna: accepted catalogue description and detail narrative retain four connected changes across 20 months: continuous delivery, outside-in testing, shared packages/Nx and customer startup performance. The appearance already has the exact approved metadata.
- Alicante: approved deck slides 7 and 26 frame customer wait and the combined rollout metric; slides 16–17 move feature-flag eligibility off startup while preserving payment-time checks; slides 19–20 move data fetching to the parent so it overlaps cashier initialisation; slide 24 prepares first-screen output at build time. The deck states the below-three-second P90 point follows a sequence of changes, not static rendering alone. Authored detail records the combined Brazil P90 startup change from around 16 seconds to under three.
- CityJS: approved deck slides 20–22 show the existing Vue SPA with an SSG wrapper, pre-rendered useful HTML before hydration, P90 LCP moving from 3.84s to 2.60s, and three-day weighted P90 overall load time moving from 6.59s to 6.62s. Authored detail distinguishes first-screen rendering from full cashier readiness and does not claim Alicante's combined result.

## Implementation and audit record

### Verdict

**BLOCKED.** The product implementation passes M01–M07. M08's read-only outcome audit and benchmark entry are recorded, but the required incremental token and reasoning measurements are not exposed by this session, so the requested lower-consumption result cannot be verified. No product defect remains open.

Product output was checked against the local static export only. Production deployment, indexing, traffic, ranking, playback and growth were not assessed.

### Evidence boundary

- Audit date: 2026-12-03 11:42 UTC.
- Branch: `feature/speaker-performance-metadata`.
- Frozen baseline: `main` / cached `origin/main`, `82befba3f6358ecd3090bf2f0e753b96733544f7`.
- Audited implementation candidate: `18a50b682eb8a3bf753964ca6a617b2a89597239`.
- Previous feature branch remains at `c5162d4bff6fbf2a4344bc05952002636f727163`; its tree still matches main. It was merged through PR #158 and this branch has no stacked dependency.
- The audit was a distinct, read-only verification pass in the same conversation context, not a fresh independent model session. The exact served model and reasoning effort are unavailable.
- Environment: Node `24.14.0`; generated local `dist/` export; no deployed SHA or analytics access.
- `git ls-remote --heads origin main` failed because this environment could not resolve `github.com`. Local `main` and cached `origin/main` match the frozen base; remote freshness is not claimed.
- Pre-existing untracked `seo-factory-v2/` owner material remains untouched and outside the candidate diff.

### Mandatory acceptance matrix

| ID | Observed evidence | Status |
|---|---|---|
| M01 Exact titles | A second extraction using Python `HTMLParser(convert_charrefs=True)` read generated HTML for all three routes. HTML `<title>`, `og:title` and `twitter:title` equal each frozen value exactly. The acceptance harness also rejected author-suffix drift in all three title channels for all three approvals. | PASS |
| M02 Exact descriptions | Generated `meta[name=description]`, `og:description` and `twitter:description` equal each frozen value exactly. Alicante's deck and authored record support the full description; CityJS's deck and authored record support its first-screen/readiness distinction. No source conflict found. | PASS |
| M03 Single source | The two records use their existing `seo.title` and `seo.description` fields. The existing caller and native verifier gained only a scoped per-appearance standalone-title exception. No `htmlTitle`, duplicate application field, schema refactor or global branding change was added. | PASS |
| M04 Differentiation | Vienna remains the accepted four-part engineering journey across 20 months. Alicante describes combined Brazil P90 payment-frontend startup work; CityJS describes the separate Vue SSG rendering experiment. The text does not assign Alicante's combined result to CityJS or to static rendering alone. | PASS |
| M05 Protected functionality | Full native inventories contain 16 entries (speaker hub plus 15 appearances). Relative to the frozen inventory, only title, description and their Open Graph/Twitter copies changed on Alicante and CityJS. Vienna and every other page are unchanged across all inventory fields. H1, canonical, schema, author, recording, slide/media paths, links, card type and image remain unchanged. The independently parsed generated pages retain the visible full author name. The full speaker interaction and accessibility suite passes. | PASS |
| M06 Branch scope | The new branch descends from the frozen main SHA. The candidate diff contains only the acceptance report, speaker metadata caller, two approved appearance metadata values, native verifier and focused acceptance fixture/test. The previous branch ref is unchanged. | PASS |
| M07 Reusable learning | Existing project context and skills already cover exact owner approval, metric scope, per-page branding and minimal architecture, so no generic guidance was duplicated. The tracked fixture now pins all three exact title/description pairs, rejects suffix drift in HTML/OG/Twitter and protects the default suffix on an unrelated talk. | PASS |
| M08 Verified outcome and incremental benchmark | A distinct self-review audit, all product checks and an evidence-only report/benchmark are complete. The benchmark entry transparently records unavailable usage rather than inventing values. Since this mandatory gate also requires the actual incremental model/effort and token figures, missing session telemetry prevents verification. | BLOCKED |

Coverage: 7 of 8 mandatory gates pass; M08 is blocked by unavailable usage evidence. This is an evidence blocker, not a failure of the rendered metadata.

### Exact generated metadata

All values below were independently extracted from generated HTML after entity decoding. For each row, the listed title is the exact value of `<title>`, `og:title` and `twitter:title`; the listed description is the exact value of `meta[name=description]`, `og:description` and `twitter:description`.

| Route | HTML title = OG title = Twitter title | HTML description = OG description = Twitter description |
|---|---|---|
| `/speaker/halfstack-vienna-2026` | `Scaling a Payment Frontend: 20 Months of Engineering Evolution` | `How our team took a payment iframe from release trains to continuous deployment, tested real journeys, moved shared code into Nx and cut startup time in Brazil.` |
| `/speaker/payment-iframe-performance` | `Optimising the Payment Frontend Critical Path: From 16s to Under 3s` | `Discover how we reduced P90 payment frontend startup time in Brazil from 16 seconds to under three by eliminating blocking operations, parallelising requests and introducing hybrid static rendering.` |
| `/speaker/vue-hybrid-static-rendering` | `Improving Vue SPA Performance with Hybrid Static Site Generation` | `How we wrapped an existing Vue SPA with static generation to render the first screen earlier, and measured rendering separately from full cashier readiness.` |

### Source fidelity and architecture

- Vienna remains unchanged. Its catalogue narrative at `content/speaker/appearances.json:1022` describes the four constraints; its approved metadata remains at lines 2126–2127.
- Alicante's approved description is supported by the authored combined P90 statement at `content/speaker/appearances.json:2146` and source slides 7, 16–17, 19–20, 24 and 26. In particular, slide 26 shows the approximately 16.8-second P90 starting point and a later below-three-second point after a sequence of changes; it does not attribute the endpoint to static rendering alone. The approved images inspected were `public/slides/payment-iframe-performance-2026-09-25/07-measure-customer-view.webp`, `16-blocking-feature-flags.webp`, `17-remove-blocking-flags.webp`, `20-parent-page-prefetch.webp`, `24-build-time-rendering.webp` and `26-performance-result.webp`. Its exact SEO fields are at lines 2727–2728.
- CityJS authored detail at `content/speaker/appearances.json:3403` reports P90 LCP improving from 3.84s to 2.60s while three-day weighted P90 overall load time moves from 6.59s to 6.62s. Slides 20–22 show the static wrapper, useful HTML before hydration, and those separate measures. Inspected assets: `public/slides/vue-hybrid-static-rendering-2026-04-17/20-ssg-wrapper-boundaries.webp`, `21-first-paint-and-hydration.webp` and `22-hybrid-trial-results.webp`. Exact SEO fields are at lines 3979–3980.
- The chosen architecture reuses `seo.title` as the editorial source and the existing caller in `app/speaker/[slug]/page.tsx:25,35`; the caller skips the author suffix for only the three approved standalone titles. `SpeakerContent` and its default branding helper remain unchanged. The native verifier mirrors that small exception at `scripts/verify-speaker-output.js:18,216`.

### Validation and protected output

- Baseline native inventory: 15 appearances, 1,017 redirects, 0 errors and 0 warnings. Normalised inventory SHA-256: `5e0d072019a6b51c1d02abcc81a6c56574084ee5af081c14bf5e5f740fb81845`.
- `npm run speaker:validate -- --id react-alicante-2026` — pass.
- `npm run speaker:validate -- --id cityjs-london-2026` — pass.
- `npm run build` (through `npm run speaker:check`) — pass; post-build speaking verifier reports 15 appearances, 1,017 redirects, 0 errors and 0 warnings. Blog/image validation had warning-only output unrelated to this metadata scope.
- The first `npm run speaker:check` test attempt hit sandbox `EPERM` when browser tests opened a loopback server. The full `npm run test:speaker` was rerun with local-server access and passed all 110 tests, including browser journeys, mobile accessibility, both themes, exact-channel negative controls and the unrelated-page author-suffix control.
- `npm run lint` — pass. `npm run typecheck` — pass. Type generation briefly rewrote `next-env.d.ts`; that generated-only line was restored to its frozen-base content and is absent from the candidate diff.
- Independent generated-inventory comparison: 16 entries; exactly six allowed fields changed on each of Alicante and CityJS (HTML title/description and four OG/Twitter copies), with no other differences. Vienna and all 13 other appearance routes plus the hub are unchanged.
- No screenshot run was needed: the implementation changes only `<head>` metadata and the metadata caller, not visible body rendering, assets or layout. Existing browser and accessibility journeys passed.

### Repair history and commits

| Round | Candidate | Result | Repair |
|---|---|---|---|
| Initial implementation | `18a50b682eb8a3bf753964ca6a617b2a89597239` | Product gates M01–M07 pass; M08 usage evidence blocked | 0 correction rounds; no product defect found. |

- `c8d0ba3` — freeze acceptance and base evidence.
- `3607a9c` — implement the exact Alicante critical-path metadata and acceptance coverage.
- `18a50b6` — implement the exact CityJS hybrid-rendering metadata and acceptance coverage.
- Audit/report and benchmark changes are evidence-only and follow the audited implementation candidate. No push, merge or deploy occurred.

### Benchmark integrity and limitation

The separate benchmark entry is in `docs/software-factory/benchmarks/token-usage.md` under `speaker-performance-metadata-2026-12-03`. Exact token counters, served-model variant, reasoning effort, reliable call counts and elapsed telemetry are unavailable in this session. The entry marks each unavailable field explicitly; it does not use zero or estimated values. No claim of lower effort, lower token use, cost improvement, traffic or growth is made. This is the controlling M08 blocker.
