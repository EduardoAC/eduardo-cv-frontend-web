# Software Factory evolution delivery state

| Field | Recorded state |
| --- | --- |
| Seed | 2.0 |
| Active slice | D01a |
| Base | `c1b574aee45307d68a322dd146d1c231e1fda0c6` from fetched `origin/main` |
| Branch | `feature/factory-evolution-d01a` |
| Planning checkpoint | `0cb40a4` |
| Reviewed product manifest SHA-256 | `92af2729b6d63598d8022819877679326f78755d27f7ca483a7e1ea39fc2775a` |
| Product commit | `c73bdd3f4eec5590406ba53abf265ec5c25196d8` |
| Status | Draft handoff. A pre-existing Factory telemetry test failure prevents a fully green release. |
| Latest pushed product | `c73bdd3f4eec5590406ba53abf265ec5c25196d8` |
| Pull request | Eduardo will create the PR from the pushed branch. |

## Completed scope

The user authorised D01a. [Seed](SEED.md), [content and design](CONTENT-AND-DESIGN.md) and the [first prompt](FIRST-PROMPT.md) define the delivery. The composition preview was opened in desktop light and mobile dark. Blog archive and article supply the production card, heading, metadata, action and prose roles. Mentoring and Speaking supply section references and protected samples.

The two indexes and eight detail URLs use the approved editorial hierarchy and copy. Each card has one direct action for its entry. Learning summaries are scoped to the archive and standfirst so the Overview retains its text. Related lesson links use existing routes. The original case study covers, article bodies, telemetry callouts and public evidence links remain available. The Blog author action exposes a styling custom property default that D01a overrides to pass dark-theme contrast on its Learning detail routes.

## Validation evidence

- Production-equivalent static export with Node 24.14.0. The complete Factory inventory was 46 HTML routes, including 10 in D01a. The sitemap, robots directives, and all eight Factory public JSON files matched the baseline byte for byte. Scoped metadata, image descriptors, and existing link destinations matched. There were no unresolved internal routes or fragments in D01a.
- Chromium @ 375, 768 and 1440 CSS px in both themes. All 60 scoped render checks passed. The 20 scoped axe scans found no violations. Across 102 protected checks, all five Blog, Mentoring and Speaking reference routes matched their six viewport/theme screenshots, and all 36 other Factory routes matched their baseline rendered content, links and head signals at mobile widths. The Blog reference hero was decoded before comparison.
- The Improvements link went from 24 px / 32 px to the exact paragraph sizes, 16 px / 26.88 px at 375 and 768, and 18 px / 30.96 px at 1440. The keyboard regression checks focus and Enter navigation. The Learning and Improvements card surfaces, title, summaries and action typography match the equivalent Blog role in each viewport/theme.
- `npm run build`, lint, type checks, the three Factory editorial browser tests, five SEO tests, native SEO export verification, and five service-worker tests passed. Speaking reported 111 passes, and the comparison-ref test passed separately against the frozen baseline. Mentoring recorded two passes and two skips requiring a local Pages server.
- `npm run test:factory` reported 41/42 passed on base and candidate. The canonical dashboard test already throws when reading `canonicalBreakdown` in the test VM. The existing test fixture returns the stream stub for the breakdown selector and that stub lacks a dataset. This is outside D01a and remains a release blocker under the seed's existing-check requirement.

## Independent acceptance and usage

Independent scoped assessment **100/100**. Editorial 25/25, design 30/30, usability 15/15, accessibility and responsiveness 10/10, technical and regression safety 10/10, local SEO and discovery 10/10. Engineering marked the separate existing-checks hard gate **FAIL** on the baseline test fixture. Local SEO verified all ten self-canonicals, unchanged head and structured data, zero new unresolved local destinations, and byte-identical sitemap, robots, redirects and header configuration. Production verification is deferred until publication.

The final production-equivalent export was independently bound to digest `75318d23c5997047e3a44b74dcecc13578c82f24a6fba59bdf702367b89826a7` (sorted relative paths and per-file digests).

The native collector automatically persisted an open prompt snapshot in the submitting checkout. The worktree was used for Git and review and had no separately verified hook session. Native counters reconciled through an observed cutoff before final response. Review windows are retained separately because overlap with root usage is unverified. Retain private manifests, screenshots and analysis outside Git. Subscription allowance and post-response tail are unavailable.

## Reusable verification

The tracked Factory browser harness discovers all exported lessons and exercises the equivalent Blog card roles, a single accessible entry action, inline link inheritance, focus and activation, and author CTA contrast. The new card assertion failed against the original export. Existing visual regression guidance already calls for waiting for protected images to decode, so the capture mismatch did not warrant a separate skill change.

## Next bounded action

Eduardo opens the PR from this branch as draft. A full release verdict requires resolving the existing dashboard test and normal GitHub CI. D01b awaits a merged D01a PR and explicit authorisation.
