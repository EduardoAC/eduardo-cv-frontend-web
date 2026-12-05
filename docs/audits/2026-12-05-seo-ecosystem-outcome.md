# Domain-wide SEO and internal linking experiment

4–5 December 2026. Original baseline `73091748498e93e262d0d3e7a7c2547c9767e98c`. Product landed in [#165](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/165) at `9492ed0` during the pause. The final local export covers the product and homepage correction at `4a26be4`. Its verifier and frozen review candidate are at `4ad968b1d3eea92a4cf5dcbace3ebc4d1fb4f940`. The follow-up targets `main`.

The original export, manifests, reviewer configuration and same-context findings were hashed before opening the external product findings. The original graph digest is `b6a52258845e92a3546381a476a791719a5f81a2340306d722f03d5299cfdadb`. Original reviewer notes digest `066e93dd6f734c836c68ee51c83b6e2b8a76caed91cf5bb24f5cf3039044d426`. The final replay with identical graph tooling used the untouched original export. Replay graph digest `a41cb129382cb85b02cbd3cd5b4cfb65a6e80f090697969de0b50933b991313b`. Candidate graph digest `f5dbb45fd75def192b1472c86295f477aa3d0fc76f994b0db8dee5a4b99a25d2`. Raw evidence, browser screenshots and the supplied pack are retained locally outside the Git checkout.

## Product and relationship dispositions

| ID | Disposition |
| --- | --- |
| SEO-001 | Fixed. Desktop and mobile share the primary nav item immediately after Speaking. |
| SEO-002 | Fixed. Home groups the three learning paths immediately after the introduction. Original CV sections and actions stay available. |
| SEO-003 | Already passes on the validated direct resource pairs below. Article-local related sections provide existing return paths. |
| SEO-004 | Fixed. Author bio links conference talks, technical articles and mentoring. Existing attribution and articles continue to render. |
| SEO-005 | Fixed. Testing Strategy links the JS Monthly walkthrough and its published summary. Five canonical hubs expose seven complementary resources. |
| SEO-006 | Fixed. About now links the speaking hub beside an existing talk reference and retains its mentoring, Projects and Experience links. |
| SEO-007 | Fixed. Approved SEO subjects distinguish duplicate archive labels for Alicante and CityJS. Original titles, rendered detail metadata, media, featured and latest recordings retained. |
| SEO-008 | Fixed. Existing topics cover the six clusters. Architecture carries payments and AWS, Testing Strategy carries outside-in, Performance carries the two distinct iframe stories, Developer Experience carries API generation and Engineering Leadership carries mentoring. |
| SEO-009 | Already passes. The hub retains the two recordings and two published articles, original story and booking. The 3Cs article remains unpublished. |
| SEO-010 | Already passes for verified historical figures. Cross-platform 4,000+ minutes remains unverified and was excluded. |
| SEO-011 | Fixed. The invitation lists documented speaking topics and retains its enquiry action and existing organiser location. |
| SEO-012 | Filter policy already passes. Query state preserves the canonical archive and stays outside the sitemap. Fixed missing self-canonicals, misleading build-date lastmod and frontend-profile alias links. Historical releases remain accessible with explicit indexing policy. |
| SEO-013 | Already passes. Production GETs observed 301 directly to `/mentoring` and final 200, including query retention. Local Pages also preserved the browser fragment. |
| SEO-014 | Fixed in the factory. Scoped, versioned graph and integrity rules now run on public CI builds. |
| SEO-015 | Improved in the factory. Article footer classification, one-way relationship candidates and legitimate unreciprocated links have executable controls. Blind reviewer performance is unresolved. |
| SEO-016 | Sampled all five peers using the shared rubric below. Coverage remains partial where individual talk pages or further comparable journeys were unverified. |

| Relationship | Exact source → target and direction, original → final |
| --- | --- |
| REL-01 | `/blog/frontend-infrastructure-at-scale-aws-s3-cloudfront-migration` ↔ `/speaker/aws-multi-tenant-frontend-migration-from-console-to-terraform`. The article already offers the eight-step playbook and the talk points to architectural rationale. Both → both. |
| REL-02 | `/blog/outside-in-testing-strategy-building-confidence-for-continuous-deployment` ↔ `/speaker/outside-in-testing-at-system-boundaries`. Strategy article and boundary walkthrough. Both → both. |
| REL-03 | `/blog/testing-payment-flows-with-outside-in-testing-part-2` ↔ `/speaker/outside-in-testing-at-system-boundaries`, with the separate `/speaker/building-payment-confidence-2026-02-26` implementation path also preserved. Both → both. |
| REL-04 | `/blog/when-android-webview-breaks-first-oversized-cookies-redirects-and-a-silent-400` ↔ `/speaker/payment-iframe-performance`. Distinguishes a specific browser failure from the wider startup critical path. Both → both. |
| REL-05 | `/blog/the-initialisation-trap-in-typescript` ↔ `/speaker/vue-hybrid-static-rendering`. The readiness article supports the Vue rendering case and related section. A standalone duplicate article was unnecessary. Both → both. |
| REL-06 | `/blog/from-release-candidates-to-continuous-deployment-player-cashier-journey` ↔ `/speaker/halfstack-vienna-2026`. Release automation complements the wider frontend journey. Both → both. |
| REL-07 | `/projects#genx-api` ↔ `/speaker/halfstack-london-2025`. Existing project links and talk resources connect the demo to the implementation. The release-automation article is also linked in both directions. Both → both. |
| REL-08 | `/speaker/mentorship-at-scale` ↔ `/mentoring`. Episode resources and the hub recording guide readers in both directions. Both → both. |
| REL-09 | `/speaker/can-ai-take-this` ↔ `/mentoring`. The podcast points to `#approach` and the featured story links the recording. Both → both. |
| REL-10 | `/blog/strategic-mentorship-maximising-impact-with-new-joiners` ↔ `/mentoring`. Article next step and the hub reading card. Both → both. |
| REL-11 | `/blog/channeling-failure-into-success-mentoring-lessons-for-engineers` ↔ `/mentoring`. Reflection and mentoring reading path. Both → both. |

The five remaining reverse-topic candidates are the existing API-contracts talk and its React Advanced version, the metrics talk, the internal testing case study and the broader delivery talk. The Developer Experience and Testing Strategy hubs feature the directly complementary GenX SDK and JS Monthly methods. Related appearance and article paths already carry the alternate versions and cases. The archive deliberately excludes the Sharon demonstration, whose established discovery path is Projects. [Speaking publishing contract](../speaker-quality-contract.md)

## Inventory and observed scores

| Measure | Original → final |
| --- | --- |
| Export and sitemap | 102 → 102 HTML files. 92 → 92 sitemap entries. 97 → 92 observed indexable paths. |
| Crawl | 2 → 0 orphans. 6 → 0 unreachable indexable routes. 91/97 → 92/92 within three clicks. |
| Link graph | 7,251 → 7,463 anchors. 1,529 → 1,547 contextual anchors from indexable routes. 809 → 822 distinct contextual source-target pairs. |
| Integrity | 0 → 0 broken anchors. 103 → 0 internal redirect anchors, including error templates. 145 → 0 raw verifier findings, which include repeated link occurrences and are not unique defects. |
| Identity | Speaking hub contextual referring pages 2 → 4. Mentoring hub 6 → 7. Author profile remained three clicks from home and gained three outbound learning paths. |
| Rendered anchor sampling | Reviewed every added or redirected non-template anchor occurrence. 18/18 use a label meaningful in surrounding content, including the desktop/mobile copies of the frontend profile card. New primary nav label was checked separately in both layouts. |
| Route reconciliation | The prerender manifest includes three machine-readable outputs with separate files and one framework global error entry without public HTML. The public graph includes its two exported 404 variants, redirect targets, canonicalised duplicate profiles and historical noindex pages. |

Ecosystem rubric v1 observed six of 25 criteria, covering 23% of total weight in each scope. Inputs are reachability and primary entry for Linking, seven selected topic-to-talk paths (one for Mentoring) for Topics, and grouped home entry, click depth and identity paths for Architecture. Content/intent and credibility were inspected selectively for preservation and remain numerically unverified across these scopes. Values below are provisional lower–upper bounds when unknowns range from 0 to 100.

| Scope | Content / credibility | Linking | Topics | Architecture | Weighted overall | Known-only estimate |
| --- | --- | --- | --- | --- | --- | --- |
| Speaking family | 0–100 / 0–100 both | 40–100 → 40–100 | 0–80 → 20–100 | 20–60 → 60–100 | 13.00–90.00 → 23.00–100 | 56.52 → 100 |
| Mentoring family | 0–100 / 0–100 both | 20–80 → 40–100 | 0–80 → 20–100 | 30–70 → 60–100 | 9.50–86.50 → 23.00–100 | 41.30 → 100 |
| Domain | 0–100 / 0–100 both | 32.10–92.10 → 40–100 | 0–80 → 20–100 | 22.76–62.76 → 60–100 | 11.44–88.44 → 23.00–100 | 49.73 → 100 |

The known-only estimate covers the six listed checks. An overall 95+ result is unverified. No ranking, indexation or growth inference is drawn from these figures.

## Peer sample

Observed 4–5 December 2026. Home plus prominent relevant catalogue, topic, service or detail pages. Scale 0 absent in a relevant sample, 1 weak, 2 adequate, 3 strong, 4 exemplary, U unverified. The seven scores in each row follow positioning, nav, dedicated talk detail, cross-links, topic hubs, educational paths and engagement.

| Peer | Scores | Observed evidence and transferable action |
| --- | --- | --- |
| Kent C. Dodds | 4 / 4 / 4 / 3 / 3 / 4 / 4 | Talks have first-class navigation, abstracts and event context. The selected talk links a companion article, and Blog links an alternate format. Keep a direct companion resource next to an appearance when it answers a specific question. [Home](https://kentcdodds.com/) · [Blog](https://kentcdodds.com/blog) · [Talks](https://kentcdodds.com/talks) · [Talk detail](https://kentcdodds.com/talks/the-last-software-engineer) |
| Lena Reinhard | 4 / 4 / U / 3 / 4 / 3 / 4 | Leadership guides and client services have distinct paths from home and explicit audience labels. Pair engineering mentoring with its related guides and a clear next step. [Home](https://www.lenareinhard.com/) · [Coaching](https://www.lenareinhard.com/coaching) · [Talks](https://www.lenareinhard.com/talks) · [Guides](https://www.lenareinhard.com/leadership-guides) |
| Patrick Kua | 4 / 4 / U / 2 / 3 / 4 / 4 | Offerings distinguish coaching, talks and structured courses. The blog groups management, leadership and other technical topics. Keep mentoring pathways framed around the reader’s next career decision. [Home](https://www.patkua.com/) · [Talks](https://www.patkua.com/offerings/talks/) · [Coaching](https://www.patkua.com/offerings/coaching-and-mentoring/) · [Blog](https://www.patkua.com/blog/) |
| Addy Osmani | 4 / 3 / U / 3 / 2 / 3 / 3 | The homepage connects engineering roles to books, posts and external talks. Bring role evidence and work together on identity pages, while retaining the site's already available talk details. [Home](https://addyosmani.com/) · [Blog](https://addyosmani.com/blog/) · [Biography](https://addyosmani.com/bio/) |
| Debbie O’Brien | 4 / 3 / U / 3 / 3 / 3 / 4 | Current media appears on home with topic-labelled archive entries. Continue exposing recent recordings with an explicit benefit and distinct event context. [Home](https://debbie.codes/) · [Videos](https://debbie.codes/videos) · [Now](https://debbie.codes/now/) |

## Factory replay and acceptance

The original same-context pass detected missing canonicals and profile alias/discovery issues. Its rough landmark extractor counted article-local footers as shared navigation and missed existing return paths. The improved executable replay uses site objectives plus rendered evidence. It surfaced missing intended navigation, grouped homepage and identity paths, and topic-hub relationships from the original export without loading the external finding list at runtime.

On a same-context adjudicated set of ten grouped, validated gaps, the original notes matched 2 of 10 (2 of 7 P1), with one misleading contextual-link conclusion. The deterministic replay matched 7 of 10 (7 of 7 P1, 0 additional false positives within that set). Its three editorial or provenance misses were archive-label differentiation, organiser topic copy and unsourced sitemap freshness. This is a comparison of observed same-context notes and deterministic rules, with recall 20% → 70% and scoped precision 67% → 100%. It is not a like-for-like blind reviewer benchmark. The supplied synthetic replay matched 13 flagged cases and one legitimate exception, with 9/9 P1; the context had seen the answer key. Four runnable synthetic HTML checks independently exercise footer classification, strategic routes, asymmetric links, canonical/fragment failures, and static redirect evidence.

| Gate | Verdict and evidence |
| --- | --- |
| G01–G04 | PASS for frozen baseline integrity, inventory, intended entry and reachability. Original reviewer pass is explicitly same-context. Archive coverage is 14/14 eligible entries. |
| G05–G08 | PASS locally for approved relationships, link integrity, executable technical checks and the changed editorial anchor sample. Blog and Speaking postbuild passed. Production verification is separate. |
| G09 | PARTIAL overall. Same Chromium capture at 390, 768, 1024 and 1440 px in both themes, 92 captures before and after. Mobile menu keyboard entry and focus return worked. Speaking browser 10/10 and protected mentoring public/preview checks passed in the correct environments. The native performance sample covers Speaking and six detail pages. Landing median LCP 584 → 600 ms, CSS 71,202 bytes, JS 709,642 → 709,682 bytes, CLS 0. Max sample CLS 0.0224 on both exports. Other route families lack equivalent performance evidence. |
| G10 | PARTIAL. All five peers inspected. Dedicated detail evidence and additional cross-format journeys remain unverified on parts of the sample. |
| G11 | BLOCKED. The independent old/new reviewer comparison was unavailable under the no-additional-paid-agents constraint. Deterministic overall recall was 70% on the adjudicated baseline set. |
| G12 | PARTIAL. Native suite reports 149 passes initially, four private-archive assertions and three environment skips when run on the public export. Correct-environment reruns passed the nine preview tests, two design tests and four public Pages tests. The final native Speaking browser and five SEO tests passed. The 14 semantic cases were recorded and adjudicated in the same context. A blind hold-out is unverified. |
| G13 | PASS. SEO-E01–E09, tools, fixture and evaluator records, workflow checks and supporting skill updates are discoverable in Git. Factory routing validation and 36 factory tests passed. |
| G14 | BLOCKED. The final audit is a separate same-context verification with zero failing deterministic local SEO findings and partial rubric coverage. Required independent approval and a supported 95+ ecosystem score are unverified. |
| G15 | Local commits and follow-up base verified. Existing production workflow is scoped to pushes to `main`. The draft follow-up runs PR checks. Publication remains deferred for the follow-up. |

Native checks included Node 24.14.0 `npm run build`, `npm run lint`, `npm run worker:typecheck`, `npm run test:seo`, `npm run seo:verify`, Python factory tests and Wrangler Pages at installed workerd compatibility date `2026-07-13`. The private archive export stayed isolated from the public build. Existing Blog warnings remained at 71 in both build exports. Original Mentor GETs observed ordinary cached status 301 → 200 and query-preserving 301 → 200. Speaking query and base HTML matched in that capture. No production SHA, field performance or Search Console evidence was used to certify the follow-up.

The local technical checks and protected journeys are verified within their stated coverage. Ecosystem certification, independent reviewer capability acceptance and follow-up publication remain open.
