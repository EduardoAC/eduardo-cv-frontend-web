# Speaking publishing quality contract

The original acceptance record was frozen on 2 December 2026 against revision `9363b87fa1d6cbec5ff4ce03217b924924c8c348`. The matrix and literal outcomes in `tests/fixtures/speaker-quality-acceptance.json` record the current contract. Change an expected result only with a documented reason and review of the diff. The pilot acceptance dataset had no external reviewer or withheld dataset.

| Gate | Acceptance |
| --- | --- |
| A · Intake | Approve a deck with a recording, a delivered appearance with neither, a historical slug, repeated work at different events and factually distinct appearances with identical original titles. Reject duplicate or invalid IDs/slugs, unsafe or colliding destinations, incorrect slide sequence, missing or mismatched assets, dates and broken references. |
| B · Export | Read static HTML, XML, robots.txt and hosting files with the runtime disconnected. Every catalogue route has a title, description, self-canonical, consistent robots and applicable sitemap inclusion. Verify internal anchors, public discovery, ARIA references, social and breadcrumb destinations, and catalogue-backed schema fields. Check each declared resource label and destination once in its assigned section. Reject missing public assets and unexpected slide files. |
| C · Compatibility | Require explicit direct permanent mappings when a reviewed route or asset changes. Inventory carousel previews, rendered `srcset` variants and approved downloads. Reject missing mappings, occupied destinations, loops, chains and missing targets. Preserve current IDs and prior aliases. Use the planner for mapping and collision checks, a Pages preview for served redirect rehearsal, and public GETs to verify the released routes. |
| D · Experience | Existing Chromium journeys, keyboard, axe, responsive and theme checks, and analytics stay green. A protected archive or invitation pixel mismatch fails when compared to the reviewed capture. Capture approval is an owner decision. |
| E · Delivery | Keep existing image validation and blog warning budgets. Compare cold loopback resource requests, bytes, dimensions, player activation and layout stability across equivalent builds. Investigate existing warnings and disclose unavailable performance budgets, lab results and field data. |
| F · Editorial | Flag misleading names and overlapping presentations for review. Reject unsupported claims or unapproved sources in review, even when syntactically valid. Facts, reading value, permission, and Google video eligibility require evidence beyond a passing command. |

## Search guidance and project policies

- Search eligibility requires crawlable, successful responses with indexable content. Google needs crawl access to read `noindex`. This project checks the local export and separately verifies public HTTP responses when authorised. [Search Essentials](https://developers.google.com/search/docs/essentials) · [Robots directives](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag)
- Consistent canonical, contextual crawlable links, descriptive URLs, appropriate image metadata, direct permanent redirects and meaningful sitemap dates are official recommendations. Sitemap submission and canonical declarations are signals. [SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) · [URL structure](https://developers.google.com/search/docs/crawling-indexing/url-structure) · [Canonicalisation](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) · [Sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) · [Crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable) · [Image SEO](https://developers.google.com/search/docs/appearance/google-images) · [Site moves](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes)
- Keep structured data faithful to visible content. A crawlable publisher link and an interaction-loaded player are the site’s current recording contract. Eligibility for Google video features depends on watch-page, embed, thumbnail and indexing evidence. Lab performance and field Core Web Vitals measure different conditions. [Structured data](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data) · [Video](https://developers.google.com/search/docs/appearance/video) · [Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals)
- Use the stable appearance ID for event identity, analytics and contextual talk links, `workKey` for versions of one presentation, `familyKey` for technical discovery, `slug` for the public route, and deck and slide IDs for public revision and fragments. Preserve the original `title`. Metadata defaults to `shortTitle` or `title` and `premise`. Use approved `seo.title`, `seo.description` and `seo.subject` for a search-specific override and `detail.introduction` for approved detail-page copy. Keep the breadcrumb label and archive premise independent of those overrides. Current policy indexes pages with an approved deck, available recording or substantive background. Event source, date precision, exact export approval and per-download permission are part of intake.
- Prefer a descriptive topic for new speaking slugs and add event or year when needed to distinguish appearances. Keep one dated deck directory and numbered previews that describe the actual slide. Follow the existing export rules for responsive variants and downloads. Judge historical and repeat exceptions against the source and public URL stability.

## Editorial scorecard

Use the [web-quality editorial scorecard](../.agents/skills/web-quality/references/seo.md#editorial-scorecard). The [delivery retrospective](speaker-seo-learning-2026-12-02.md) has worked examples and transfer cases. No word count, title length, schema type quota or similarity threshold determines editorial acceptance.

## Existing exceptions

`sharon-hack-the-visual-2015` is a public, indexable project demonstration. Its discovery path is the hackathon card on Projects, and the curated speaking archive excludes demonstrations. The verifier accepts this path for Sharon’s exact ID, route and format. Losing both discovery links produces a warning for this entry. Canonical, sitemap, robots and schema checks still apply.

Speaking canonicals omit `lastmod` until a significant modification date is supported. The verifier warns on a legacy hub timestamp when comparing previous exports.

## Run the gate

- Use `npm run speaker:intake -- <request.json>` for a dry run. Use `npm run speaker:validate -- --id <appearance-id>` to check a current record and catalogue uniqueness.
- Use `npm run speaker:check` for the production export, acceptance tests and browser journeys. `npm run build` includes the static verification step. `npm run speaker:verify -- --json` reuses an existing export for quick diagnosis. Use `--inventory` for an audit snapshot.
- Use `npm run speaker:verify -- --plan <plan.json>` against the pre-change export. Start with the [route-only example](speaker-quality-pilot.json) and include `deckSlug` for a slide directory move. Keep the appearance ID stable and record former slugs in `content/speaker/url-migrations.json` so the existing generator emits the Cloudflare Pages rules. The two controlled fixtures cover malformed sitemap XML and a missing trailing-slash alias. [Cloudflare Pages redirects](https://developers.cloudflare.com/pages/configuration/redirects/)

For metadata reviews, compare the route, `h1`, `canonical`, `title`, `description` and `social` from the two exported inventories. The controlled cases exercise missing and duplicate descriptions, a stale but unique title with matching social titles, an out-of-sync social description, and a search title appearing as the H1. An existing pair with the same conference title verifies that search titles can be distinct. Use the source review for competing intent, chronology and metric meaning.

When the owner explicitly approves retiring specific detail URLs without redirects, record each previous slug and appearance ID as `retiredDetailSlug` in the existing URL migration registry. Verify that neither the page nor a redirect from that path is exported. Earlier aliases with a retired destination must point directly to the live canonical. Media compatibility and the default redirect requirement for other moves still apply.

## Verify cross-page relationships

The export verifies the author profile and Projects against the shared Person ID. For each catalogue-linked article it checks the named `BlogPosting` author and publisher reference. The visible breadcrumb must agree with its structured breadcrumb. Initial recording markup must expose the publisher link with an idle facade. The browser suite observes YouTube-family requests and verifies stable player geometry after explicit activation. The article export test covers plain and labelled references, including an existing directly authored anchor. Source attribution, useful link placement and accurate technical scope remain editorial review items.

The controlled acceptance suite includes missing and conflicting canonicals, sitemap and robots drift, direct redirect mapping, unsupported schema and public-media faults. It also replays a changed breadcrumb, premature player, disconnected Projects identity and disconnected article publisher. Compare visual and delivery evidence separately with the same reviewed export.

## Verify a migration release

1. Retain the reviewed pre-change export’s `_redirects`. Run `npm run speaker:verify -- --base-ref <reviewed-ref> --previous-redirects <old-export/_redirects>` against the candidate to check prior aliases as served by that export, including aliases whose destination moved again.
2. Rehearse new and changed rules with the repository’s Wrangler Pages preview. Require one direct permanent redirect for each historical page variant and moved preview, responsive image and permitted download. Check the target’s status, media type and checksum where bytes should be preserved. If the pinned local workerd rejects the default compatibility date, pass a supported date to the preview command and record it with the result.
3. Use ordinary public GETs without query parameters for release acceptance. Record the initial status, final destination and content type, plus `CF-Cache-Status`, `Age` when present and `CF-Ray`. After an authorised rollout, check the new canonical URLs and replay old page variants and representative media links. A fresh query is useful for diagnosing a stale cache entry. Keep that result separate from the canonical URL check, and report which edge answered.

See the [2 December audit](speaker-seo-audit-2026-12-02.md) and [tactical verification](speaker-tactical-seo-2026-12-02.md) for the observed cache recovery, preview rehearsal and comparable scores.

See the [AWS migration and catalogue URL audit](speaker-aws-seo-2026-12-02.md) for the rendered cover alias check, full catalogue replay and naming evaluation.
