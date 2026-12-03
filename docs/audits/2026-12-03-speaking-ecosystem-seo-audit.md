# Speaking ecosystem audit context · 3 December 2026

The supplied audit reported a strong hub and spoke structure, 14 discoverable appearances, 10 slide decks and substantial original engineering content. It identified uneven author positioning, gaps in reciprocal links and semantic differentiation, migration uncertainty, interaction-dependent recordings and opportunities for connected learning. Its editorial estimate was 55/65 (84.6/100), with an illustrative 61/65 target (93.8/100). These historical figures cover five of eight weighted categories and carry no inference about Google rankings.

## Reviewed starting point

Clean `main` at `6926e20f22abab71c089d4342c81d5b313130d1f`. Next.js App Router exports static HTML to `dist`. The catalogue resolves stable appearance IDs to canonical slugs, the sitemap derives from indexable appearances, and Cloudflare Pages receives generated migration rules. The fresh export verified all 15 detail routes (14 speaking appearances and one project demonstration), 10 decks, 1,017 redirect rules, canonical/robots/sitemap alignment, media and the existing JSON-LD. The sole speaking warning was a build-time `/speaker` sitemap `lastmod`. The baseline browser and About suites passed all 19 tests, including both themes, archive filtering, slide navigation, downloads, playback on demand and accessible enquiry. The existing `ProfilePage`, `BlogPosting`, `CollectionPage`, `CreativeWork` and breadcrumbs provide a useful starting point.

| Finding | Revalidation |
|---|---|
| URL migrations | The four canonical slugs below exist and all four appear in the live sitemap. A public GET sweep found four canonical 404 cache hits and four stale slashless legacy 200s with old canonicals. Trailing-slash legacy URLs returned 301. Fresh query keys produced four canonical 200 misses with correct canonicals and four slashless legacy 301 misses. This reproduces stale CDN responses while confirming working deployment routes on fresh keys. Cache operations require separate release authority. |
| Content and links | Vienna already has four narrative sections, two companion articles and links to all six named presentations. The export has 14 archive rows and a separate Projects discovery path for Sharon. Test the directed article, talk and project relationships individually. |
| Metadata and entities | The four protected technical titles are already distinctive. Several records fall back to official or short titles. Speaker and home copy imply different current roles from the experience chronology. Canonical Person references exist, with several independently authored shapes. |
| Recordings | Six catalogue recordings have external watch destinations. An initial HTML link and a player that requires interaction provide different forms of discovery. Video indexation, query competition, traffic, field vitals and hiring outcomes require external evidence. |

Protected routes under `/speaker` are `aws-multi-tenant-frontend-migration-from-console-to-terraform`, `vue-hybrid-static-rendering`, `payment-iframe-performance` and `outside-in-testing-at-system-boundaries`. The AWS slug records the move from Console-managed infrastructure to Terraform for multi-tenant frontends. Preserve the flat hub, official titles, featured talk, recordings, carousel, imagery, chronological archive, invitation, fragment links, slide downloads and consent settings. Prefer direct relationships and existing discovery controls over additional landing pages.

## Editorial authority

Use first-hand work, production constraints, trade-offs and verifiable outcomes. Preserve team attribution, original event material and chronology. Record the metric, population and applicable changes when citing results. Keep the CityJS rendering experiment distinct from Alicante’s broader rollout. Link articles, appearances, experience and projects where they answer a subsequent reader question. Leave dates, titles, metrics, transcripts and other unverified details absent. Publish only material already approved for public use. Assess authority through editorial and technical evidence.

## Professional identity decision

Use **hands-on product engineer with Staff and Principal engineering experience** as the positioning. The career timeline dates professional engineering to August 2008 and records Senior Frontend Engineer at Super, Staff Frontend Engineer at OakNorth and Principal Software Engineer at Skimlinks. It documents hands-on payments work, cross-team delivery, architecture and mentoring. The home and author pages describe the work and experience. Speaking establishes that same context briefly and gives space to talks and learning. About retains its personal narrative; Experience carries role detail.

| Considered | Decision |
|---|---|
| Senior Frontend Engineer | Accurate formal role at Super. Use it with the employer in professional history; the site-wide summary also reflects previous responsibilities. |
| Staff Product Engineer | Reads as a current title and differs from the documented Staff role. |
| Staff-level Product Engineer | Describes scope but leaves prior formal Staff and Principal evidence implicit. |
| Principal Frontend Engineer | Conveys a specialism, but the Skimlinks title is Principal Software Engineer and the work spans frontend, infrastructure and product delivery. |
| Product engineer with Staff and Principal experience | Supports Staff and Principal searches with verifiable history, while retaining the hands-on product focus. |

## P0 · Verified edge-cache recovery procedure

At the sampled public edge, ordinary GETs returned stale cached responses for all eight URLs below. The fresh-key control returned the intended deployment behaviour. Both legacy variants are present as direct 301s in the reviewed export, so changing slugs or adding another redirect would leave the observed cached responses in place.

| Stale legacy 200 | Stale canonical 404 |
|---|---|
| `/speaker/aws-ug-uk-2026` | `/speaker/aws-multi-tenant-frontend-migration-from-console-to-terraform` |
| `/speaker/react-alicante-2026` | `/speaker/payment-iframe-performance` |
| `/speaker/jsmonthly-london-july-2026` | `/speaker/outside-in-testing-at-system-boundaries` |
| `/speaker/cityjs-london-2026` | `/speaker/vue-hybrid-static-rendering` |

For an authorised production recovery, purge these exact URLs on `eduardoac.dev` using the site's configured cache key. If assets fail the same ordinary/fresh test, include those exact paths. Verify ordinary GETs immediately and after cache fill. Each legacy variant should return one permanent redirect directly to a canonical 200; the target should self-canonicalise and be listed in the public sitemap. Inspect the hub's delivered links and sample each affected opening preview and download. A fresh-query 200 alone leaves the incident open. [Cloudflare single-file purge](https://developers.cloudflare.com/cache/how-to/purge-cache/purge-by-single-file/)

## P1-01 · Directed connections

The rendered baseline already covered 12 of the 13 directed requirements. Three articles and the metrics piece emit a server-rendered Related talks anchor via the catalogue, so those links are easy to miss in a Markdown-only review. The candidate closes the sole gap from the GenX API project card to HalfStack London. The other direction already leads directly to `/projects#genx-api`. Alicante and CityJS expose both editorial resources and existing version navigation, with different labels for those purposes.

## P1-02 · HalfStack Vienna sources

The Vienna deck preserves the story's order. Slides 9–16 document branch deployments, trunk and merge-to-production latency. Slides 18–25 show validation and the partial November test snapshot. Slides 27–32 show the monorepo and how package coordination was estimated. Slides 35–50 establish the Brazil measurement and show the combined startup changes. Vienna already linked the six named talks and two technical articles. The revised case study brings the decisions and remaining dependencies into the narrative, marks the 18 November AWS presentation as a separate case, and adds the two missing return paths from the testing talks. Published numbers retain their metric scope. [Vienna recording](https://www.wearedevelopers.com/videos/100640-the-little-iframe-that-wanted-to-become-the-biggest-payment-platform) · [AWS appearance](https://awsuguk.org/videos/eduardo-aparicio-cardenes-18-11-2026/)

## P1-03 · Metadata decisions

The hub leads with conference talks, recordings and slides. Vienna leads with the 20-month payment frontend case study. Eight talk candidates and the two podcast titles were reviewed against available decks, publisher descriptions and visible copy. Distinct titles and descriptions now cover HalfStack London, the two February decks, React Native London, React Advanced, October JS Monthly, the April API contracts talk and both podcasts. The original H1s, URL slugs and preview sources remain authoritative for the appearance. React Advanced, October JS Monthly and Mentorship at Scale have no approved local social artwork, so their share metadata uses the text summary. The sitemap omits `/speaker`'s build-time timestamp; other routes retain their current policy. [Title guidance](https://developers.google.com/search/docs/appearance/title-link) · [Sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)

## P1-04 · Recording discovery and privacy

All six watch destinations returned HTTP 200 and all six configured YouTube IDs returned matching oEmbed titles. Each appearance exports a normal publisher anchor and zero player iframes. Artwork is served locally when present. Chromium verifies that the facade stays idle, the explicit action loads the privacy-enhanced player at stable dimensions, playback remains available from the publisher, and analytics respects consent. Google describes discoverable video containers and watch-page eligibility separately from ordinary web links. The appearance pages serve talks, slides, narrative and recordings. Retain the facade and outbound discovery path. Video sitemaps and `VideoObject` would require a verified eligible watch-page plan and evidence about actual indexation. Search Console was unavailable. [Google video guidance](https://developers.google.com/search/docs/appearance/video)

## P1-05 · Entity model

The blog author profile remains the canonical `ProfilePage` for `/blog/author/eduardo-aparicio-cardenes#person`. Projects now emits that Person under the same ID, and `BlogPosting` uses the ID for both its named author and publisher relationship. The speaking collection and presentations continue to reference the same entity. Podcast pages describe Eduardo as a contributor to a `PodcastEpisode`; presentations remain `CreativeWork`. Links to the original source, published recording and companion articles appear as deduplicated citations. Omit an article modification date when there is only a publication date. Keep the existing dedicated author profile, and avoid duplicating it on About. The implementation adds no Event schedule, recording duration or video rich-result claim. [Google ProfilePage](https://developers.google.com/search/docs/appearance/structured-data/profile-page) · [Schema.org PodcastEpisode](https://schema.org/PodcastEpisode)

## P2-01 · Breadcrumb verification

All 15 appearance pages already have the shared Home → Speaking → current breadcrumb, visible page labels, crawlable anchors and aligned JSON-LD. Chromium checked keyboard focus order and fit on the Alicante, React Advanced and Mentorship pages at 320px and 1440px in both themes. Retain the shared presentation.

## P2-02 · API generation progression

April's CityJS × JS Monthly slides 10–23 show contract design, generation and mock responses. May's React Advanced organiser abstract describes a packaged TypeScript client with validation, request code and versioning. November's HalfStack slides 8–18 cover shared ownership, packaging and release coordination with GenX API. The April and May pages already led onward. HalfStack now links back to both stages. Cross-reference by appearance ID, leaving the React Advanced page at the depth its organiser evidence supports. [React Advanced abstract](https://londonjs.guild.host/presentations/shifting-left-with-automated-ikuvjh)

## P2-03 · Four historical appearances

React Advanced uses its published abstract for the generated package's contents. October JS Monthly links its event framing to a worked CI cost example in Eduardo's companion article. The mentoring and AI episodes describe selected topics from their publishers' notes. The two slide-free meetups remain concise historical records. This pass cites the companion article and publisher material without adding transcripts, quotations or unverified event claims. [React Advanced](https://londonjs.guild.host/presentations/shifting-left-with-automated-ikuvjh) · [October JS Monthly](https://guild.host/presentations/leveraging-metrics-to-hxmrj9) · [Mentorship](https://www.youtube.com/watch?v=e67nrLKoP-k) · [Can AI Take This?](https://www.youtube.com/watch?v=1viEqSEModc)

## P2-04 · Topic connections

Use the existing article collections as broader reading paths. Payment platform evolution and the AWS migration lead to frontend architecture. Payment performance leads to web performance. Outside-in testing and continuous deployment lead to testing and delivery confidence. API contracts and metrics lead to developer experience; mentoring leads to engineering leadership. The remaining families retain their authored resource paths. The archive keeps its finer topic filters and shareable query state under the `/speaker` canonical.

## P2-05 · Lab baseline

Run `npm run speaker:performance` against the candidate export and pass `-- --dist /path/to/reviewed/export` for the baseline. Use the same Chromium version and host for both. Three cold contexts per route cover the hub, AWS, Vienna, Alicante, CityJS, July JS Monthly and Mentorship with a 390 × 844 viewport, 50 ms emulated latency, 1,250,000 B/s down, 500,000 B/s up and 2× CPU slowdown. The preview serves uncompressed loopback resources. The script records LCP, CLS, downloaded assets, long tasks, page width, outbound hosts and an Event Timing sample from a keyboard action. A missing Event Timing entry means the action did not yield an observed entry at the configured 16 ms threshold. Field INP and hydration time remain unmeasured.

Across the paired exports, median LCP ranged from 296 to 584 ms and changed by −12 to +4 ms. Maximum observed CLS was 0.021 in both. Initial image bytes matched on all seven routes. Sampled detail routes delivered 3,117 fewer CSS bytes and 2 fewer JavaScript bytes. Long-task results varied by run; the ranges overlap on the routes with the largest median changes. No horizontal overflow was observed. Both exports attempted the existing Sentry connection on first load. The lab blocked external requests and observed no attempt to load YouTube or Google Analytics in the sampled journeys. [Google Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals)
