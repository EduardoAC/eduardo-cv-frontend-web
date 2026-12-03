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

Pending. The exact manifest, branch baseline, source guardrails and M01–M08 are frozen above; subsequent entries must report observed evidence without changing these criteria.
