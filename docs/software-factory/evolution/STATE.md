# Software Factory evolution delivery state

| Field | Current record |
| --- | --- |
| Seed | 2.0 |
| Slice | D01b |
| Status | Local assessment complete. Publication awaiting GitHub sign-in. |
| Base | `37f707cd6433d6e202607c56e89345f64db62032` from fetched `origin/main` |
| Latest target incorporated | `8bab5f5`, PR #181, contains the identical fixture correction |
| Branch | `feature/factory-evolution-d01b` |
| Latest product | `dced7dbfee684ef6eb17fef8424d7f67b9147a8e` |
| Last pushed product entering closeout | `dced7db` |
| Pull request | No PR URL issued. [Open the PR form](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/new/feature/factory-evolution-d01b). The API returned HTTP 401 and the browser requested sign-in. |

## D01a handoff

D01a merged in [PR #180](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/180). The D01a version of this file remains in the merged baseline. Its independent product assessment was 100/100 and its existing-checks gate failed on the canonical dashboard fixture.

D01a is a provisional accounting reference. Observed root tokens were 20,899,886, including 20,854,479 input (20,634,880 cached and 219,599 uncached) and 45,407 output (9,267 reasoning). Reviewer overlap and trailing usage were unverified. The scopes differ, so these figures establish no efficiency savings.

## Increment checkpoints

- **D01b.1 complete.** Main reproduced 41/42 Factory tests with the canonicalBreakdown TypeError. The fixture now supplies distinct stream and breakdown nodes joined by their stream key, rejects unexpected selectors, and checks both filtered rows and details. The original assertions and production script were preserved. Both implementer and independent engineering review verified 42/42 and zero skips. Pushed as `9f7167c`. Main later merged the identical correction in [PR #181](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/181). Merging updated main into D01b preserved the reviewed product tree.
- **D01b.2 complete.** The overview uses the approved experiment lead and four-step narrative, with shared Factory navigation, the four source-derived headline metrics and existing evidence. The static build and three existing Factory editorial browser tests passed.
- **D01b.3 complete.** Overview uses the Blog archive and article typography, Mentoring metric hierarchy and Speaking featured evidence treatment. All six viewport and theme renders passed reflow and asset checks. The Node ICU build emitted lowercase compact token labels while Chromium emitted uppercase. Display casing is now explicit. The chart hydrates without errors and retains its exact values and period controls.
- **D01b.4 complete.** Analytics uses the shared editorial header, prose and navigation. It retains the execution filters, chart and grouped results, prompt JSON and historical tables. Original Evolution root counters and reviewer windows are explicitly separate. Reasoning is shown as part of output. The production export and four Factory editorial browser tests passed.
- **D01b.5 validation recorded.** Editorial review found the original hero anchor had been replaced. The corrected action keeps the approved label and restores `#cost`. The separate Analytics action still opens the Analytics page. Both journeys pass by keyboard. Design re-review verified the corrected Overview title and lead match the Blog index at every sampled width and in both themes.

## Acceptance

- Independent score and gate verdict. **100/100** for assessed scope. Editorial 25/25, design 30/30, usability 15/15, accessibility and responsiveness 10/10, technical and regression safety 10/10, local SEO and discovery 10/10. **All applicable local hard gates passed.** GitHub PR creation and production checks remain outside the local verdict.
- Node 24.14.0 production export, type checking and full lint passed. Factory 42/42, Factory editorial browser 4/4, local SEO tests 5/5, Speaking 112/112 and service worker 5/5. The SEO graph verified 148 HTML files and 9,957 anchors with zero findings. Mentoring static and negative-control checks passed. Its two optional Pages server checks require that local server and were not part of the changed pages' release gates.
- Overview and Analytics passed at 375, 768 and 1440 px in both themes. All 12 automated accessibility scans were clean. Their navigation has the same role dimensions and active-state model as Learning. Browser checks covered chart periods, the retained anchor and Analytics route, local focus, filters, unavailable estimates, an empty date range and media.
- The 294 protected route conditions matched baseline rendered content, destinations, metadata and Factory navigation. All 48 reference screenshots matched. The desktop Learning snapshots were repeated baseline, candidate, candidate, baseline with decoded covers and were pixel identical in both themes. The eight published JSON files and sitemap, robots, response-header and redirect outputs matched byte for byte. Analytics retained the existing table cells and exact historical values.
- Frozen source manifest SHA-256 `120992b6853866dd00db1020c76c8f531f6a9a7764f562f97b8e6bb24c0f6cfa`. Export SHA-256 `39b24d2c7d09e3310778f9aec3da51a378bd090ff8fc79eb974f41836d41292a` over sorted relative paths and per-file digests. The existing counters in the two affected routes were independently checked.

## Telemetry and reusable learning

The native collector recorded the submitting checkout. It automatically persisted the first prompt through its terminal cutoff. The continuation was verified in progress and its pre-final cutoff captured. The linked worktree had no separately verified trusted hook session. Independent windows include the first editorial attempt interrupted by the provider limit and its completed retry. Review windows are retained separately from root usage since overlap is unverified. Tool and skill attribution relies on native evidence available to the collector. Exclusive activity consumption, final response tail, billing and remaining subscription allowance are unavailable.

D01a reduced repeated discovery by supplying role selectors, reference measurements, archive components and a browser harness that could be reapplied. The differing scopes and interruption prevent a quality-equivalent efficiency comparison. The shared navigation and editorial wrappers can be reused for D01c. The existing browser harness now checks chart hydration, both overview actions, filter states, and non-additive measurement labels. The dashboard fixture models selector-specific nodes and verifies that their visibility moves together.

## Next bounded action

Open the D01b PR from the pushed branch, run GitHub CI and publish only after owner review. Production response, cache and indexing checks are deferred until publication. D01c awaits a merged D01b PR and explicit owner authorisation.
