# Speaking SEO audit — 2 December 2026

**Decision · Hold the tactical migration.** The current local export passes the publishing harness. Six live canonical detail URLs and four opening-slide URLs repeatedly served cached 404 responses from Cloudflare’s AMS edge. All ten returned the expected content on a fresh cache key. Repair ordinary public requests and verify the release before changing titles, URLs or media. The audit changed documentation and evidence only.

The speaking ecosystem scores **76.4/100 across 85% of the framework**. Google query demand, Google-selected canonicals, field Core Web Vitals and a complete backlink inventory were unavailable. The score combines full local coverage, observed public responses and sampled lab results. The [machine-readable baseline](speaker-seo-baseline-2026-12-02.json) records every title, description, route, canonical, media directory, filename score, link relationship and HTTP result used below.

## Execution

Revision `459ada6197861de0fed20920f4606762fabf8226`, Darwin arm64, Node 24.12.0, npm 11.6.2, Next 16.1.6, Playwright 1.58.2 and Chromium 145. The tracked runtime and content directories match the pre-harness revision `9363b87`. The current build ran in production mode with the public canonical origin.

| Check | Result |
| --- | --- |
| `SPEAKER_BASE_REF=9363b87 SPEAKER_SCREENSHOT_DIR=<private-directory> npm run speaker:check` | 46.56 s wall time, 69 tests passed. Intake checked 15 appearances and 10 decks. The image validator had no warnings. Blog checks reported 3 source and 71 export warnings. |
| `npm run speaker:verify -- --inventory --base-ref 9363b87` | 0.49 s wall time, 0 errors. Checked 15 details, hub, and 658 redirects including 653 generated media aliases. Reported `SEO_LASTMOD` on the hub and `SPEAKER_DISCOVERY` for Sharon. |
| Protected captures | All 24 archive, filtered archive and invitation screenshots matched the SHA-256 digests of the reviewed pre-harness captures at 320, 390, 768 and 1440 widths in both themes. Browser journeys passed. Axe found no violations under the enabled WCAG A/AA rules on the sampled hub, four slide routes and contact form, in both themes. |
| Public responses | GET on all 15 canonical details, the hub and four context pages. Sampled 30 originals and previews across 10 decks. Ordinary requests returned 200 for 9 details, the hub, and 26 of 30 media samples. All 16 speaking URLs remain in the live sitemap. `xmllint --noout` accepted both live and local sitemaps. |
| Production parity | On the 9 ordinary 200 detail responses and the 6 query-key 200 detail responses, titles, descriptions, canonicals, robots directives and JSON-LD matched the export. All 15 detail image-sitemap sets matched. Production robots.txt matched the local file. Query-key responses establish that the resources exist. The canonical URLs still served the observed errors. |
| Redirect control | Both old CityJS April variants returned 301 to `/speaker/automating-api-contracts`, which returned 200. One historical Alicante download returned a 301 to its live PNG target. The three historical pilot URLs with trailing slashes each returned 308 to the current canonical route. |

### Production issue discovered

All six ordinary detail GETs below returned **404** with `CF-Cache-Status: HIT` in the initial sweep and repeated checks. A request using `Cache-Control: no-cache` still returned a HIT/404. A fresh query key returned MISS/200 with the expected canonical and HTML. The four previews followed the same pattern and returned WebP on the fresh key. This identifies a cache-dependent failure from the measured edge. Cache rules, the last deployed artifact and behaviour at other edges remain unverified. A cached 404 can prevent indexing of the normal URL. [Google HTTP status handling](https://developers.google.com/crawling/docs/troubleshooting/http-status-codes)

| Scope | Affected canonical paths or directories |
| --- | --- |
| Details | `/speaker/aws-ug-uk-2026`, `/speaker/halfstack-vienna-2026`, `/speaker/react-native-london-may-2025`, `/speaker/react-advanced-london-may-2025`, `/speaker/moving-fast-with-confidence-2026-02-20`, `/speaker/building-payment-confidence-2026-02-26` |
| Previews | `01-opening.webp` in `/slides/{zero-incidents-aws-migration-2026-11-18,building-confidence-at-the-boundaries-2026-07-23,moving-fast-with-confidence-2026-02-20,building-payment-confidence-2026-02-26}/` |

For a targeted replay from another network, compare the ordinary URL with a fresh query key. Record status, `CF-Cache-Status`, `Age`, `CF-Ray` and the canonical markup. Verify ordinary URLs again when assessing recovery.

```sh
curl -sS -D - -o /dev/null https://eduardoac.dev/speaker/aws-ug-uk-2026
curl -sS -D - -o /dev/null 'https://eduardoac.dev/speaker/aws-ug-uk-2026?audit=choose-a-fresh-key'
```

## Original findings reassessed

| ID | Classification | Current evidence |
| --- | --- | --- |
| F01 | Confirmed in production | Local sitemap and index directives align. Six live sitemap and hub targets return ordinary 404s at the sampled edge. Actual Google index status is unverified. |
| F02 | Partially resolved | October 2024 has event context and a complementary article. React Advanced May 2025 is a short source-backed synopsis without a deck or recording and overlaps the two richer SDK talks. Review its standalone value after recovery. |
| F03 | Partially resolved | Both payment-performance versions link to each other. April’s API contracts talk leads to HalfStack, which links to the Orval demo and GenX API project. The complete export’s inbound link graph finds one orphan, Sharon, and two details with a single referring page. |
| F04 | Partially resolved | Six recording entries provide static publisher links in the export. None starts with a video iframe. Alicante loads the privacy-enhanced embed on activation. Video indexing and watch-page eligibility are unverified. [Google video guidance](https://developers.google.com/search/docs/appearance/video) |
| F05 | Partially resolved | CityJS and Alicante share a work ID, version links and original title, with differentiated summaries and evidence. Vienna covers a wider engineering story and revisits Brazil. The contract-generation and payment-testing clusters have distinct teaching roles, with useful opportunities for stronger contextual links. |
| F06 | Confirmed | The live speaking hub says **Staff Product Engineer**. The blog author bio and Projects entity markup say **Senior Frontend Engineer at super.xyz**. The current approved role needs owner verification. |
| F07 | Confirmed | `/speaker` carries a generated build timestamp and differs between the live and fresh local builds. Talk entries omit `lastmod`. The hub exception still warns. [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) |
| F08 | Not reproduced | Native export validation resolved the checked ARIA references on all 16 speaking pages. The intentional missing-heading fixture was detected. |
| F09 | Partially resolved | Preview selection, deferred originals and click-to-load video work locally. The two measured deck pages transfer about 730 KB of JS before interaction and mobile simulation LCP was about 6.5 s. Four opening WebPs had a separate production cache failure. |
| F10 | Resolved in the sampled pages | Home, About, Projects, the author profile and Speaking all exposed the same seven primary navigation links, including Speaking. The earlier omission on About and Projects was absent in this sweep. |
| F11 | Confirmed as a naming opportunity | Nine detail routes lead with the event. They are readable and stable. The topic-first April route shows the preferred pattern where the migration has already happened. Demand and backlink evidence remain missing. |
| F12 | Partially resolved | All ten deck directories and 817 generated preview, responsive and original filename instances were scored. The validator confirmed the naming and ordering contract. Of 307 slide stems, 208 described the subject, 59 depended more on surrounding context and 40 used generic stage labels. The dated directories preserve versions and existing media URLs. |

The performance rerun reused the previous loopback conditions. Three fresh 390 × 844 light-mode contexts per route had local-only network and blocked service workers. The hub requested **5 images / 90,480 B** and **11 JS files / 709,005 B**. July JS Monthly and Alicante requested **2 / 28,512 B** and **3 / 42,006 B** respectively. Both requested **13 JS files / 730,334 B**, no originals and no initial player. The podcast and October archive detail each requested **1 image / 2,994 B** and the same 13 JS files. The three repeated route profiles matched their prior comparable samples. Lighthouse 13.6.0 with Headless Chrome 158 and default mobile simulation gave **76** on each deck route, with LCP **6.48 s / 6.50 s** and CLS **0.022 / 0.025**. One lab run per route supports identifying a delivery opportunity. Field performance remains unverified. [Google Core Web Vitals guidance](https://developers.google.com/search/docs/appearance/core-web-vitals)

## Inventory and editorial assessment

The title, slug and directory scores below use the six-criterion [semantic rubric](speaker-quality-contract.md#editorial-scorecard). The weighted SEO column uses the original eight-category framework and shows earned points over assessable weight. Normalised scores on a narrower coverage mask should be read with their denominator. Each row has moderate editorial confidence and high confidence in its directly observed export and HTTP facts. Individual evidence, criteria, sources and unavailable measurements are in the baseline JSON. Independent indexation below describes editorial value and publishing intent.

| Detail slug | Production GET | Media | SEO points and normalised score | Semantic title / slug / directory | Independent reader value |
| --- | ---: | --- | --- | --- | --- |
| `aws-ug-uk-2026` | 404 | 48 slides + video | 57/75 · 76.0 | 95 / 75 / 87 | Keep after recovery. Jurisdiction-by-jurisdiction AWS cutover. |
| `halfstack-vienna-2026` | 404 | 55 slides + video | 56/75 · 74.7 | 77 / 75 / 75 | Keep after recovery. Payment-platform evolution across delivery, testing and performance. |
| `react-alicante-2026` | 200 | 29 slides + video | 73/85 · 85.9 | 68 / 75 / 75 | Keep. Combined Brazil P90 improvements during rollout. |
| `jsmonthly-london-july-2026` | 200 | 32 slides | 72/85 · 84.7 | 68 / 75 / 83 | Keep. General outside-in method with a payment case study. Recover the opening WebP. |
| `cityjs-london-2026` | 200 | 24 slides + video | 66/75 · 88.0 | 73 / 75 / 75 | Keep. Hybrid Vue first screen and readiness trade-off. |
| `halfstack-london-2025` | 200 | 19 slides | 68/75 · 90.7 | 89 / 75 / 95 | Keep. Shared SDK ownership, packaging and release. |
| `react-native-london-may-2025` | 404 | 19 slides | 52/75 · 69.3 | 75 / 75 / 75 | Keep after recovery. First-hand robotics loss and engineering guardrails. |
| `react-advanced-london-may-2025` | 404 | — | 43/75 · 57.3 | 86 / 75 / — | Review after recovery. Short historical synopsis with the most overlap. |
| `automating-api-contracts` | 200 | 24 slides | 69/75 · 92.0 | 93 / 93 / 91 | Keep. Contract design before implementation. Stable ID remains `cityjs-jsmonthly-april-2025`. |
| `jsmonthly-london-october-2024` | 200 | — | 64/85 · 75.3 | 89 / 75 / — | Keep as an appearance record. The article provides the deeper engineering-metrics guidance. |
| `moving-fast-with-confidence-2026-02-20` | 404 | 19 slides | 51/75 · 68.0 | 70 / 68 / 72 | Keep after recovery. Dated evidence on branch deployments and release readiness. |
| `building-payment-confidence-2026-02-26` | 404 | 38 slides | 53/75 · 70.7 | 79 / 81 / 87 | Keep after recovery. Worked deposit implementation and mocked boundaries. |
| `mentorship-at-scale` | 200 | Podcast | 70/85 · 82.4 | 89 / 89 / — | Keep. Publisher recording and the author’s reflection serve complementary needs. |
| `can-ai-take-this` | 200 | Podcast | 58/75 · 77.3 | 75 / 71 / — | Keep. The episode covers engineering responsibility. Consider a more descriptive title once search evidence is available. |
| `sharon-hack-the-visual-2015` | 200 | Project demonstration | 49/75 · 65.3 | 60 / 75 / — | Review placement. Distinct historical attribution warrants discovery from Projects or another relevant hub. |

The filename assessment compares each stem with its approved catalogue subject and context. Subject, context-dependent and generic stage preview profiles score 89, 78 and 63 respectively. Responsive and download variants receive small conciseness deductions for their added dimensions or deck context. The baseline lists all 307 previews, 203 responsive variants and 307 PNG originals with separate scores. These grades are editorial. Later comparison should use the same file profiles and verify any renamed slide against its original source. None of the ten decks has a public PDF download.

**Overlap and authority.** Keep the two documented payment versions distinct. April CityJS is the early first-screen experiment, Alicante reports the wider rollout, and Vienna adds the engineering history. In the API cluster, April teaches agreement and generation, HalfStack teaches ownership and release, and the short May synopsis warrants review. July JS Monthly teaches a method, while February’s payment deck demonstrates it end to end. Original decks, publisher links, articles and project references substantiate author experience. The two dated internal decks carry fewer independent event/source signals, and the author role difference remains visible.

## Weighted score and projections

Per-category points average the presentation evaluations. Performance includes only the hub and four measured detail routes. The search-intent category requires query and impression evidence for a weighted score. Semantic title scores use editorial intent fit, which does not establish observed search demand.

| Category | Weight | Current points | Evidence and confidence |
| --- | ---: | ---: | --- |
| Technical SEO | 20 | 14.27 | Full local and sampled public HTTP, canonical and sitemap evidence. High within the measured scope. |
| Content quality and uniqueness | 20 | 16.53 | Catalogue, slide evidence, summaries, source links and overlap review. Moderate. |
| Search intent and topical authority | 15 | Unassessed | No page/query Search Console export. |
| Information architecture | 10 | 7.87 | Hub, breadcrumbs, topic families and version paths. High for structure. |
| Internal linking | 10 | 7.53 | Distinct inbound source pages, contextual links and orphan. High for the local graph. |
| E-E-A-T and entity authority | 10 | 8.13 | Primary sources, work evidence and author entity. Moderate. No independent authority or backlink measurement. |
| Performance and user experience | 10 | 6.60 | Five measured routes and native browser journeys. Moderate for lab results. |
| Structured data | 5 | 4.00 | Actual JSON-LD, visible facts and author/breadcrumb references. High for delivered markup. Search features unverified. |
| **Total** | **85 assessed** | **64.93 · 76.4/100** | High-confidence structural evidence with limited external search and field evidence. |

The requested earlier **79/100 at 65% coverage** has no itemised score or category mask in the recorded baseline. A like-for-like delta cannot be verified. The tracked harness report separately recorded **78.8/100 at 85%** with fewer live HTTP samples and ecosystem-level judgements. The current audit observes more production URLs and uses per-presentation inputs. The difference reflects different evidence coverage. Change over time remains unverified.

Scenario scores keep the current category mask. Restoring stable ordinary 200s raises the six affected pages’ technical ratings to the verified peer score for a modelled **80.6/100**. The three title edits alone add one content-quality point per affected presentation for clearer topic differentiation, averaged across 15 records, for **76.6/100**. Both scenarios together model **80.9/100**. Positions, CTR and traffic remain unverified.

## Three tactical improvements after recovery

The three proposals have the largest well-supported clarity gains among source-backed presentations with currently reachable detail pages. HalfStack remains a useful follow-up at **89 → 98**, a smaller gain because its existing title is already descriptive. Vienna and React Native have promising naming opportunities after their routes work. The AI podcast and Sharon have lower topic or discovery certainty. CityJS and Alicante also benefit from being evaluated together so readers can tell which result each version explains.

| Presentation | SEO title now → proposed, with common author suffix omitted | URL, directory and slide filenames | Semantic title score | Intended query or reader need |
| --- | --- | --- | ---: | --- |
| React Alicante 2026 | From Isolation to Acceleration → **Payment iframe performance in Brazil — React Alicante 2026** | Retain `/speaker/react-alicante-2026`, `/slides/from-isolation-to-acceleration-2026-09-25/` and all 58 preview/original paths. | **68 → 95** | Payment iframe performance and a production rollout. The deck attributes the Brazil P90 result to multiple changes. Leave exact outcome and context in the existing copy. [Publisher and talk](https://frontieralicante.com/talks/2026) |
| CityJS London 2026 | From Isolation to Acceleration at CityJS London 2026 → **Showing the Vue cashier sooner with hybrid static rendering — CityJS London 2026** | Retain `/speaker/cityjs-london-2026`, `/slides/from-isolation-to-acceleration-2026-04-17/` and all 72 media paths. | **73 → 96** | Hybrid SSG and the first visible screen. Slide 22 records Brazil P90 LCP 3.84 → 2.60 s and overall P90 load 6.59 → 6.62 s. [Event organiser](https://luma.com/wubadkjm) |
| JS Monthly London July 2026 | Building Confidence at the Boundaries → **Outside-in testing for payment journeys — JS Monthly London 2026** | Retain `/speaker/jsmonthly-london-july-2026`, `/slides/building-confidence-at-the-boundaries-2026-07-23/` and all 64 preview/original paths. | **68 → 98** | Outside-in testing of payment boundaries. Concrete stakes and a sourced methodology make it stronger than the previous HalfStack naming candidate on incremental reader value. Recover the opening image first. [Official talk listing](https://londonjs.guild.host/presentations/building-confidence-g0q9e4) |

The mean score for these three metadata titles moves from **69.7 to 96.3**. The disposable HTML fixture changed only the HTML, Open Graph and Twitter title tags. The verifier returned 0 errors and the same two known warnings. Canonicals, static links and original visible headings matched the control. This tested output compatibility. Changing the current `shortTitle` field also changes visible and structured breadcrumbs, so implementation of a strictly metadata-only title needs an explicit metadata override or separate breadcrumb approval. Google may choose other text for title links. [Google title link guidance](https://developers.google.com/search/docs/appearance/title-link)

**URL and asset mapping.** All three recommendations are identity mappings for their existing routes and media. No new redirects are justified. The [previous pilot plan](speaker-quality-pilot.json) still passed as an unapproved comparison with six route aliases. It remains a separate hypothesis.

## Harness audit and priorities

The harness materially reduced manual inspection. It ran the frozen intake, export, hosting, visual comparator and browser contracts. All **35 frozen deterministic violations**, **3 additional deterministic violations** and **1 protected-pixel mutation** were detected in their fixture cases. Restored controls passed. No false positives were observed in the valid fixtures. Two out-of-suite false negatives reproduced from a disposable copy:

1. Remove `</urlset>` from `sitemap.xml` and run `node scripts/verify-speaker-output.js --dist <copy> --json`. The harness returned 0 errors. `xmllint --noout` rejected the same file. Add well-formedness checking before reading entries.
2. Remove all three trailing-slash source mappings from the plan JSON and run `npm run speaker:verify -- --plan <copy.json>`. It returned 0 errors. Current production explicitly normalises those variants. Require the variants specified by the migration’s compatibility policy and test them at the serving boundary.

The browser suite is valuable at release or for relevant rendering changes. Its covered static canonical, sitemap and asset assertions overlap the standalone export gate. Keep the 0.49 s inventory command for repeat audits and use the full suite for acceptance coverage. Deployment smoke checks, Search Console, role/source judgement and Google video eligibility remain outside the local gate. Token telemetry was unavailable. Manual work was limited to reading titles, slide labels and relationships, sampling public HTTP, and replaying uncovered cases. The build, browser and fixture suite required no intermediate interaction.

1. **Recover public HTTP before SEO work.** Inspect the deployed artifact and effective Cloudflare cache rules and purge history under separate authorisation. Confirm ordinary 200s on the ten affected paths from more than one edge, plus the same canonicals, content types and working old redirects. Add a read-only release smoke check that samples normal public URLs.
2. **Close both verifier gaps before allowing a route change.** Use the last deployed export as the alias comparison source. Add the two controlled failures to the existing acceptance tests.
3. **Establish search baselines and pilot one title at a time after recovery.** Use Search Console page/query data, URL Inspection and linked-page reports. Leave public slugs and media stable. Prefer launch-order evidence and comparable full windows after recrawl. Bring the author role and Sharon’s discovery placement back for editorial review. [Google site move guidance](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes) · [Search Console export](https://support.google.com/webmasters/answer/12919797)
