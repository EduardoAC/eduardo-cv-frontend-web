# Semantic and technical SEO

## Choose and verify a name

1. Read the primary source from setup through decisions and outcomes, including approved supporting material when available. Record the problem, constraints, source and target operating models where applicable, and evidence limits. Identify which technology defines the change and which supports it.
2. Compare the closest articles, projects, talks and collections. Record one line per resource with the intended reader, their primary question, the source-backed answer and how it differs from its nearest neighbour. Identify the technology, transformation or outcome that makes the answer specific. Treat inferred search intent as editorial judgement and record missing demand evidence.
3. Keep a strong current name. Compare a few distinct lenses when needed. Use origin and destination for an evidenced transformation, the method for transferable practice, and product, outcome or event identity when it best serves the reader. Establish page purpose, primary and secondary intent, technical scope and the evidenced transformation. Compare content, author and event emphasis when useful, recording what each retains and removes. Remove filler first. Preserve distinctive scope before considering display width. Conciseness follows clarity, with no mandatory character target. Score titles, paths, directories and applicable filenames individually. For the domain term, prefer the established name of the discipline that the page, its tags and its cited references use, such as web performance over frontend performance, and keep the distinctive method or scope beside it. A blog image directory need not match the slug, so existing asset paths are not a reason to keep a weaker slug.
4. Preserve the official conference title and visible heading. Use the search title for the resource’s distinctive technical question, and the description for the reader’s expected value within the visible scope. Evaluate author and event branding per page and channel. Identity pages generally benefit from full identity. Topic pages can omit a suffix while visible attribution and author entities carry identity. Approved exact wording takes precedence over template defaults. Treat HTML title, social text, H1, conference title and canonical as separate contracts. Verify generated HTML and inherited templates as well as Open Graph and Twitter text. Keep the canonical URL when the wording can solve the discovery problem. [Google title links](https://developers.google.com/search/docs/appearance/title-link) · [Google snippets](https://developers.google.com/search/docs/appearance/snippet)
5. Compare keeping the current paths, updating metadata and moving the page or media. Weigh reader benefit against known organic visibility, backlinks, historical aliases, redirect capacity and maintenance. Record missing evidence. Use the smallest justified change, and rehearse approved moves against the previous export. [Google site moves](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes)

For an approved content map, bind each decision to the stable content identity and record the source, distinct reader question and affected destinations once. Retain a source-backed introduction when it already delivers the approved intent. If an explicit no-redirect exemption applies, require a scoped retirement record, no legacy page or new redirect at the retired path, and direct destinations for retained historical aliases. Keep deck identifiers independent of detail URLs.

## Editorial scorecard

Use the established weights. Rate each criterion from 0 to 5 and sum `weight × rating / 5`. Use 0 for contradictory or unusable, 1 for materially deficient, 2 for generic or unclear, 3 for adequate and accurate, 4 for strong and differentiated, and 5 for excellent with explicit evidence. Cite the source and rationale. Score the editorial title without routine author attribution.

| Criterion | Weight | A strong rating requires |
| --- | ---: | --- |
| Factual accuracy and source fidelity | 25% | Claims, causes and scope match the source. Where relevant, distinguish first rendering from readiness and project duration from execution time. |
| Search intent | 20% | The name answers a recognisable reader question at the right breadth. An example can illustrate a method with broader application. |
| Descriptive clarity | 20% | Natural word order conveys the primary engineering subject and gives supporting technologies their proper role. |
| Differentiation | 15% | The name conveys a source-backed technical distinction that matters alongside the closest resource. |
| Conciseness | 10% | Each qualifier adds necessary scope, identity or meaning. Judge length against information retained. |
| Editorial and architectural consistency | 10% | The wording fits the author, the surface and its neighbours. A dated deck name describes the actual material and identifies the revision. |

These anchors retain the previous weights and scale. For migration recommendations, use 90/100 and full factual accuracy as editorial review guidance alongside a concrete benefit that justifies moving. Apply approved naming as reviewed and verify its publication contract. Editorial scores estimate relevance and fidelity. Report organic visibility and field outcomes only when measured.

## Worked URL examples

For a new speaking page, write a lowercase, hyphen-separated slug around the technical subject a visitor would recognise. Include the platform, method or scope where it distinguishes the work. Include an event or date when it identifies the resource readers are seeking. Keep the appearance ID and original conference title separate from the public slug. For dated deck directories, keep the revision date with the technical stem.

| Reader need | Before | Reviewed path | Editorial URL score |
| --- | --- | --- | ---: |
| AWS migration across tenants and infrastructure management models | `/speaker/aws-ug-uk-2026` | `/speaker/aws-multi-tenant-frontend-migration-from-console-to-terraform` | 75 → 98 |
| Earlier first render through a specific Vue approach | `/speaker/cityjs-london-2026` | `/speaker/vue-hybrid-static-rendering` | 75 → 95 |
| Production improvements across the payment iframe critical path | `/speaker/react-alicante-2026` | `/speaker/payment-iframe-performance` | 75 → 95 |
| A transferable testing method and where to apply it | `/speaker/jsmonthly-london-july-2026` | `/speaker/outside-in-testing-at-system-boundaries` | 75 → 96 |
| A contract-first workflow | `/speaker/cityjs-jsmonthly-april-2025` | `/speaker/automating-api-contracts` | 93 for the reviewed path |

In the AWS example, `aws` identifies the platform, `multi-tenant-frontend` identifies the architecture, and `migration-from-console-to-terraform` identifies the change in operating model. Each part earns its place in the long slug. The talk explains how the team moved to dedicated accounts and Terraform, including cutover and retirement. The [AWS article](../../../../content/posts/frontend-infrastructure-at-scale-aws-s3-cloudfront-migration.md) gives the architectural rationale. Its descriptive URL serves that distinct purpose. CityJS and Alicante show how to distinguish two talks about the same system by naming the rendering method for one and the wider production problem for the other.

The AWS SEO title moved from “Migrating a payment frontend to dedicated AWS” to “Multi-Tenant Frontend Migration on AWS: From Console to Terraform” and scored 89 → 98. The deck directory moved from `/slides/zero-incidents-aws-migration-2026-11-18/` to `/slides/aws-multi-tenant-frontend-migration-from-console-to-terraform-2026-11-18/` and scored 87 → 96. These scores describe editorial fit. Measure organic search outcomes separately. [AWS audit and scorecard](../../../../docs/speaker-aws-seo-2026-12-02.md#url-review) · [Earlier migration scores](../../../../docs/speaker-tactical-seo-2026-12-02.md#comparable-scores)

Retaining a URL can also be the right editorial decision. `/speaker/halfstack-vienna-2026` stayed stable at 75 while its revised SEO title reached 96. `/speaker/mentorship-at-scale` already names a recognisable topic and episode at 89. Use the evidence of reader benefit and compatibility costs to decide whether to move a page.

For an approved move, check both old page variants, earlier aliases, slide fragments and the actual exported media URLs, including rendered `srcset` assets. The AWS review identified 13 generated cover URLs across four migrations and added direct mappings. Verify the new canonical and its references on the candidate. Record public HTTP results separately so a passing local preview cannot be mistaken for a live migration. [Verification evidence](../../../../docs/speaker-aws-seo-2026-12-02.md#compatibility-and-quality)

## Check the export

For speaking, run `npm run speaker:verify -- --json` against the real static export. Use `--inventory` to capture metadata, sitemap, links and schema evidence. Use `--base-ref <reviewed-ref>` for compatibility and `--previous-redirects <old-export/_redirects>` when the hosting rules changed. See the [publishing contract](../../../../docs/speaker-quality-contract.md).

Compare the initial HTML from the reviewed and candidate exports. For a metadata edit, record the route, H1, canonical, title, description and inherited social text. Reuse that inventory for the outcome report. Check uniqueness and the approved rendered values with the gate, and review scope, overlap and evidence against the visible content with editorial judgement. Check status, redirects, robots, sitemap and structured data where affected. Record public responses separately from the local export and reserve ranking claims for measured results. [Google Search Central](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)

Check that each machine-readable URL has a single source. A static public file and a framework-generated route for the same path can conflict in development even when the export looks correct. Verify the ordinary response in both modes when changing route ownership.

## Audit a connected content area

1. Save the reviewed export and run the native inventory. Compare neighbouring pages by the question they answer and the evidence they offer. Shared context can serve an overview, method, worked implementation or historical record. Use page/query data to assess observed competition.
2. Inspect links in both directions in the rendered HTML. Backlinks may come from a catalogue or relationship declaration. Preserve an authored link that already serves the reader. Reuse canonical topic collections and shareable filters.
3. Give titles and slugs a distinctive problem, transition or outcome. Include technologies when they clarify the distinction. The AWS Console to Terraform example earns its length by naming the management change and multi-tenant frontend scope. Consider representation in metadata, established URLs and the cost of migration together.
4. Compare ordinary public status and `Location`, canonicals, robots, sitemap and assets with the reviewed export. Recheck inconsistent results on a fresh cache key. A recovery needs canonical 200s and direct legacy redirects on ordinary requests after cache fill. [Cloudflare single-file purge](https://developers.cloudflare.com/cache/how-to/purge-cache/purge-by-single-file/)
5. Check visible facts and entity references across profiles, articles, talks and projects. For recordings, inspect the publisher link, initial and rendered containers, user activation and outgoing requests. General schema validity, watch-page eligibility and Search Console video indexation require distinct evidence. [Google video guidance](https://developers.google.com/search/docs/appearance/video)
6. Score before and after with the same criteria and evidence coverage. Report the supported subtotal, measured scope and missing data. Keep historical audit scores with their original rubric.

Assess technical search, branded search, conference discovery, social previews and publisher references separately. Check recording links and idle players with consent intact. Publisher links, video eligibility and measured indexing need separate evidence. Player activation does not establish watch time or publisher views. Use dated official Google guidance. Disclose unavailable analytics and compare equivalent pre/post page/query cohorts, with indexing lag, consent and seasonality recorded.

Metadata consistency is the default when search, social and content discovery communicate the same editorial subject. A channel distinction needs an explicit reader purpose and source evidence. Keep branding decisions separate where the current caller supports them. Before proposing configuration or removing overrides, trace consumers and templates with frontend-architecture. Preserve justified exceptions and validate actual outputs.

## Strategic discovery

Use the [canonical discovery method](discovery.md) and [compact report format](discovery-report-template.md) for strategic audits. Keep narrow implementation checks scoped to their approved outcome. The method owns comparison triggers, PROPOSE/RETAIN/INVESTIGATE decisions, branding and missing-asset investigation.

### Verify the served move

Check the generated artifact, hosting runtime and production hostname separately. Compare ordinary first and repeat responses against the frozen export for the destination, legacy URLs and affected referring pages. Verify contextual links in the relevant main content or article as well as shared navigation. A current footer can coexist with a stale body link. Include negative controls for a cached legacy 200, wrong canonical, stale sitemap, missing destination and generic fallback HTML returning 200. Verify a historic fragment in the browser after a permanent redirect. When a route has a private preview mode, keep the public export as the default and scan the deployable HTML and client payloads for preview-only content before upload. A crawler directive alone cannot enforce publication scope.

Record the UTC time, ordinary or diagnostic request mode, effective URL, status or redirect hops, edge identifier and cache response headers where available. Bind each capture to the reviewed export and response hash or agreed semantic fields. Retrieved document labels and snippets are clues about discovery. Raw HTML and HTTP responses verify title, canonical, indexing directives and delivery. Mark each unavailable field unverified. Before comparing scores, check the rubric revision and the specific criteria assessed in both runs. Matching totals or denominators alone do not establish comparability.

## SEO ecosystem rules

Declare the scope and report evidence per rule. Run the local site inventory with
`node scripts/verify-seo-output.js --inventory --revision <sha>` on the corresponding export.
Use `npm run seo:verify` for deterministic local gates. Keep JSON and repeated HTTP captures
in the evidence directory and retain compact summaries. Native page/family validators still
own family-specific schema, media, device and delivery checks.

| Rule | Evidence and decision |
| --- | --- |
| SEO-E01 Scope | Declare page, family or ecosystem. For pages, trace the parent and relevant inbound/outbound journeys. For families, include their hubs and detail pages. For the ecosystem, reconcile the route manifest, static HTML, sitemap and crawl, including errors, explicitly excluded routes and old paths. Inspect home, primary navigation, taxonomy and identity pages. |
| SEO-E02 Link graph | Keep raw href, normalized page, query and fragment, eligibility, DOM locator, anchor and region. Separate primary nav, footer, breadcrumb, editorial, related, author, taxonomy, pagination, CTA, asset, external and unknown. Check classification by sampling real markup, including article-local footers. Report BFS depth from home, unique referring pages, contextual degrees, sitemap-only, orphan, unreachable, template-only, broken and noncanonical paths separately. |
| SEO-E03 Strategic entry | Map declared goals and audiences to existing destinations. Inspect rendered routes from home and primary navigation on desktop and mobile. Flag a missing intended entry or footer-only strategic destination. Document useful alternatives for approved exceptions. |
| SEO-E04 Semantic edges | Trace complementary formats in both directions. Require an exact source, target, anchor and reader benefit before adding a missing direction. Treat asymmetry as a review candidate. Preserve useful one-way citations and reject irrelevant reciprocal links. |
| SEO-E05 Topics | Record the distinct question, content depth, competing pages and complementary formats for each cluster. Prefer an existing hub to a duplicate collection. Check repeated visible labels for ambiguity, preserving legitimate original event titles and approved search titles. |
| SEO-E06 Identity | Trace author, about, experience and learning resources as reader journeys. Verify relevant claims, metrics, dates, credentials and source attribution. Treat credibility as an editorial assessment. |
| SEO-E07 Technical | Inspect canonical cardinality, status, redirects, sitemap, robots and robots metadata, headings, social metadata, structured data, anchors/assets and query behavior. Verify deployment rules and deployed responses separately. A local HTTP simulation, framework redirect or cache-busted response cannot establish ordinary production permanence. Mark missing evidence unknown. |
| SEO-E08 Peers | Sample home plus up to two representative pages per applicable capability. Score observed positioning, primary nav, talk detail, cross-links, topic hubs, educational paths and engagement on 0 absent, 1 weak, 2 adequate, 3 strong, 4 exemplary. Record date, URLs, supporting examples, justified N/A and U (unverified). Draw transferable ideas for the site's objectives without estimating audience or authority. |
| SEO-E09 Verdict | Report audit validity, page/family/ecosystem quality, technical checks and publication readiness separately. Missing mandatory evidence and unresolved critical findings block unconditional acceptance. Document relevant approved exceptions and never average page scores into ecosystem certification. |

### Observable ecosystem rubric v1

Score each dimension from criterion evidence. The five criteria within each dimension
have equal weight. Use 0 absent/failed, 25 major gaps, 50 partially adequate, 75 mostly
met, or 100 met. Use actual pass percentages for executable criteria. Record scope,
evidence, rationale, tested/eligible counts and justified exceptions per criterion.

| Dimension | Weight | Criteria |
| --- | ---: | --- |
| Content and intent | 25% | First-hand depth, distinct intent and titles, audience questions, descriptive headings and anchors, useful coverage |
| Linking | 25% | Reachability, intended entry points, contextual inbound coverage, justified cross-format directions, link and anchor integrity |
| Topics | 20% | Coherent clusters, complementary formats, useful taxonomy, distinct intent, relevant links |
| Architecture | 15% | Goal-aligned nav/home, parent and breadcrumb paths, click depth, author/about journeys, engagement paths |
| Credibility | 15% | Accurate identity, supported claims, first-hand case studies, attribution, verified resources |

Calculate weighted lower and upper bounds with unknowns set to 0 and 100 respectively.
Exclude only justified N/A criteria within a dimension. Report the known-score conditional
estimate and observed coverage separately. Technical gates are noncompensatory.
Existing editorial and release rubrics retain their historical scope and weights.
