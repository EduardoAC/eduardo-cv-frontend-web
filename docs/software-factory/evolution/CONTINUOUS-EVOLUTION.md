# Continuous evolution delivery

The isolated feature branch starts at merged main `f51fc9cdea27f7a95efad80cab8d0f847546883a`.
The tested implementation checkpoint is `85606a1d5aaed51cd7f88ae81e550099310196d3`.
The published analytics archive remains unchanged. Overall acceptance is **changes required**.

## Architecture and historical reconciliation

The private SQLite ledger indexes prompt observations from the existing native archive reconciler and canonical
capture receipts. The same prompt ID can carry both sources, with one observation selected for analytics. The
immutable manifest table records checkout configuration digests. Improvement revisions link to prompt records
without multiplying the underlying usage. The local loopback API serves the owner ledger. The static site
uses an allowlisted aggregate snapshot and retains the existing separately approved prompt disclosures.

The baseline passed 84 Factory tests. Replaying the historical window at the archived cutoff reproduced the
published counts and usage series. The capability activity section differed, so exact historical reproduction
is unavailable for that section. The original archive and capture store are preserved.

| Reconciliation through 15 December 2026, 20:44:39 UTC | Observed |
| --- | ---: |
| Published terminal prompts | 584 |
| Imported terminal prompt records | 584 |
| Workflows with terminal prompts | 89 |
| Prompt records with reconciled usage totals | 58 |
| Prior open capture receipts with no archive match | 9 |
| Prompt JSON files and a separate export manifest | 584 |

The nine open receipts remain individually accounted for in the private reconciliation with their source records
preserved. They have no terminal evidence. Historical thread-level Git references are available.
Historical prompts lack trustworthy execution-time manifests. The baseline and candidate version checkpoints
are separately recorded in the registry and do not retroactively fill that gap.

All 584 imported records were retrieved through the paginated authenticated API. The owner-only database,
prompt export, migrations, registry and responsive evidence are under the existing private Software Factory
telemetry and reports directories. Per-prompt IDs and private usage data stay out of the repository and site.

## Individual and combined benchmarks

The [catalogue](../benchmarks/evolution-catalogue.json) defines 12 engineering cases. This delivery measured the
planning inputs for each case. The frozen baseline and the candidate each ran once per case. The harness
checked every review-plan field and specific routed learning requirements.

| Improvement | Median bytes removed | Range across cases |
| --- | ---: | ---: |
| Select relevant project learning | 2,691 | 1,112–3,275 |
| Compact the review plan | 355 | 198–579 |
| Combined packet | 3,046.5 | 1,691–3,608 |

The baseline packages the prior planner output and complete learning text in formatted JSON.
The candidate exercises the planner's selective and compact CLI flags. The ranges describe differences across
cases. The sample supports direct payload comparisons only. The engineering task implementations, model
token use, delivery quality and failure/retry rates still need matched evaluations.

The registry records two improvements under the context optimisation experiment, with separate baseline,
candidate and rollback references and a combined benchmark artefact. The completed deterministic results
have no provider prompt execution IDs. Prompt links are reserved for actual execution evidence.

## Costs and acceptance

Native delivery windows record observed token consumption privately. Planning, implementation, verification,
rework and documentation overlap in the primary stream. The individual agents' review windows are separate
observations with unverified inclusion in the parent. A full phase cost breakdown, actual expenditure,
API-equivalent cost, recurring provider savings, net savings and break-even are unavailable. Future savings
analysis needs independent acceptance receipts, matched cache/model/effort and complete accounting boundaries.

The work reused the Codex native index, canonical hooks, archive reconciliation, trace evidence, established
Factory planner and tracked learning, Node SQLite, Chromium/Playwright, axe and the existing Factory editorial
and table components. The installed named technical, visual and editorial reviewer roles provide scoped
independent checks. Global specialist discovery found the existing feature explorer and reviewer. No installed
Anthropic reviewer or skill was needed for the implemented scope.

- Factory regression suite, production export, lint, worker type checking, SEO and service-worker tests passed.
- The 13 existing Factory browser scenarios passed. The changed Analytics route was checked at 375, 768 and
  1440 pixels in both themes, with six clean axe scans and 24 protected route comparisons.
- Independent engineering re-review confirmed the serialized benchmark and reported-model correction.
  It withheld overall approval because complete execution accounting and independent acceptance evidence
  remain unavailable for the economics.
- Independent design and editorial reviewers approved the rendered section within its scoped acceptance.
- The updated Analytics section connects the measured change to existing prompt, improvement and learning
  experiences. The broader public catalogue filters, versions across capability pages, automated incremental
  publication and complete risk-based experiment lifecycle remain open.
- The hook handler is covered by regression tests. A new ordinary prompt on a trusted feature checkout is
  still required to verify live persistence. The owner turn remains provisional through its last observed
  native counter boundary.

## Pull request draft

**Title**

Add a private prompt ledger and measured Factory evolution benchmarks

### Changelog

- Add the owner-only SQLite ledger, version and improvement records, prompt JSON exports and loopback API.
- Migrate and reconcile the 584 terminal historical prompts and preserve the existing archive.
- Add selective learning and compact review handoffs, with deterministic individual and combined measurements.
- Publish the bounded benchmark evidence in the existing Analytics section.
- Verify native regressions, production export, responsive rendering, accessibility and scoped independent review.

### Why (Rationale)

Factory decisions need source-bound comparisons across versions and a clear distinction between observed
payload reductions and independently verified engineering or cost outcomes. This change establishes the
private evidence foundation and measures the two planning changes. Matched engineering executions, live
hook verification on the feature checkout and the broader public and lifecycle acceptance work remain open.
