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

## Audit and completion with Claude Code

This iteration continues `feature/factory-continuous-evolution` from `e2e0a20`. It audits the earlier claims,
closes the open capture gates, adds Claude Code as a second provider and repeats the matched benchmarks.
Private evidence stays in the owner-only `claude-audit-2026-12-19` report directory.

### Matched benchmark repeats (target n=3)

The three approved cases were repeated with the original harness, `gpt-6-luna` at medium effort, the same
inputs and the same blind quality review. The provider changed the model's base instructions between the
original runs and the repeats. The repeats pin the original text, which restores a byte-identical starting
input. A run counts only when its cached input equals the original arm's: 0 for the pilot and accounting
review, 13,440 for the duplicate-receipt case. At most six replacement runs were allowed. Served model
identity remains unavailable.

| Case | Baseline n, median (range) | Combined n, median (range) | Change in median |
| --- | --- | --- | ---: |
| Documentation pilot | 2, 16,947.5 (16,911–16,984) | 3, 16,179 (16,154–16,191) | −4.53% |
| Duplicate-receipt regression | 1, 16,363 | 1, 15,585 | −4.75% |
| Accounting review | 2, 16,348 (16,308–16,388) | 2, 15,511.5 (15,457–15,566) | −5.12% |

Only the combined pilot arm reached three eligible runs. The provider served either 0 or 13,312 cached
tokens, never 13,440, so the duplicate-receipt condition could not be reproduced. Thirteen of the eighteen
new runs were excluded and recorded with their reasons. Input tokens were identical within every arm, and
the combined arm read 776 fewer input tokens in all three cases. The remaining differences come from output
length, which varied from run to run. The repeats therefore confirm a fixed input reduction. They do not
establish a saving across real engineering work.

The blind review covered the five new eligible outputs. The third combined pilot scored 4/4. The second
pilot outputs scored 3/4 in both arms, each missing a supported failure boundary. The combined accounting
review passed, and the baseline accounting review failed because it omitted the exclusive totals.

A separate replication on `claude-sonnet-5-5` reached three runs in every arm. It cannot be pooled with the
`gpt-6-luna` runs, because the model and token accounting differ. Each figure counts the tokens of the run's first model request only.

| Case | Baseline median | Combined median | Change in median | Uncached input change |
| --- | ---: | ---: | ---: | ---: |
| Documentation pilot | 48,242 | 47,048 | −2.48% | −1,284 |
| Duplicate-receipt regression | 47,085 | 46,065 | −2.17% | −1,292 |
| Accounting review | 47,288 | 45,852 | −3.04% | −1,288 |

All six pilot outputs scored 4/4. One duplicate-receipt baseline failed blind review because it accepted
invalid token values. The executed check had no invalid-value case and missed it. One accounting-review
baseline omitted the inclusive split. No result supports a significance claim, recurring savings or payback.
Across all requests of each run, retries and delivery turns change the duplicate-receipt and accounting
totals in opposite directions, while the pilot totals match its first requests. The all-request totals are 48,242 against 47,048 for the pilot, 47,085 against 92,991 for the
duplicate-receipt case and 95,454 against 46,056 for the accounting review (baseline against combined). The
all-request totals therefore show no consistent difference between the arms.

The benchmark runs are delivery work: 287,931 tokens for the eighteen `gpt-6-luna` runs and 1,129,990 for the
nineteen Claude replication runs, of which the eighteen eligible runs account for 1,084,197. The blind reviewers'
usage was not recorded.

### Capture gates

The genuine feature-worktree prompt from 19 December 2026 is recorded as completed, with two native requests,
36,941 tokens and a manifest, so O01 passes for that prompt. A second live row from another workflow stayed at
`stop_observed`. A general claim that late usage always reconciles therefore remains unproven until a new live
session closes through the health check.

Both providers now start telemetry through `scripts/factory/run-node.sh`. The launcher resolves Node from
`FACTORY_NODE`, the `.nvmrc` version under `~/.nvm` and then `PATH`. It accepts only Node 24 or later with
`node:sqlite`. With no suitable runtime it counts the failure privately and exits 0. It trusts its cached
resolution only inside a private state folder owned by the current user. Measured on synthetic payloads over
20 runs each, a cache hit takes a median of 39.4 ms compared with 33.4 ms for direct Node, and a full
UserPromptSubmit capture takes 79.4 ms. The Codex hooks register only UserPromptSubmit, Stop, Interrupt and
SubagentStop, because tool, agent and request attribution comes from the native session archive at Stop.
`npm run factory:capture:health` fails when the private error counter rises or when a native turn has no
ledger capture. O18 still needs a live re-measurement after the owner trusts the changed hook definitions.

O16 is met at configuration and local level. The static Pages export has no `_routes.json`, `functions/`
or `_worker.js`, and the local Wrangler preview returned 200, 404 and 405 as expected. Production routing
is verified only after the owner deploys.

### Claude Code as a second provider

Claude Code sessions are captured through asynchronous project hooks in `.claude/settings.json`. The hooks
discard all output, so they neither block a prompt nor add text to the conversation. On a closing event,
`scripts/factory/capture-claude.mjs` indexes the session transcript into the same private ledger. Requests
are deduplicated by message ID. Total input is uncached input plus cache reads plus cache writes, and cache
writes are kept as a separate dimension. Reasoning comes from the reported thinking tokens when they are
present and otherwise stays unknown. Subagent transcripts become agent invocations under the prompt whose
tool call started them, and client-generated error messages are not counted as requests. A prompt keeps the
provenance of its first capture: automatic, reconciled or backfill. A checkout manifest attaches only to the
prompt whose submit recorded it.

The analytics treat the provider as a dimension. Model filters name the provider, and comparisons across
providers are labelled observational. This session was backfilled from its transcript and is reported
separately from the Codex history. The live Claude hook checks remain with the owner.

### Classification and publication

A versioned rule table classifies the 584 historical prompts from recorded metadata only. It never reads
prompt text and makes no model calls. A prompt that matches no rule, or matches conflicting rules, stays
unknown. Domain coverage rose to 25.5% and complexity to 9.9%. Intent and content type stay unknown because
no source metadata records them. The results sit in a private table outside the ledger migrations, and the
published views do not read them yet.

The owner approved publishing the historical snapshot through the 19 December 2026 cutoff. It covers
593 tracked prompts, 67 of them with measured tokens, and 92 workflows. Only the five approved prompts have
detail pages, and their original prompt text is withheld. Agent, skill and tool cost remains unavailable
because no approved rate evidence exists. The privacy scanner reads the export folder from `next.config`,
fails closed on a missing or empty folder and checks every private identifier in the ledger and the native
session archives, including shortened, case-changed and encoded forms. It found no private values in the
snapshot or the export.

### Independent review and score

Four reviewers with fresh context examined engineering and telemetry, design and accessibility, editorial
quality, and privacy and security, each with at most two review and correction cycles. Engineering, editorial
and privacy accepted after the second cycle. Design rejected narrowly after the second cycle over
three remaining details: unlabelled unavailable costs, abbreviated unit names and the size of some dataset text.
These were corrected and checked by the browser suite and a rendered-text probe, but no reviewer has
re-examined them.

The final checks passed: lint, type checking, Worker type checking, the production export, 144 Factory checks,
18 browser checks, the static release check of 125 datasets, the privacy scan with no findings and the parity check of
598 prompts across the ledger, API and export. The real snapshot shows no accessibility violations at any
impact level on nine routes at three widths in both themes.

| Area | Score | Limiting evidence |
| --- | ---: | --- |
| Persistence and migration | 12/15 | The classification table sits outside the migration path |
| Traceability | 13/15 | A session replay labels a prompt whose own hook failed as automatic |
| Attribution and token accuracy | 14/15 | Two Codex usage calculations remain |
| API | 10/10 | |
| Classification | 6/10 | No source metadata records intent or content type |
| Evolution and efficiency evidence | 8/10 | The cached-input condition was not reproducible and most arms have fewer than three runs |
| Website design and accessibility | 7/10 | Last independent score, before the final corrections |
| Privacy and security | 9/10 | Low residual gaps in the scanner's identifier coverage |
| Operational efficiency | 3/5 | Routine capture overhead is small, but delivery used tens of millions of tokens |
| **Total** | **82/100** | |

The score does not override the open mandatory gates. Live capture and late reconciliation need a new
Codex and Claude Code session after the owner trusts the changed hooks. The design corrections need
independent acceptance, and production routing needs the owner's deployment.

### Final audit and visual corrections

A final read-only audit with an independent visual reviewer scored the visual quality 76/100 and returned
changes required. Three bounded correction rounds followed, the third approved by the owner beyond the
two-cycle limit. The reviewer scored the second round 83/100 and the third 91/100, with "Website design and
accessibility" at 9/10, and confirmed the fixes for empty charts, card and section tokens, the execution
hierarchy, field styles, durations, comparison tables and stable chart heights. The four findings from the third
review were corrected and measured locally without another independent review.

The owner then set two layout rules that take precedence over the reviewer's reading-measure finding. Summary
cards and evidence lists show the name and key measured figures, leaving versions, coverage, costs, caveats and
unknown values to detail pages. Sections without images use the full content width. The Original Evolution
pie chart, dominated by one slice, became a plain list. These changes were not independently re-reviewed.

The checks after these corrections passed: lint, type checking, the production export, 149 Factory checks,
21 browser checks with no accessibility violations on the real snapshot, the SEO, service worker and speaker
suites, the static release check of 125 datasets and the privacy scan with no findings.

| Area | Score | Limiting evidence |
| --- | ---: | --- |
| Persistence and migration | 12/15 | The classification table sits outside the migration path |
| Traceability | 13/15 | A session replay labels a prompt whose own hook failed as automatic |
| Attribution and token accuracy | 14/15 | Two Codex usage calculations remain |
| API | 10/10 | |
| Classification | 6/10 | No source metadata records intent or content type |
| Evolution and efficiency evidence | 8/10 | The cached-input condition was not reproducible and most arms have fewer than three runs |
| Website design and accessibility | 9/10 | Third independent review; later owner-directed layout changes not re-reviewed |
| Privacy and security | 9/10 | Low residual gaps in the scanner's identifier coverage |
| Operational efficiency | 3/5 | Routine capture overhead is small, but delivery used tens of millions of tokens |
| **Total** | **84/100** | |

The audit verdict remains changes required until live capture is verified. Hooks changed on 19 December
have not run since: no Codex or Claude Code capture has been recorded with them, and no capture failure has
been counted. The owner needs to trust the changed hooks and run one session in each provider.

### Audit pull request draft

**Title**

Add Claude Code capture and publish the reviewed analytics snapshot

### Changelog

- Capture Claude Code sessions in the private ledger with canonical Anthropic token accounting, subagent
  attribution and first-capture provenance.
- Start Codex and Claude Code telemetry through a portable launcher that never blocks the agent and counts
  failures privately, with a health check that fails on lost captures.
- Publish the owner-approved historical snapshot and label unknown values, token measures and savings evidence
  consistently.
- Classify historical prompts from recorded metadata and repeat the matched benchmarks.
- Add a fail-closed privacy scan and a ledger, API and export parity check.
- Align Factory pages with the site design: card and section tokens, field styles, readable durations,
  comparison tables, stable chart heights and empty states, lean summary cards and full-width prose.
- Verified with 149 Factory checks, 21 browser checks, the SEO, service worker and speaker suites, the production
  export, the release and privacy scans, four independent reviews and three visual review rounds.

### Why (Rationale)

The Factory recorded Codex prompts only, with hooks that depended on one machine's Node path, and the
analytics pages had not been accepted with real data. This change makes capture portable and provider
neutral, keeps private evidence outside Git and the static build, and publishes only approved aggregates.
Live capture still needs the owner's sessions, the owner-directed layout changes have not been independently
re-reviewed, and the benchmark repeats do not establish savings.
