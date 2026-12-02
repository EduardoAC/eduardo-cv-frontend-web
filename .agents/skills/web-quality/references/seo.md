# Semantic and technical SEO

## Choose and verify a name

1. Read the primary source and compare the closest articles, projects, talks and collections. State the audience, reader question, distinctive answer and evidence limit in one short note. Use editorial identity for scope and claims. Treat inferred search intent as an editorial judgement.
2. Keep a strong current name. If it needs work, compare a few plausible lenses such as problem, technique, technology, outcome or case study. Score each candidate on the reader value the source supports. Evaluate titles, paths, directories and applicable filenames separately.
3. Give each surface its job. Align metadata, visible heading and introduction, media labels, contextual anchors, social tags and structured data around the same subject. Preserve the wording needed for narrative, attribution and navigation. [Google title links](https://developers.google.com/search/docs/appearance/title-link) · [Google snippets](https://developers.google.com/search/docs/appearance/snippet)
4. Compare keeping the name, metadata only, a page move and a page plus media move. Weigh reader benefit, existing links, maintenance and compatibility. Use the smallest change that earns its cost. Published path moves need the existing migration contract and a reviewed alias inventory. [Google site moves](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes)

## Editorial scorecard

Use the established weights. Rate each criterion from 0 to 5 and sum `weight × rating / 5`. Use 0 for contradictory or unusable, 1 for materially deficient, 2 for generic or unclear, 3 for adequate and accurate, 4 for strong and differentiated, and 5 for excellent with explicit evidence. Cite the source and rationale. Score the editorial title without routine author attribution.

| Criterion | Weight | A strong rating requires |
| --- | ---: | --- |
| Factual accuracy and source fidelity | 25% | Claim, scope and ascribed causes match the source. A screen rendering measure cannot stand in for overall readiness. |
| Search intent | 20% | The name answers a recognisable reader question at the right breadth. An application example alone gives a general method too narrow a scope. |
| Descriptive clarity | 20% | The name tells a reader what they can learn without internal product vocabulary or keyword lists. |
| Differentiation | 15% | The name distinguishes the resource's purpose from its closest neighbour. Two event versions can share an original title. |
| Conciseness | 10% | Every qualifier clarifies the subject, scope or necessary identity. |
| Editorial and architectural consistency | 10% | The name fits the author's voice and the surface's job. A media name describes the actual asset and fits existing revision conventions. |

A proposed migration should improve on the existing name, reach 90/100 with full factual accuracy and have a concrete benefit that justifies moving. Scores guide review. Unavailable source evidence, search demand and field outcomes stay unresolved. The harness verifies explicit contracts. Editorial review evaluates facts, scope, overlap and reader value.

## Check the export

For speaking, run `npm run speaker:verify -- --json` against the real static export. Use `--inventory` to capture metadata, sitemap, links and schema evidence. Use `--base-ref <reviewed-ref>` for compatibility and `--previous-redirects <old-export/_redirects>` when the hosting rules changed. See the [publishing contract](../../../../docs/speaker-quality-contract.md).

Fetch the production-mode local response and inspect status, redirect chain, canonical, title and robots directives. Check server-delivered HTML when possible as well as rendered metadata. Keep canonical, sitemap and internal links consistent with index intent. Verify robots.txt, structured data and social tags only when affected. Review metadata against visible content. Record the affected routes and actual values without making ranking claims. [Google Search Central](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)
