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

## Analytics implementation follow-up

The follow-up starts from the verified rebased successor `563b4fb`, whose tracked tree matches merged
PR #200. The checked-out branch is `feature/factory-continuous-evolution`. This iteration is separate from the
earlier delivery above. Its release gate remains open. The complete P00–P13, O01–O20 and 31-definition
evidence register is retained in the owner-only follow-up report directory.

| Phase | Independent decision and evidence boundary |
| --- | --- |
| P0 delta assessment | Approved. All seven contract files and 125 applicable logical dataset instances were mapped, with the exact approved telemetry and first-run disclosure boundaries. |
| P1 outside-in tests | Approved for test design. Confirmed baseline failures and preserved existing positive coverage. |
| P2 public page presentation | Approved for fixtures. Six viewport/theme combinations on nine archetypes, a narrow keyboard-scroll and readable-date check, and 18 matching protected-route viewport images. |
| P3 local execution | Local ledger, API and portability approved on isolated evidence. Native capture and routine overhead are still blocked. Three benchmark cases passed independent quality review in both arms. They remain bounded observations with unverified served identity. |
| P4 public static data | Historical staging and local Pages preview approved. The working website release uses its reference archive until integrated acceptance. |
| P5 final acceptance | Open. The final 95/100 gate and production behaviour remain unverified. Release actions require authorisation. |

### Requirements and acceptance progress

| Requirements | Status for this follow-up |
| --- | --- |
| P00 and P08 | Native boundaries, succession, evidence reuse and scoped reviewer capability verified. |
| P01–P03 | Existing registry and version manifests preserved. Isolated v2 review verified indexed observation enrichment. Historic configuration gaps remain explicit. |
| P04–P06 | Prior 12-case byte benchmark reused. Three new genuine provider comparisons with blinded independent quality review. No recurring savings, spending or payback claims. |
| P07 | Existing hooks and registry preserved. Staging uses the SQLite change watermark. Genuine routine capture and operational overhead remain open. |
| P09–P10 | Dataset-ready existing routes, six-variant fixture approval and actual historical preview verification. Public release binding remains gated. |
| P11–P13 | Scoped review and this report are available. Final integrated verdict and publication remain open. |

| Outcome IDs | Evidence and remaining boundary |
| --- | --- |
| O01 and O18 | Native feature-checkout automatic capture remains unverified. The supplied current thread records main as its native checkout. The checkout-bound verifier rejected it before reconciliation. The nearby completed detached feature turn had no matching automatically persisted receipt. Hooks were not replayed. |
| O02 and O13 | Approved. API query stability, selected observation parity, invocation version enrichment, private authenticated access, checksummed atomic backup, rejected migration rollback and repeat-safe restore. An independently checked v1 package and fresh v2 copy have byte-equivalent prompt rows for all 584 records, with 58 measured and two import records. |
| O03–O12 | Fixture journeys passed for Overview, archive, historical trend, prompt detail, attribution, capability activity and comparison limits. Actual historical projection loaded through the static preview. Exact first-run text is withheld in all five historical detail records. |
| O14–O15 and O20 | Staging checks cover contract validation, immutable asset reuse, last-valid recovery, unsupported monetary values, absent required root evidence, exact native disclosure approval and the public export privacy scan. |
| O16 and O17 | The historical preview passed 54 page, width and theme checks. Local Wrangler served valid assets with 200, missing or malformed asset paths with 404, and POST with 405. That preview does not establish production routing or billing. |
| O19 | Three bounded matched cases, including two synthetic follow-ups, passed blind quality review. Comparisons use equal observed cache conditions within each pair. Served model identity, production representativeness, recurring savings and billing remain unavailable. |

### Benchmarks and accounting

The installed Codex model was configured as `gpt-6-luna` at medium effort. The native request record reported
the same model label for all arms. The observed baseline and combined token totals include input and output.
Reasoning stays within output. Every arm in the accepted comparison completed once. The first pilot attempt
was excluded because the nested shell could not read its fixture. The comparison used matching excerpts from
the approved source in both arms instead.

| Reviewed case | Baseline | Combined | Difference | Cached input in each arm |
| --- | ---: | ---: | ---: | ---: |
| Documentation pilot | 16,984 | 16,191 | −793 | 0 |
| Duplicate-receipt regression | 16,363 | 15,585 | −778 | 13,440 |
| Accounting review | 16,308 | 15,457 | −851 | 0 |

The pilot scored 4/4 for both documents. Each synthetic variant independently met its stated engineering
criteria. Cache coverage differed across cases. The earlier byte benchmark and these token observations
have distinct boundaries. Genuine hook latency, queue lag and routine capture overhead remain unavailable.
Node generation and reconciliation require no model call. Model calls for the authorised benchmark and
independent reviews are delivery work.

### Private storage and public staging

The current owner database remains the source of truth. Its v1 portable package, two isolated migration runs
and the failed-version control were checked without modifying the working ledger. The operations and retention
notes are in the [Factory runbook](../../../content/factory/README.md).

The historical snapshot represents 584 terminal prompts across 89 workflows, 58 reconciled prompts,
469,386,197 observed tokens and nine unmatched open receipts. It has 124 content-addressed assets and one
current manifest covering all 31 dataset definitions. Versioned release references are retained separately.
The preview covers records dated 21 December 2025 to 15 December 2026, with a snapshot cutoff of
19 December 2026 at 10:45 UTC. Five previously approved prompt telemetry detail records are present.
The generator withholds original first-run text for all five. The public preview has an empty matched-comparison
list. The three reviewed pairs are documented in this report. The export privacy scan checked 1,703 files against 673 known private prompt and workflow identities and
found no exposures. Initial Analytics JSON was 14,816 gzip bytes. A single local generation took 0.23 seconds
and the exact replay took 0.11 seconds, including CLI startup.

The static preview used files from a static export built with an absent private storage path.
The Pages preview uses direct static assets and the existing deployment approach. Production routing,
invocation metrics and billing remain unverified. The protected page comparisons and independent design findings apply to the scoped candidates.

### Delivery closeout

The primary usage below comes from the native closeout through 19 December 2026 at 11:05:06 UTC.
It records separate, non-overlapping windows for the original request and subsequent owner messages.
The trailing work, reviewer usage, and inclusion across participant streams are provisional or unavailable.
Reasoning is part of output. Neither billing nor subscription expenditure is attributed to this delivery.

| Owner window | Total tokens | Cached input | Uncached input | Output | Reasoning within output |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initial follow-up | 7,804,623 | 7,604,440 | 160,021 | 40,162 | 6,030 |
| Capture evidence steering | 12,013,124 | 11,917,091 | 59,411 | 36,622 | 11,258 |
| Continuation | 3,129,180 | 2,882,610 | 232,165 | 14,405 | 4,774 |
| Pilot approval and local validation | 10,956,293 | 10,852,470 | 61,565 | 42,258 | 15,062 |
| Additional pairs and historical acceptance | 13,300,074 | 13,206,080 | 55,480 | 38,514 | 17,309 |

The coordinator exceeded the cross-cutting advisory context threshold. Subsequent handoffs used scoped
requirements, candidate hashes and evidence paths. Native SQL, generator and regression checks used
bounded outputs. The owner-only closeout records per-window context sizes and known accounting gaps.

The new API tests capture two reusable safeguards. List and detail queries must agree on the selected
observation when terminal history coexists with provisional live evidence. Invocation enrichment must
retain previously verified identity and version information when a weaker replay arrives. The publication
tests protect exact as-of cutoffs, separate approved historical scopes, logical dataset identity and
last-valid release recovery.

The final local production export, 101 Factory checks, 17 browser checks, lint, Worker type checking,
service-worker tests and SEO verification passed. The SEO verifier checked 148 pages and reported zero findings.
The independent final numeric assessment remains open because the native receipt and routine overhead gates
are mandatory. The existing website continues to use the reference archive until integrated acceptance.
No final score is assigned.

### Follow-up pull request draft

**Title**

Complete the Software Factory analytics views and portable ledger

### Changelog

- Render versioned analytics data through the existing Factory routes and preserve the reference archive.
- Index selected prompt and invocation evidence in SQLite and add authenticated filters, private backups and restore.
- Generate independently validated static data and exercise the historical snapshot in the local Pages preview.
- Verify three matched cases with blind quality review, plus native, accessibility and privacy checks.

### Why (Rationale)

The Factory already preserved historical prompt measurements and planning-byte comparisons. This follow-up
makes the data easier to inspect, compare and restore while keeping the source ledger private.
Trusted native capture, routine telemetry overhead and integrated production acceptance remain open.
