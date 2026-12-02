# Semantic and technical SEO

## Choose and verify a name

1. Read the primary source from setup through decisions and outcomes, including approved supporting material when available. Record the problem, constraints, source and target operating models where applicable, and evidence limits. Identify which technology defines the change and which supports it.
2. Compare the closest articles, projects, talks and collections. State the reader's question and the source's distinctive answer. Treat inferred search intent as editorial judgement and record missing demand evidence.
3. Keep a strong current name. Compare a few distinct lenses when needed. Use origin and destination for an evidenced transformation, the method for transferable practice, and product, outcome or event identity when it best serves the reader. Prefer natural order and the shortest wording that keeps material distinctions. Score titles, paths, directories and applicable filenames individually.
4. Align the visible title, introduction, metadata, canonical URL, dated media, breadcrumbs, structured data and anchors around the subject. Preserve the role and identity of each surface. [Google title links](https://developers.google.com/search/docs/appearance/title-link) · [Google snippets](https://developers.google.com/search/docs/appearance/snippet)
5. Compare keeping the current paths, updating metadata and moving the page or media. Weigh reader benefit against known organic visibility, backlinks, historical aliases, redirect capacity and maintenance. Record missing evidence. Use the smallest justified change, and rehearse approved moves against the previous export. [Google site moves](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes)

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

## Check the export

For speaking, run `npm run speaker:verify -- --json` against the real static export. Use `--inventory` to capture metadata, sitemap, links and schema evidence. Use `--base-ref <reviewed-ref>` for compatibility and `--previous-redirects <old-export/_redirects>` when the hosting rules changed. See the [publishing contract](../../../../docs/speaker-quality-contract.md).

Fetch the production-mode local response and inspect status, redirect chain, canonical, title and robots directives. Check server-delivered HTML when possible as well as rendered metadata. Keep canonical, sitemap and internal links consistent with index intent. Verify robots.txt, structured data and social tags only when affected. Review metadata against visible content. Record the affected routes and actual values without making ranking claims. [Google Search Central](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)
