# Targeted speaking SEO improvement — audit context

**Audit reference:** 3 December 2026, 08:19 GMT re-audit of https://eduardoac.dev/speaker.

**Scope:** Sections 6 (HalfStack Vienna) and 8 (metadata improvements) only. The website owner confirms the latest deployment is live. The observations below are historical audit evidence and must be checked against the current repository and deployed output before editing. They are not a fresh crawl or a guarantee of current metadata.

## 1. Objective and protected constraints

Make the Vienna appearance an authoritative overview of the payment engineering journey and improve the descriptive metadata of the seven identified appearances. Increase reader value and communicate credible Staff/Principal-level engineering judgement, without changing the established professional identity or pursuing unrelated SEO work.

Preserve the existing URLs, original conference titles/H1s, slides, recordings, slide previews/downloads, archive, invitation section, visual theme, accessibility, analytics and consent behaviour. Do not add landing pages, change route structure, or redesign the site. Maintain the distinction between official talk title, SEO title, editorial description and event identity. Do not expand the task into site-wide linking, schema, breadcrumbs, performance optimisation, or professional identity changes; regression checks for these areas are permitted.

### E-E-A-T and personal brand authority contract

- Experience: use the author's first-hand production engineering work and real constraints.
- Expertise: explain decisions, trade-offs, sequencing and measurable outcomes rather than listing technologies or making generic claims.
- Authoritativeness: connect the Vienna overview to relevant existing specialist resources and verified conference material.
- Trustworthiness: verify facts and metrics against original material, preserve team attribution, clarify metric definitions and causality, distinguish later related work from material actually presented, and do not invent content or imply a current formal job title. Do not expose private or confidential material.
- E-E-A-T is not a directly measurable Google ranking factor. No claim of traffic, hiring, or ranking improvement without evidence.

## 2. Finding 6 — HalfStack Vienna

- Page observed: https://eduardoac.dev/speaker/halfstack-vienna-2026 (resolve the current canonical route in the repository).
- Original title: The Little iFrame That Wanted to Become the Biggest Payment Platform (preserve exact source spelling and existing visible heading).
- Audit observed SEO title: The Little iFrame at HalfStack Vienna.
- Audit observed a 55-slide recorded presentation covering approximately 20 months of payment platform engineering evolution. Verify all details against the original slides and existing source material.
- Previous provisional editorial score: 89/100, normalised over the 65% of the SEO framework assessed; not a complete technical SEO score.
- Opportunity: make this the overview of the engineering journey, with specialist talks/articles providing depth. The audit observed several links into Vienna but did not consistently find outgoing links to the specialist resources.

### Proposed narrative and explicit relationships

| Dimension | Editorial direction | Candidate destinations |
|---|---|---|
| Delivery acceleration | Move from larger/manual releases towards independently validated changes, trunk-based development and continuous deployment | February delivery talk; existing continuous deployment article if available |
| Engineering confidence | Show how outside-in testing and evidence supported safer delivery | JS Monthly outside-in testing talk; February payment testing talk; outside-in testing articles Parts 1 and 2 |
| Developer efficiency | Explain shared repository/package decisions and their trade-offs | Relevant existing monorepo/shared-package content, only if found |
| Customer experience | Explain the broader payment iframe critical-path optimisation and the specific Vue hybrid static rendering experiment | React Alicante payment iframe performance talk; CityJS Vue hybrid static rendering talk |
| Related infrastructure evolution | Offer further reading on the AWS migration, separately labelled if not actually covered in Vienna | AWS migration from Console to Terraform talk or companion article |

Known candidate paths (verify preferred URL and actual relationship before using):

- /speaker/moving-fast-with-confidence-2026-02-20
- /speaker/building-payment-confidence-2026-02-26
- /speaker/outside-in-testing-at-system-boundaries
- /speaker/payment-iframe-performance
- /speaker/vue-hybrid-static-rendering
- /speaker/aws-multi-tenant-frontend-migration-from-console-to-terraform

Use source-supported chronology rather than forcing the listed dimensions into a historical order. Explain the connective narrative concisely within existing components. Use natural contextual links and avoid repeated destinations in adjacent sections. Add a return link from a directly related specialist resource only if missing, useful and necessary to the Vienna journey; no general linking sweep.

Do not equate the combined payment readiness improvement with the LCP benefit of the isolated static-rendering experiment. Verify any figures before adding them; do not assume an outcome was attributable solely to the author or one intervention.

## 3. Finding 8 — Metadata candidates

The re-audit returned the following titles (author suffix omitted). Recommended titles are editorial candidates, not mandatory verbatim strings. Validate against source material, existing conventions and the page's distinct purpose. Do not invent coverage to justify a title.

| Appearance | Observed SEO title | Candidate SEO title |
|---|---|---|
| HalfStack Vienna | The Little iFrame at HalfStack Vienna | Scaling a Payment Platform: A 20-Month Engineering Journey |
| February payment testing | Building Payment Confidence | Integration Testing Payment Flows with Outside-In Testing |
| February deployment | Moving fast with confidence in Player Cashier world | From Release Candidates to Continuous Deployment |
| HalfStack London | Shift left on API client generation | Shift Left with Automated API Client Generation and GenX API |
| React Native London | Makers don’t need guidelines | Developer Freedom and the Hidden Cost of Missing Engineering Standards |
| React Advanced London | Shifting Left with Automated API Clients | Contract-Driven TypeScript API Client Generation |
| CityJS warm-up | Automating API Contracts | Automating OpenAPI Contracts for Frontend and Backend Development |

For each: inspect HTML title, meta description, OG title/description and existing social metadata inheritance; preserve canonical URL and visible original title. Update only metadata justified by the source and ensure distinct reader intent. For the February talks, preserve their historical scope rather than duplicating later specialist talks. For React Advanced, use conservative wording when source material is sparse. Verify OpenAPI and TypeScript claims rather than assuming them. Keep GenX API prominent only where it is part of the talk's actual content. Use the site’s existing author suffix convention; evaluate clarity and likely truncation without rigid character-count guarantees.

The speaking hub and already differentiated AWS, Alicante, CityJS 2026 and JS Monthly testing titles are protected from opportunistic rewrites.

## 4. Acceptance and measurement

- Vienna content explains the broader journey and points to relevant deeper resources, while remaining a conference appearance rather than a CV or duplicate article.
- Each of the seven titles and descriptions is reviewed, with a recorded decision and evidence (updated or retained with rationale). Vienna metadata belongs to the metadata work package, not both commits.
- Original H1s, URLs, assets, navigation and visual experience remain intact.
- No duplicate metadata or avoidable repeated links introduced; links resolve to intended canonical routes.
- Use existing build, test, rendered-page, accessibility and visual regression checks as supported; record actual results and unavailable checks. Compare local branch evidence separately from production evidence and record deployment SHA only when verified.
- Reassess Vienna and metadata quality using the same original weighted categories where comparable; mark unmeasured categories unverified. Prior ecosystem baseline: 58/65 assessed points (89.2/100 normalised). Do not extrapolate a full-site score from these two targeted work packages.

## 5. Reference guidance

- Google title links: https://developers.google.com/search/docs/appearance/title-link
- Google snippets: https://developers.google.com/search/docs/appearance/snippet
- Google crawlable links: https://developers.google.com/search/docs/crawling-indexing/links-crawlable
- Google helpful content and E-E-A-T: https://developers.google.com/search/docs/fundamentals/creating-helpful-content

Consult current guidance during implementation. These references are supplied for validation, not newly retrieved in preparing this document.

## 6. Reusable factory learning

After implementation and outcome review, capture only validated reusable principles: differentiate overview and specialist content; preserve event identity while describing technical intent in metadata; use evidence-backed titles; protect metrics/causality and chronology; avoid redundant links; verify rendered metadata rather than configuration alone. Extend existing tracked skills/rules/context and deterministic regression checks, not ignored scratch files. Measure actual available model/token telemetry and append a dated task/model benchmark using the repository's existing convention. Do not fabricate missing measurements.
