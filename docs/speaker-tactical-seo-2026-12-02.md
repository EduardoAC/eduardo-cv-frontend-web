# Tactical speaking SEO optimisation — 2 December 2026

**Locally verified.** Four approved metadata and detail updates, three route and media migrations, and the scoped contextual links are present in the candidate export. The ordinary production smoke checks verified recovery on the currently published URLs at the Cloudflare Amsterdam edge. The candidate was neither deployed nor used to invalidate the cache.

The [verification record](speaker-tactical-seo-evidence-2026-12-02.json) contains the exact before-and-after rendered titles, descriptions, introductions, background paragraphs, takeaways, Vienna sections and social tags. It also contains each HTTP response, redirect and media checksum.

## Production recovery

All 20 requests were ordinary canonical GETs without query parameters. Each returned 200 directly, with the original requested URL as its final destination. Each final response reported `CF-Cache-Status: EXPIRED` and an Amsterdam `CF-Ray`. The verification record contains the exact `CF-Ray`, cache directives and any reported age for each request. Other edge locations and the new production URLs remain unverified.

| Production path | Status | Content type |
| --- | ---: | --- |
| `/speaker` | 200 | `text/html; charset=utf-8` |
| `/speaker/aws-ug-uk-2026` | 200 | HTML |
| `/speaker/halfstack-vienna-2026` | 200 | HTML |
| `/speaker/react-alicante-2026` | 200 | HTML |
| `/speaker/jsmonthly-london-july-2026` | 200 | HTML |
| `/speaker/cityjs-london-2026` | 200 | HTML |
| `/speaker/halfstack-london-2025` | 200 | HTML |
| `/speaker/react-native-london-may-2025` | 200 | HTML |
| `/speaker/react-advanced-london-may-2025` | 200 | HTML |
| `/speaker/automating-api-contracts` | 200 | HTML |
| `/speaker/jsmonthly-london-october-2024` | 200 | HTML |
| `/speaker/moving-fast-with-confidence-2026-02-20` | 200 | HTML |
| `/speaker/building-payment-confidence-2026-02-26` | 200 | HTML |
| `/speaker/mentorship-at-scale` | 200 | HTML |
| `/speaker/can-ai-take-this` | 200 | HTML |
| `/speaker/sharon-hack-the-visual-2015` | 200 | HTML |
| `/slides/zero-incidents-aws-migration-2026-11-18/01-opening.webp` | 200 | `image/webp` |
| `/slides/building-confidence-at-the-boundaries-2026-07-23/01-opening.webp` | 200 | `image/webp` |
| `/slides/moving-fast-with-confidence-2026-02-20/01-opening.webp` | 200 | `image/webp` |
| `/slides/building-payment-confidence-2026-02-26/01-opening.webp` | 200 | `image/webp` |

## Editorial and URL changes

The generated titles below carry the existing ` | Eduardo Aparicio Cardenes` suffix exactly once. SEO fields and the detail introduction are independent of the original H1, breadcrumb label and archive premise. The original source and recording attribution, stable appearance and work IDs, deck IDs, slide fragments and analytics identity inputs are preserved.

| Appearance | Previous SEO title | Approved SEO title |
| --- | --- | --- |
| CityJS London | From Isolation to Acceleration at CityJS London 2026 | Vue.js Web Performance with Hybrid Static Site Generation — CityJS London 2026 |
| React Alicante | From Isolation to Acceleration | Optimising Payment iframe Performance: A Production Case Study — React Alicante 2026 |
| JS Monthly July | Building Confidence at the Boundaries | Outside-In Testing: Building Confidence at System Boundaries — JS Monthly London 2026 |
| HalfStack Vienna | The Little iFrame at HalfStack Vienna | Scaling a Payment Frontend: 20 Months of Engineering Evolution — HalfStack Vienna 2026 |

The descriptions and visible sections match the approved copy. CityJS retains the April rollout share, network measurements and P99 watchpoint. Its first-rendering gain and broadly flat overall readiness remain distinct. Alicante retains the personal event attribution and describes the combined P90 result. July JS Monthly teaches the method and points to February’s worked example. Vienna uses the existing detail layout with four semantic subsections. Its figures were checked against slides 16, 24, 32 and 50 and its engineering summary against the deck’s final section. CityJS slides 21–22 verify the Vite wrapper, hydration and metric distinction.

| Stable appearance ID | Previous → candidate path under `/speaker/` | Previous → candidate directory under `/slides/` |
| --- | --- | --- |
| `cityjs-london-2026` | `cityjs-london-2026` → `vue-hybrid-static-rendering` | `from-isolation-to-acceleration-2026-04-17` → `vue-hybrid-static-rendering-2026-04-17` |
| `react-alicante-2026` | `react-alicante-2026` → `payment-iframe-performance` | `from-isolation-to-acceleration-2026-09-25` → `payment-iframe-performance-2026-09-25` |
| `jsmonthly-london-july-2026` | `jsmonthly-london-july-2026` → `outside-in-testing-at-system-boundaries` | `building-confidence-at-the-boundaries-2026-07-23` → `outside-in-testing-at-system-boundaries-2026-07-23` |
| `halfstack-vienna-2026` | `halfstack-vienna-2026` preserved | `the-little-iframe-2026-11-16` preserved |

Preview basenames, responsive suffixes, subject-specific slide names, sequence numbers and media formats were preserved. The existing generator updated the deck prefix of original PNG filenames. All 194 moved previews, responsive variants and originals matched their previous exported SHA-256 values.

### Contextual relationships

Vienna links to Moving Fast from Delivery, to July JS Monthly and Building Payment Confidence from Confidence, and to CityJS and Alicante from Performance. CityJS and Alicante link to each other’s specific evidence and to Vienna. July JS Monthly links to both February talks; Building Payment Confidence links back to the method, and Moving Fast links to Vienna. React Advanced links to the April contract design and HalfStack London SDK ownership talks. April links back with an anchor about testing generated API clients earlier. The existing HalfStack, Orval and GenX API relationships remain. Sharon now has a link on its existing Projects card, preserving the team credit on the demonstration page. The candidate export has no orphaned speaking details.

## Verification

- **Publishing gate.** `SPEAKER_BASE_REF=459ada6 npm run speaker:check` passed **71 tests in 44.54 s**. The generated export contains 102 HTML pages. The only route changes are the three approved detail moves. Exact metadata matched on the other 11 speaking details and on all 86 pages outside Speaking. The hub’s social cover URL follows the migrated featured asset.
- **Controlled failures.** The XML fixture, the missing trailing-slash fixture and a disposable plan missing a CityJS `-768w.webp` mapping all failed with their expected errors. The complete plan passed before the catalogue moved. The final sitemap also passed `xmllint --noout`.
- **Redirects.** The candidate adds six page variants and 194 media redirects, and points 309 older aliases directly at the new destinations. All 658 previous rules were retained with their verified destination or its direct replacement. Local Wrangler Pages preview returned **301 for all 509 new or changed sources and 200 for all 197 distinct targets**. The local check used the compatibility date supported by the repo’s pinned workerd binary. The 858 static rules remain below Cloudflare Pages’ 2,000-rule limit. The previous-export comparison verified the actual old `_redirects` file. Candidate edge behaviour will need a separate post-release smoke check. [Cloudflare Pages rules](https://developers.cloudflare.com/pages/configuration/redirects/)
- **Visual and accessibility.** All **24** protected archive, filtered archive and invitation screenshots matched in both themes. The standard Chromium suite passed carousel, download, sharing, filter, keyboard and sampled axe checks. A scoped review captured the four details at 320, 390 and 1440 widths in light and dark. Expected changes appear in the detail introductions, context, takeaways and new links, and in Vienna’s new sections and conclusion. The Sharon card gained one action, checked for clipping at the same widths. Vienna’s links use the existing resource typography. No replacement visual baseline was accepted.
- **Performance.** Three fresh Chromium samples per route on the hub and four edited details at 390 × 844 matched initial image requests and bytes. No originals or players loaded initially. The hub and detail JS transfers were 709,005 → 708,988 and 730,334 → 730,317 bytes respectively. Alicante attempted its YouTube player only after activation. In one comparable Lighthouse mobile run per build, July LCP was 6.46 → 6.65 s and Alicante LCP 6.57 → 6.49 s; CLS was 0.022 → 0.009 and 0.025 → 0.020. These are lab samples. Mobile lab LCP remains an existing opportunity, with field data unavailable.
- **Other checks.** ESLint, TypeScript, service-worker tests, the npm lockfile dry run and `git diff --check` passed. The speaking verifier retains the existing hub `lastmod` warning. The build retains the three existing blog source and 71 blog export warnings.

## Comparable scores

Semantic scores use the existing six-criterion rubric. The evergreen route slugs gain topical clarity and omit the event/year naming pattern. The asset directories retain dates. Ratings and weights for each changed field are in the verification record.

| Appearance | Title | Public URL | Asset directory |
| --- | ---: | ---: | ---: |
| CityJS London | 73 → 96 | 75 → 95 | 75 → 98 |
| React Alicante | 68 → 93 | 75 → 95 | 75 → 98 |
| JS Monthly July | 68 → 96 | 75 → 96 | 83 → 96 |
| HalfStack Vienna | 77 → 96 | 75 → 75 | 75 → 75 |

Using the same **85%** coverage as the [December audit](speaker-seo-audit-2026-12-02.md), the **76.4/100** audit score becomes **80.7/100** for the pre-change site with observed HTTP recovery. The **82.4/100 candidate projection** adds points for the four clearer detail pages, new contextual links and Sharon’s project discovery. It carries forward technical availability, entity, performance and structured-data scores. Search Console, rankings, CTR and field performance remain unverified.

## Changed areas and deferred work

- [Catalogue](../content/speaker/appearances.json), [migration aliases](../content/speaker/url-migrations.json), speaker model and renderer hold the four approved edits, canonical ID-based links and historical names. The Projects data provides Sharon’s discovery path.
- The existing slide pipeline and redirect generator produce the new media paths and compatibility rules. The two tracked original PNG sets moved with the approved prefixes. CityJS still regenerates from the same archived source.
- The verifier uses the already locked SAX parser for strict XML validation, and the planner checks slash variants and media mappings. Existing acceptance fixtures and the owning speaking skill reflect those validated contracts.
- The hub’s build-derived sitemap timestamp, role alignment, existing lab delivery gaps and Search Console measurements remain separate work. The candidate is ready for a separately authorised release with the previous-export evidence and a post-release check of normal public URLs.
