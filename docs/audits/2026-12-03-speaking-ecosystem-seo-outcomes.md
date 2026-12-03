# Speaking ecosystem outcomes · 3 December 2026

The feature branch improves how readers move between Eduardo’s talks, technical writing and projects. The export retains all 15 original appearance records, 10 decks, six recordings and 1,017 existing redirect rules. It now delivers all 13 requested directed links and all six specialist return paths to HalfStack Vienna. Live Cloudflare recovery remains open. [Original findings and sources](2026-12-03-speaking-ecosystem-seo-audit.md)

Reviewed `main` at `6926e20f22abab71c089d4342c81d5b313130d1f`. The feature candidate for this review is `deed7d8` on `feature/speaker-seo-authority-and-discoverability`. The branch was reviewed through the actual static export and browser journeys. The public HTTP sample describes the currently deployed site.

## Delivery and validation

| Priority | Change | Commit | Evidence |
|---|---|---|---|
| Identity | Hands-on product engineer with Staff and Principal experience | `4c227af` | Career timeline and AWS organiser establish the roles. Homepage, social copy, author and speaking copy align. The formal Super, OakNorth and Skimlinks titles remain in Experience. |
| P0 | Verified stale Cloudflare responses; exact recovery scope documented | `1c15915` | Four new canonicals served ordinary `404 HIT`, four old slashless URLs served stale `200 HIT`, and each fresh-key pair returned the intended 200/301. All eight sampled opening previews and downloads served 200 on recheck. |
| P1-01 | GenX API ↔ HalfStack London completes the required paths | `311a58e` | Directed static links 12/13 → 13/13. The GenX card works at 320px and 1440px in both themes. |
| P1-02 | HalfStack Vienna connects decisions across a 20-month journey | `eb0283a` | Deck evidence supports delivery, testing, package coordination and Brazil startup results. Return paths 4/6 → 6/6. The separate AWS event is dated explicitly in the narrative. |
| P1-03 | Distinct metadata for the hub and ten appearances | `df50f8a` | Title and social metadata match. Compared all 16 routes for preserved H1s, artwork and self-canonicals. The hub omits its build-time sitemap timestamp. |
| P1-04 | Recording paths and privacy verified | `253c266` | Six publisher links returned 200; six oEmbed titles matched. HTML exposes each publisher link. Playback activates on request. Google video indexation remains unverified. |
| P1-05 | One canonical Person and typed podcast episodes | `59bcfc9` | Profile, Projects and article authors/publishers use a stable Person ID. Two `PodcastEpisode` entities reference Eduardo as contributor. Conference materials retain `CreativeWork`; source and recording citations match existing links. |
| P2-01 | Existing hierarchical breadcrumbs verified | `464939b` | All 15 detail pages have the visible landmark. Sampled keyboard navigation, labels and JSON-LD agreed at 320px and 1440px in both themes. |
| P2-02 | Three-stage API learning path | `464939b` | Six cross-links use canonical appearances. April focuses on contract design and mocks, May on consuming a typed client, and November on package ownership and release. |
| P2-03 | Verified context for React Advanced, October JS Monthly and both podcasts | `b21fa01` | Organisers, publisher notes and an authored article support the additions. The two slide-free meetups remain concise. |
| P2-04 | Existing blog topics reachable from relevant talks | `e9da8c3` | Five established topic canonicals connected. Filter query state, hub canonical and protected archive renders pass. |
| P2-05 | Reproducible seven-route mobile performance baseline | `997e86d` | Three fresh Chromium contexts per route and export, 42 runs total. |
| Review | Restore article backlinks for labelled references | `deed7d8` | Holistic review caught the renderer’s string-only lookup. The new test covers both catalogue formats and checks that each article links once, including when the authored body already carries the link. |

The identity uses hands-on product engineering to explain Eduardo’s work and past Staff and Principal roles to establish scope. A Senior Frontend Engineer headline would communicate the most recent title while leaving the prior scope implicit. Staff Product Engineer and Principal Frontend Engineer would imply titles absent from the chronology. Staff-level Product Engineer would substitute an inferred level for documented roles. [Identity decision and evidence](2026-12-03-speaking-ecosystem-seo-audit.md#professional-identity-decision)

The established AWS, Vue hybrid rendering, payment iframe performance and outside-in testing URLs retain their technical subjects. The four thinner appearances use the source available for each, and the two podcasts keep the original publishers. Current role, previous job titles, team outcomes, rendering-experiment results and rollout results keep their original scope.

## Matched assessment

The baseline and candidate use the same local evidence and the same matched weights below. Editorial judgements reflect sampled content and the published sources. The historical audit’s 55/65 was a separate rubric. Public edge behaviour is observed on the existing deployment and contributes the same open deficit in both columns.

| Category | Weight assessed | Before | Candidate | Evidence counted |
|---|---:|---:|---:|---|
| Technical SEO | 20/20 | 14 | 16 | 9 for canonical/robots/sitemap checks, 5 for public-asset and direct-redirect integrity in the export, 2 for meaningful sitemap dates, 4 for ordinary GETs on all four live migrations. The edge check remains open. |
| Content quality and uniqueness | 20/20 | 16 | 20 | 8 for keeping approved originals, 8 for case-study and measurement distinctions, one each for source-backed specifics in the four thin records. |
| Search intent and topical authority | 8/15 | 4.5 | 8 | 4 for the four protected technical titles, 4 pro-rated across the eight hub/talk candidates with a search-facing title that states distinct reader value. One of eight already met the candidate criterion. Query competition and reach account for the seven unassessed points. |
| Information architecture | 10/10 | 8 | 10 | 4 for flat hierarchy and discovery coverage, 2 for existing breadcrumbs, 2 for shareable filters, 2 for reaching all five canonical blog topics from relevant talks. |
| Internal linking | 10/10 | 8.5 | 10 | 7 pro-rated across the 13 requested paths, 3 across six Vienna return paths. |
| Experience, expertise, authority and trust | 8/10 | 6 | 8 | 6 for attributable work and supporting material, 2 for consistent professional positioning tied to recorded job titles. External reputation accounts for the two unassessed points. |
| Performance and UX | 6/10 | 6 | 6 | 2 for mobile fit, 2 for media and keyboard journeys, 2 for preserved measured layout stability and click-to-load privacy. Field vitals account for four unassessed points. |
| Structured data | 5/5 | 4 | 5 | 4 for passing local syntax, catalogue-backed content and visible hierarchy, 1 for one consistent Person across the main sections. |
| **Assessed subtotal** | **87/100** | **67.0/87** | **83.0/87** | **77.0 → 95.4 per 100 assessed points**. This is a branch assessment with 87% coverage. |

## Mobile measurements

Chromium 145.0.7632.6 recorded three samples per route and export at 390 × 844, 50 ms artificial latency, 1.25 MB/s download and 2× CPU slowdown. All requests were served from uncompressed loopback or blocked at the browser boundary. LCP and CLS values below are lab medians. Bytes are encoded response bodies observed during the initial load. The shared runtime produced 705,927 → 705,925 JavaScript bytes on the hub and 723,742 → 723,740 on each sampled detail. CSS was 71,211 bytes on the hub and 96,504 → 93,387 on the details. The script is available through `npm run speaker:performance`.

| Route | LCP ms | CLS | Image bytes |
|---|---:|---:|---:|
| Speaking hub | 584 → 584 | 0.000 | 63,390 |
| AWS migration | 340 → 344 | 0.009 | 45,174 |
| HalfStack Vienna | 336 → 340 | 0.018 | 50,712 |
| React Alicante | 556 → 544 | 0.021 | 38,412 |
| CityJS London | 528 → 516 | 0.021 | 23,272 |
| July JS Monthly, slides only | 320 → 324 | 0.009 | 25,218 |
| Mentorship at Scale, podcast | 296 → 296 | 0.000 | 2,694 |

Every image-byte figure and each route’s median CLS matched in the two exports. The maximum CLS was 0.021 in both. The tested interaction yielded entries in 10/21 baseline and 11/21 candidate samples, with observed durations of 16–32 ms across both. This samples filter or copy-link handling and provides neither site-wide INP nor field data. Initial long-task time was variable. For example, the Vienna ranges overlap at 59–123 ms before and 60–118 ms after. The browser observed the existing Sentry transmission attempt before interaction in both exports and blocked it. Sampled initial loads attempted neither Google Analytics nor YouTube. Consent and player activation were exercised separately by the browser suite. [Google Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals)

## Visual and functional review

- The combined speaking, About, legacy redirect and service-worker tests passed 93/93 at the holistic review. The subsequent backlink correction passed the 9-test speaking export suite. The latest full acceptance count is recorded in the factory benchmark.
- All 24 protected archive, filtered archive and invitation images matched at 320px, 390px, 768px and 1440px in both themes. The baseline manifest SHA-256 is `ed8a7ce871975850f25008f9b58e0bbf2cd0d3de3027bef64f9e493b6c52d53f`, formed from sorted `filename SHA-256` rows joined with newlines. Review screenshots stay outside the runtime and repository.
- Sampled axe WCAG A/AA checks found zero violations, and browser journeys exercised the lead and latest recordings, filter state, slide keyboard and touch controls, downloads, share, no-JavaScript paths and the mobile enquiry. The export and redirect compatibility gates passed with zero speaking warnings. The blog gates retained their three source and 71 export advisories.
- After the backlink correction, all 15 records retain the same IDs, dates, official titles, slugs, cover, deck and recording data. All 13 directed paths resolve directly, with the AWS article retaining its existing inline link.

## Open evidence and operations

- Cloudflare ordinary GETs need authorised recovery at eight exact page URLs. Both sweeps observed the same stale statuses. Fresh-key 200s and correct exported redirects establish the recovery route. Recheck ordinary responses after purge and after cache fill. [Recovery procedure](2026-12-03-speaking-ecosystem-seo-audit.md#p0--verified-edge-cache-recovery-procedure)
- Search Console is needed for canonical selection, indexation, query-to-page overlap, impressions and video indexing. Field vitals, engagement, rankings, hiring and invitations remain unmeasured. Readers on the candidate can follow more direct paths and see clearer technical context. Traffic and professional outcomes are future evidence.
- The browser retained the existing operational Sentry behaviour. Its data and consent policy can be reviewed independently of video and Google Analytics. Coverless appearances keep text previews until approved artwork exists, and video sitemap or watch-page changes need an explicit product goal and indexation evidence.

## Final validation replay

At `6b91a13`, the clean production build, lint and typecheck passed. The combined suites passed 98/98. The export verified 15 appearances and 1,017 redirect rules with zero errors or warnings. All 24 protected regions matched their baseline pixels again. The strengthened factory gate replayed a wrong breadcrumb, early player, disconnected Projects identity and disconnected article publisher. The Projects and article fixtures exercise HTML outside the speaking routes. The media browser check additionally observes the expected network request after activation and matches the player stage dimensions before and after.

A fresh 21-sample performance run on this final export recorded median LCP of 324–588 ms, or 0–28 ms above the original baseline's corresponding medians. Maximum CLS was again 0.021, image bytes matched on every route and no horizontal overflow occurred. The hub and detail CSS sizes matched the original export in this replay, and JavaScript was nine bytes larger per route. These final measurements supersede the earlier asset-size comparison and retain the same lab scope. The initial outgoing host sample still shows the existing Sentry request.
