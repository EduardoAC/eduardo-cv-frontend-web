# Software Factory telemetry · v1.0.0

`content/factory/telemetry-v1.0.0.json` is the reviewed public snapshot. The build validates it against the allowlist in `schemas/factory-telemetry-public-v1.0.0.schema.json`. The current snapshot publishes selected verified historical windows. An empty snapshot remains supported. Private reports and import envelopes stay outside the repository and the static export.

With the repository's Node 24 runtime, run `npm run factory:report` and open `generated/factory-telemetry/dashboard.html` directly. The generated HTML and JSON are deterministic for a given snapshot. The snapshot timestamp is shown when the source establishes it.

## Import a completed export

Use a user-approved exchange directory outside both worktrees. Use immutable, uniquely named exports. The local v1.1.0 adapter wraps the unchanged upstream per-run schema. Its JSON envelope has `schema_version`, optional `generated_at`, `registered_agents`, `runs` and `outcomes`. The registry identifies each agent by `agent_id`, with role, model and nullable reasoning effort. The executable adapter and test fixtures specify the required task fields. The factory closeout command creates this format from supported native records.

```sh
npm run factory:report -- --input /path/to/completed-export.json \
  --out-public /path/to/review/projection.json \
  --out-dashboard /path/to/review/dashboard.html
```

Run the import against a completed sanitised export. Review provenance and disclosure before copying a snapshot to the public source. Retain sanitised snapshots in Git. Technical measures, API-equivalent costs and verified equivalent credits are eligible under the [public engineering evidence rules](../../.agents/skills/software-factory/references/delivery.md#public-engineering-evidence). Personal expenditure requires separate approval. Schema validation checks shape and accounting consistency. Release review checks the values and publication scope.

## Refresh the public execution archive

The site renders `archive-v1.json` from a separate, reconciled historical view. The existing reviewed receipts, featured cohorts and comparison windows retain their own scope. Never add their observations to the archive series.

Run from a linked project checkout under Node 24. Use a private, owner-only folder outside all worktrees. Fix the UTC cutoff and retain the private evidence for review.

```sh
umask 077
node scripts/factory/archive-projection.mjs --project YYYY-MM-DDTHH:MM:SS.000Z /absolute/private/archive.json
node scripts/factory/archive-projection.mjs --project YYYY-MM-DDTHH:MM:SS.000Z /absolute/private/archive-replay.json
cmp /absolute/private/archive.json /absolute/private/archive-replay.json
```

The projector reads the local Codex repository and turn indexes, matching native rollouts, and owner-only canonical captures. It processes the full available date range before the exact UTC cutoff. Use whole seconds because the native turn index rounds to second precision. A date by itself includes that entire UTC day. The database and rollout files can change during an active turn. Repeat after all included turns have reached a terminal state. A terminal, independently reconciled canonical root can stand in for a missing rollout when its identity and finish match the native turn index. Stop-only snapshots lack that boundary and cannot fill a missing request total. Missing response counters do not remove an observed terminal execution. Older indexed terminal turns use an available final or first user message date when the exact terminal timestamp is missing. Their token usage remains unavailable without a proven request boundary. Duplicate or conflicting provider response identities are checked across the archive. Primary and delegate consumption remain separate while native inclusion is unverified. The archive snapshot has no session or request identifiers, prompt text, paths, execution arguments, tool output, timestamps below daily granularity, or rates.

A workflow is one indexed primary thread with an observed owner message in a terminal execution. Its anonymised row contains primary aggregates and the first evidenced date. Direct collector, verifier and report observations also belong to the shell category and are never added to the overall tool item count. Count an execution once per native thread and turn. Count a skill only when the verified loader emitted an attributable invocation. Software Factory phase groups use named agent roles or scoped Factory branches where available. Dedicated Evolution closeout windows can refine attribution when each reconciled native request matches a hash from one identified phase. Closeout window totals remain separate. Mixed turns stay unattributed. Recorded elapsed time can overlap across executions and tools. Public token totals are reconcilable by day and observed model. Configured model, subscription estimates and request models without verified pricing do not establish an API-equivalent price.

Review the sanitised projection against the previous snapshot and source coverage, then copy it to `content/factory/archive-v1.json`, run `node scripts/factory/archive-projection.mjs --check`, `npm run test:factory` and regenerate the export. To include a delivery’s final execution, rerun these commands after the native terminal event is available using a cutoff on or after its UTC date. A later refresh uses the same boundaries and replaces the projection in full.

## Compare configurations

Before collecting observations, freeze the task class, matched case IDs, input or complexity match, rubric and gates, model version and effort, reviewer roles, topology, skill versions and loading strategy, harness revision, and tool/cache state. Record every attempt, including review, retries and learning work. Compare only accepted outcomes against the same cases and gates. The initial comparator requires scores of at least 95, full quality coverage, no loss of recall, and no increase in high-priority false positives or reduction in quality score. Use two or more matched cases to mark a candidate eligible for further evaluation. Set one explicit reference configuration for each cohort. Record the approved provider, runtime and gate contract labels under `configuration.provider`, `configuration.runtime` and `configuration.acceptance_contract`. Set `attempt_coverage: "complete"` on a task only after reconciling all known attempts and reviewers with the accounting boundary. Earlier records remain readable. Missing declarations, unmatched environments or a linked attempt excluded from the accounting evidence make the cohort ineligible. A verified end-to-end rollup is used as the sole linked usage record for that outcome. The current rollup contract cannot prove retry coverage. Leaf comparisons reconcile consecutive attempt ordinals within the same run, experiment, agent and phase against the declared retry count. An ambiguous or missing attempt leaves the cohort ineligible.

Public monetary figures also require independent release approval. Record an approved SHA-256 digest in `telemetry-money-approvals.json` after verifying the linked billing or rate evidence. Hash the UTF-8 JSON serialization of `["measurement", measurement]` or `["comparison", row]` exactly as published. Keep private evidence in the review record. The prebuild verifies the separate approval and rejects monetary rows without it. Keep the authorised configuration as provisional until repeated evidence supports a task-specific change.

Rank eligible configurations on attributable billed cost with a common basis and currency. For a comparison, task cost must reconcile to the linked records. Use `provider_reported_bill` for billed cost or `api_equivalent_rate` with an identified `rates_source` and an effective date at or before the run start for estimates. A record with a higher attempt ordinal than the declared retry count permits leaves the comparison ineligible. If bills are unavailable, compare observed end-to-end tokens and leave cost unknown. Consider elapsed time and rework as tie breakers. Preserve distinct trade-offs where no option dominates. Keep learning investment and steady-state use separate and withhold savings and break-even until a matched positive saving is measured. Never add skill associations or inclusive rollups to leaf usage.

Run `npm run test:factory` to exercise the import and projection with synthetic records that stay out of runtime data.

## Runtime capture and acceptance

For a read-only native counter receipt, run `npm run factory:usage -- <after-UTC> [through-UTC]`. It reads only the active chat and reconciles deduplicated response usage against native turn counters. To attach a receipt to the offline report, keep the receipt and both explicit report output paths outside all repository worktrees. Never pass a private receipt through the site build.

### Close a task

Keep a private manifest alongside a dedicated exchange directory with mode 0700 outside all repository worktrees. Use Node 24. At task start pin the native boundary. During execution register the primary, delegates and independent reviewers, including participants whose usage is unavailable. Retain phase cutoffs and attempt outcomes as work progresses. Use the same procedure for a read-only audit or a standalone review. A reviewer attached to a parent task returns their windows to the parent for one registration.

```sh
umask 077
mkdir -p "$FACTORY_EXCHANGE"
npm run factory:usage -- "$FACTORY_START"
npm run factory:closeout -- "$FACTORY_EXCHANGE" "$FACTORY_MANIFEST"
```

The manifest is a private JSON object. Replace example values with observed values. The exchange stores only final observation JSON files and the offline `dashboard.html`. Keep manifests and any underlying evidence in a sibling directory.

```json
{
  "task_id": "unique-task-id",
  "label": "Task label",
  "task_class": "Scoped delivery",
  "revision": "candidate Git SHA or frozen dirty candidate identity",
  "quality_evidence": "Observed verdict, gate evidence, and failed/retried tool steps where applicable",
  "accepted": false,
  "investment_type": "steady_state",
  "context_class": "scoped",
  "participants": [
    {
      "id": "primary", "role": "Implementation", "model": "Actual native model", "effort": "medium",
      "parent": null, "rollout": "native rollout UUID or null",
      "segments": [
        { "after": "2026-01-01T00:00:00.000Z", "through": "2026-01-01T00:01:00.000Z",
          "attempt": 1, "status": "completed", "phase": "Implementation" }
      ]
    }
  ]
}
```

Use participant-local IDs and set a delegate’s `parent` to its parent ID. Use `rollout: null` and `effort: null` when unavailable. For a Claude Code participant add `"client": "claude-code"`, set `rollout` to the session ID and, for a subagent, `agent` to its native agent ID. Register every agent a skill starts, such as the helper `code-review` launches. The closeout reads each stream's own requests in its windows from the session transcript, through the capture's parser, and prices each request from the approved rate cards. Those runs count as exclusive segments: the capture gives every request one owning stream, so their windows must cover each stream's first and last request. Their uncached input includes cache writes, which `reported_field_semantics` also states. Include every attempt with `completed`, `failed`, `interrupted` or `unavailable`; use consecutive windows `(after, through]` for phases in the same stream. Use millisecond UTC timestamps. If the phase boundary is unobserved, use one combined window and record embedded work and unavailable attribution in `quality_evidence`. For a separate learning task use `one_time_learning`, or label dedicated windows as Learning inside the parent task. Optionally supply observed `retry_count`, `elapsed_seconds`, `required_gates`, `passed_gates` and per-window `builds`. Advisory context classes are `narrow` (64,000), `scoped` (120,000) and `cross_cutting` (180,000). Add `context_budget_action` if first or peak input exceeds the class threshold.

Use explicit, fixed cutoffs. Exact replay is idempotent. A conflicting task ID, reused response or overlapping window fails before the dashboard changes. Keep one exchange for the comparison population. Use the same exchange per observation to enforce overlap across tasks. The exchange is single-writer. If the process is interrupted while holding the lock, verify no closeout is running before removing its empty `.closeout.lock` or abandoned temporary file, then replay. The installed integration is a manual closeout command. It does not auto-discover delegates, instrument tool failures or run after the final answer. Unobserved response tails and interruptions, inclusion across participant streams, approval usage, attributable costs and credits remain unavailable. The private dashboard shows observed windows against their individual cutoffs and withholds task-wide usage. Do not infer disjoint accounting from separate UUIDs. Existing validated exports with verified accounting continue to support the quality-first comparator.

The older `factory:propose-evidence` command still generates its legacy research summary to an external path. Its rounded context summary uses a different pair of windows from the main website chart. Use the allowlisted historical rows for the website and offline report.

Projection filters apply to observations. Summary values describe the full input. Role, model, attempt, agent and phase slices share outcome memberships, so only task-level slices expose accepted-task denominators. Credit totals require the provider-reported basis. Withhold cumulative costs when the source supplies no cost delta semantics. For reviewed exclusive skill evidence, supply `skill_exclusive_attribution` with a linked `run_id`, skill `label` and `basis: verified_dedicated_run`. A complete dedicated run appears once and is subtracted from the shared remainder. Linked usage remains separately visible. For ROI, designate an explicit `comparison_reference` cohort and link one-time investment via `learning_comparison_group`.

Report implementation readiness, measurement coverage, local publication readiness and longitudinal outcomes separately. A verified fixture or a functioning importer establishes a capability. Real equivalent repeats establish efficiency and learning ROI.

## Historical observations and publication review

The default dashboard reads the tracked, sanitised v1.1.0 ledger transcription at `docs/software-factory/benchmarks/historical-observations-v1.1.0.json`. Its task records link back to headings in `token-usage.md`. This sanitised ledger is repository-visible and excluded from the website build. Its usage windows are excluded from aggregate accounting. Each outcome’s optional `observation` supplies the source heading, recorded boundary, quality evidence and any measured context counters by run. Use the latest supported window per stream. Preserve superseded snapshots in the source ledger. Where the source explicitly reports both a rollup and its components, label them and keep both non-additive. Evidence-only replays and learning reviews appear as dedicated phases where the source identifies them.

Keep future completed exports immutable and run the import command above. Rerun it with `--check` and the same paths to verify the exact artefacts. Keep private projections and the offline dashboard outside deployable assets.

### Publish an experiment window

Use `node scripts/factory/project-experiment.mjs <private-closeout-receipt>` to derive the public experiment windows from an immutable closeout record. Review the projected labels, scope, cutoffs and counters before adding the entry to `experiments` in the existing public snapshot. Add the user-facing result, matched planning turn counts, and pending-tail status from independently reviewed evidence. Retain earlier windows and append only later measured, non-overlapping windows. Keep provider identifiers, account snapshots and billing evidence private.

Experiment windows stay outside the historical comparison series. The dashboard renders each stream independently. The site's existing period filter groups the selected stream by its UTC observation cutoff. Concurrent stream durations and parent and reviewer tokens must not be combined without verified inclusion boundaries. After Stop, use the canonical capture reconciliation workflow for the residual tail and project only additional evidence.

The website snapshot uses `projectHistoricalObservations` in `scripts/factory-telemetry.mjs` to select individual windows and explicit fields. `--validate-public` compares any populated historical window set with the derived rows. With unresolved inclusion, display primary and reviewer rows independently without an aggregate. Publish exact technical counters with their role, revision and evidence boundary. Private provider identifiers, raw sources and identifying paths stay out of Git and site assets.

## Opt-in prompt capture

The Node 24 collector accepts native `UserPromptSubmit`, `Stop`,
`Interrupt` and `SubagentStop` command-hook envelopes. It scopes collection to the checkout
containing the script and the session named by Codex. It makes no network
or model requests. Project hook loading and trust require explicit owner
approval. Use the command-hook definition in the delivery handoff and
review it with `/hooks`. See the
[Codex hook reference](https://learn.chatgpt.com/docs/hooks).

A checkout attached to a chat does not establish the native recording workspace.
Confirm the checkout recorded by the native turn before verifying its receipt.

`node scripts/factory/register-hooks.mjs` rewrites `.codex/hooks.json` with only those four events. Tool, agent and request attribution
comes from the native rollouts at `Stop`, so other lifecycle events add process starts
without evidence. Each hook runs `scripts/factory/run-node.sh`. The launcher selects
`FACTORY_NODE`, then the `.nvmrc` version under `~/.nvm`, then `node` on `PATH`. It accepts
Node 24 or later with `node:sqlite` and caches the choice in the private store, keyed by the
`.nvmrc` version, `FACTORY_NODE` and the binary modification time. Hooks never block the
agent. A missing runtime or a failed capture exits 0 and adds a line to the owner-only
`capture-errors.log`.

Because a hook cannot report failure, run the health check after capture changes and
before accepting telemetry evidence:

```sh
npm run factory:capture:health -- --since "$FACTORY_FROM_UTC"
npm run factory:capture:health -- --reconcile --accept
```

It fails if the failure log grew since the accepted watermark, if a native root turn in
this checkout has no captured prompt, or if a completed turn still awaits late
reconciliation. Codex emits `Stop` before the terminal record. The final turn of a
session therefore stays `stop_observed` until a later submit in that session, or
until `--reconcile` replays `Stop` through the collector. `--accept` records a new
watermark only when the check passes.

### Claude Code capture

Claude Code uses the same ledger, API, exports and projections through a provider adapter.
`.claude/settings.json` runs `scripts/factory/capture-claude.mjs` through the launcher for
`UserPromptSubmit`, `PreCompact`, `Stop`, `SubagentStop` and `SessionEnd`. Every hook is
asynchronous and discards stdout, so capture adds no model call, conversation context or prompt delay.

A submit stores the prompt digest and the checkout manifest, never the prompt text. Stop and
the other closing events read the native session transcript and any `subagents/` transcripts.
They index one ledger prompt per native prompt ID with `provider: "anthropic"`,
`client: "claude-code"` and `capture: "automatic"`. Responses repeat across streamed lines and
are counted once per message ID. Subagent usage is recorded on the agent invocation and never
added to the parent prompt. Tools, skills and subagents come from the transcript, with
`mcp__*` tools categorised as MCP. Per-skill and per-tool tokens stay unknown.

Claude Code also writes user rows that the owner did not type, each with its own native prompt ID. These
include background task notifications, subagent and peer messages, system reminders and meta rows. Codex
starts a root turn only for owner input. To match, Claude harness turns fold into the latest owner prompt
of the session, which takes their requests, tools and usage. A row counts as harness when it is
`isMeta`, has an `origin.kind` other than `human`, or opens with a harness envelope such as
`<task-notification>` or `<system-reminder>`. Tool results, interruptions and compaction summaries keep
the prompt they name. A harness turn with no owner prompt before it stays its own prompt. Capture removes
a ledger row that an earlier adapter wrote for a folded turn, together with its invocations and trace,
and moves its agent links to the owner. Folding extends the owner prompt's cutoff and duration to the
end of the work it absorbed. Each prompt takes `repositoryCommit` from the checkout manifest its submit
recorded. A prompt with no submit receipt keeps a null commit.

A new cost-adapter version (`claude-code/5` folds harness turns) re-indexes each session from scratch on its
next capture. A Stop hook has 30 seconds, so after upgrading, rebuild the cost store and the ledger once:
`node packages/ai-execution-telemetry/src/cli.mjs backfill --client claude-code --reset --transcripts <Claude
projects folder for this checkout> --home ~/.software-factory/telemetry`, then
`sh scripts/factory/run-node.sh scripts/factory/backfill-model-usage.mjs`.

Canonical usage follows `scripts/factory/provider-usage.mjs`. For OpenAI and Codex, cached input
is part of input and reasoning is part of output. For Anthropic, input is
`input_tokens + cache_read_input_tokens + cache_creation_input_tokens`. Cache reads are
`cached_input_tokens`, and cache writes are the separate `cache_write_input_tokens`. Reasoning is
taken from `output_tokens_details.thinking_tokens` when a response reports it, and stays unknown
otherwise. Totals are input plus output for both providers. Each response records its served model.

To backfill a past session, run
`npm run factory:claude:backfill -- <transcript.jsonl>`. It records `capture: "backfill"` and never
downgrades an automatic record.

#### Per-model telemetry

Both providers record usage per model at every level:

- **Requests.** Each Claude response is a `model_request` span in
  `agent-traces/<prompt>/<id>.json`, written by `scripts/factory/claude-trace-adapter.mjs` from
  Stop, SubagentStop and SessionEnd. Its `runtime` holds `provider: "anthropic"`, the requested
  model as `configured_model`, and `message.model` as `served_model` and `reported_model`. Each
  deduplicated message ID has one `native_measured` usage event with
  `counter_semantics: "anthropic.messages.v1"`. Its `raw_counters` keep the native Anthropic fields, and
  thinking appears only where a response reports it. An unreported thinking count is declared in
  `unreported_counters` and stays null.
- **Prompts and agents.** Ledger prompts and agent invocations carry
  `modelUsage: { [model]: { requests, usage, estimatedCost, currency, costReason } }`. When one model
  served, `servedModel` and `reportedModel` name it. When several served, for example Opus with a Haiku
  helper, those fields are null and `modelUsage` has one entry per model. Tokens that cannot be
  attributed go to an explicit `unattributed` entry. The entries always sum exactly to the scope total,
  and the ledger refuses a record where they do not. Codex derives the split from its agent traces,
  using the served model, or the reported model where Codex reports no served model.
- **History.** Completed, interrupted and failed prompts move to `history` at capture for both providers.
  A root left at `stop_observed` moves only through the sweep, which freezes it as `stop_observed` once
  its last counter is six hours old. A later terminal capture still replaces it.
- **Links.** SubagentStop links record the parent prompt, the agent and the model. Both are opaque
  digests. A Claude agent not yet in its transcript gets no link file.
- **Models.** `scripts/factory/model-registry.json` scopes each model to a provider. Cohorts stay
  `provider:model`. A label registered to another provider never names a row. Public labels still need
  owner approval through `approvedModels`. By model, analytics count each prompt once, under the model
  that served most of its tokens, and split its tokens across the models that served it.
- **Cost.** Estimates come only from approved rate cards in the private `pricing/` folder, matched on
  provider, served model and service tier. Anthropic cards need `cache_write_input`, and
  `cache_write_1h_input` where one-hour cache writes occur, or a request that wrote to the cache stays
  unpriced. Until the owner approves a card copied from the official pricing page, with its
  `source_url`, Claude estimates stay null with `costReason: "No approved rate evidence"`.

Ledger version 3 adds `modelUsage` to existing records in its single-model form. The upgrade keeps a
private pre-migration copy. Earlier releases cannot open a version 3 ledger, so restore that copy before
running an older checkout. To refine existing records per request, run
`sh scripts/factory/run-node.sh scripts/factory/backfill-model-usage.mjs`. It reads Codex agent traces,
replays this checkout's Claude transcripts, and prints counts only. Add `--dry-run` to count without writing.

`npm run factory:capture:health` reports these counts for each provider: the last automatic capture,
receipts with no indexed prompt, backfill-only rows, links with an empty payload, and aged
`stop_observed` roots. A submit receipt for a folded harness turn counts under `receiptsFolded`, not as a
receipt with no prompt. Two conditions fail the check: a receipt since the watermark with no prompt, and
an aged root the sweep has not frozen. A session's newest submit counts as in flight until its Stop
indexes it. Each Claude hook failure logs a fixed reason, such as `capture-failed:transcript-missing`.

A Claude prompt is `automatic` when the hook receipted its submit within a minute of its start or the Stop
names it. Earlier prompts first indexed by a hook, for example from a session that predates the hooks,
are `reconciled`. Each native message and tool call has one owner: a copy in a subagent transcript is
not counted again.

Claude Code runs project hooks only after the owner reviews them. When `.claude/settings.json` or the
capture scripts change, open `/hooks` in a terminal session of `claude` in this checkout once, review
the five Factory entries and accept them. Then complete one ordinary turn and check
`npm run factory:capture:health`.

For an occasional cross-check, enable Claude Code's built-in OpenTelemetry in your shell or user
settings (project settings do not apply telemetry variables): `CLAUDE_CODE_ENABLE_TELEMETRY=1`,
`OTEL_METRICS_EXPORTER=console` and `OTEL_METRIC_EXPORT_INTERVAL=60000`. Compare
`claude_code.token.usage` by `type` (`input`, `output`, `cacheRead`, `cacheCreation`) with the ledger
totals. Leave prompt and tool-content logging disabled and add no collector service.

Review the exact definitions again when moving capture to a different
checkout. Project trust alone does not approve individual hooks. Verify
one completed ordinary turn against the new checkout's native rollout
before relying on automatic capture. The collector checks the rollout's
recorded workspace as well as the hook's working directory.

The private root defaults to `~/.software-factory/telemetry`. Set
`FACTORY_TELEMETRY_ROOT` in the launching environment to use another
owner-only directory outside all linked worktrees. Each tracked turn has a
UTC dated `execution.json` and the root records its installed schema.
A differing installed schema requires explicit migration. Keep the existing
closeout exchange and historical ledger separate from prompt totals.

Run from the selected Git worktree root. The project hook resolves its collector from that worktree.

The rollout format can change. A submit event can precede the first native
turn record. A Stop snapshot can precede the terminal record, in which case
it shows `stop_observed` until a later supported submit sees the terminal
record. Capture includes native request counters and timed tool items where
emitted. Descendants require a native spawn link and a matching parent and
root turn. Missing delegate, skill, request attribution and billing stay
unknown. Keep manual closeout for confirmed phase and review windows and for
the existing dashboard. Do not add its counts to canonical prompt counts.

For a feature preflight, `node scripts/factory/verify-capture.mjs <private-manifest>`
checks the latest completed turn in the manifest's `rollout` file against
its existing canonical snapshot. Use `--reconcile` once after completion
when an automatically persisted `stop_observed` snapshot needs the final
native boundary. A missing snapshot still fails verification. With an
`initial_turn` in the manifest, `--initial-native-only` returns a separate
native counter receipt for the first turn without writing canonical data.

The capture lock serialises same-execution and cross-execution response
registration. An older replay cannot erase newer requests or a terminal
outcome. Incomparable snapshots require a reread of the complete rollout.
If a process is killed while holding the lock, confirm that all collector
processes are stopped before removing the empty `.capture.lock` directory.
The next hook retries from the native records. Interrupt only marks a previously registered prompt under the existing store lock, without reading the rollout or its descendants. The next submit reconciles its native terminal record. Start receipts persist before
the rollout starts and retain their original directory when native evidence
arrives. A receipt or interruption marker alone establishes no final outcome.

Use `npm run factory:report -- --canonical-store "$FACTORY_TELEMETRY_ROOT"
--out-dashboard "$FACTORY_EXCHANGE/dashboard.html" --out-public
"$FACTORY_EXCHANGE/projection.json"` to add canonical prompt observations
to the existing private report. Canonical streams, manual closeouts and
historical observations remain separate. Private rate cards are
content-addressed in `pricing/`; estimates require an exact served model,
provider, tier and evidenced effective rate. Configured models, synthetic
cards and the allowance meter cannot establish API-equivalent or actual
expense.

### Delegate receipts and matched outcomes

The project definition includes `SubagentStop` when the runtime offers it.
It stores a hashed parent-to-child link for later correlation. At Stop and
during recovery, the collector also discovers Codex subagent headers with
an explicit parent thread. It checks the workspace and reported account
and user identities before reading linked child turns, then requires the
exact parent and root turn IDs.
Platform approval threads are outside this agent scope. A launch attempt
without a linked native turn leaves descendant coverage incomplete.

Each observed version is stored under
`agent-traces/<prompt-id>/<content-digest>.json` in the private store.
An exact replay reuses the immutable revision. A later native terminal
or agent observation can add a revision. The current execution receipt
and its legacy readers keep their existing format. The trace distinguishes
native failure and interruption from successful completion. Repeated turns
of the same agent have stable IDs and attempt order. Retry relationships
remain unknown when the runtime only indicates an additional turn.

The private trace uses the D02 reconciler for root-direct and agent-exclusive
charges. Leaf agent inclusive usage can reconcile inside its own window.
Combined agent and descendant usage requires the independent boundary
attestation described below. Native response model labels are retained
separately from configured and independently verified served models.

Attach acceptance evidence by setting the full `canonical_execution_id`
in the existing private closeout manifest. Pass the resulting JSON
register record or its v1.1.0 bundle to `--canonical-evidence` alongside
`--canonical-store`. The private report shows acceptance and gate evidence
on the canonical prompt. The filters cover date, model, effort, role,
lifecycle, task, revision, attempt, acceptance, associated skills, observed
tools, API estimate and response coverage. Unknown values stay unavailable.

Only attach `canonical_inclusion` after independently checking complete
and disjoint native scope. It records `execution_id`, the basis
`independently_verified_native_boundaries`, an `evidence_digest` of the
private verification evidence, and `streams` containing `execution_id`,
`finished_at` and the exact canonical `charge_ids` for each node. The
report rejects mismatched windows or charge identities and withholds
inclusive usage in the absence of a receipt. The comparison uses canonical
usage once and runs the existing matched quality controls. A closeout
result, stop receipt or unique IDs alone establish no complete accounting
boundary.

## Public evolution views

Run the tracked inventory generator after changes to the public definition
metadata. Build checks compare its output with the repository definitions.
The public execution snapshot records a selected verified root and its
allowlisted charge counters and shell observations. Import with
`node scripts/factory/evolution-projection.mjs <private-feature-dir> <canonical-store>`
only after preflight reconciliation and review. The public adapter keeps
historical windows outside the per-execution denominator. After the original
Evolution cohort is published, replaying its preflight preserves that cohort
only when the original boundary and execution evidence match. The site build
requires the published cohort. This release has
no reviewed public rate card, so the projection requires null estimates.

Publish reviewed delivery evidence with
`node scripts/factory/evolution-projection.mjs --delivery-receipt <private-receipt>`.
This updates the feature summary without adding execution or charge records.
Keep root and reviewer streams separate when inclusion is unresolved. To
reconcile a later evidence-only revision, use the same finalizer with a
separate private manifest scoped to that update under the original feature ID.

### Per-prompt reports and allocations

The canonical report writes one owner-only JSON file per captured prompt in
the adjacent `<dashboard filename>.prompts/` directory. The dashboard links
to these files and shows agent model usage, skill associations, and tool
invocation counts and duration. Regenerate it after a prompt reaches Stop.
The capture store remains the source of the native records.

For measured prompt-only, skill or tool splits, use an independently reviewed
`canonical_attribution` receipt on the linked private closeout outcome.
Set `execution_id`, `basis: independently_verified_request_attribution`,
`evidence_digest` (the SHA-256 of the supporting evidence), and `allocations`.
Each allocation has `stream_id`, `kind` (prompt, skill, or tool), `name`,
and `charge_ids`. Use null for a prompt name, an approved skill label for a
skill, and the native tool item ID for a tool. Each allocation owns whole
requests from its stream. The report rejects foreign or duplicated charge IDs
and keeps the remainder unallocated. Timing, tool invocation counts and skill
associations provide activity evidence. They cannot assign model tokens.

To publish an explicitly reviewed terminal prompt, run:

```sh
node scripts/factory/evolution-projection.mjs --prompt-receipt \
  /path/to/private/execution.json public-prompt-slug 'Public task label'
```

An optional fourth argument after the label is the private attribution receipt.
Only registered public skill slugs and allowlisted tool categories can appear
in the public allocation. The importer preserves one tracked JSON receipt per
prompt in `content/factory/prompt-receipts/`. The analytics list and the
execution page link to its generated `telemetry.json` download. The importer
preserves the original Evolution cohort and rejects conflicting reimports.
Raw prompt capture and new sessions remain private until separately reviewed.

The published list also includes summary-only JSON for the other Evolution
feature prompts. Those downloads preserve the existing counters and cutoff.
The detailed hook-verification record covers the matching summary and appears
once in the list.

## Private prompt trace contract 1.0.0

D02 adds a library for inspecting one owner prompt. The existing Codex collector, version 1 execution receipt, public projection and historical records keep their current formats. The library performs no I/O or model requests. D03 will decide how the runtime supplies trace context.

### Records

| Record | Required fields and meaning |
| --- | --- |
| Trace | `schema_version`, `id`, `root_span_id`, `prompt_id`, `session_ref`, `task_ref`, `scopes`, `spans`, `usage_events`, `boundary`. Session and task references may be null. A retry of an owner prompt has its own trace. |
| Scope | `id`, `stream_span_id`, `started_at`, `cutoff`, `evidence_ref`. Each native counter window belongs to its prompt or agent stream and may overlap another window. Unknown times are null. |
| Span | `id`, `trace_id`, `parent_id`, `kind`, `status`, `attempt`, `retry_of`, `started_at`, `finished_at`, `capability`, `runtime`, `evidence_ref`, `coverage`. Kinds are prompt, agent, skill, tool, model request, direct and shared. Capability metadata contains an ID and nullable version. Runtime metadata contains the provider and nullable configured model, served model and effort. |
| Usage event | `provider`, `identity`, `scope_id`, `request_span_id`, `owner_span_id`, `counter_semantics`, `evidence_ref`, `observed_at`, `method`, `associated_span_ids`, `raw_counters`, `usage`. Every event represents one observed model request. |

Use stable, opaque identifiers and UTC millisecond timestamps. Scope evidence identifies the actual counter window. A verified boundary cites an attestation of complete, disjoint request ownership across the included streams. An unverified boundary carries its gap as a reason. Distinct IDs, terminal status and non-overlapping timestamps alone cannot establish inclusion. The generic library checks the contract and honours the caller's boundary attestation. The Codex adapter verifies the existing inclusion receipt against canonical execution boundaries and charges before marking it verified.

Coverage is declared per span for **exclusive request ownership**. Completed coverage and evidenced emptiness cite evidence. Partial or unavailable coverage carries a reason. Status describes lifecycle separately. Failed, cancelled and interrupted attempts can still have measured usage. Span retries point to an earlier attempt of the same capability, kind and parent. The full lineage remains visible and usage of a failed attempt still counts when verified.

### Accounting

The provider and stable identity together identify each charge. Prefer a provider request ID. Use a stable event identity when native IDs are unavailable or the existing source already stores an opaque digest. Exact duplicates count once. Conflicting identities, two events for one model request, invalid hierarchies or counters, and a request assigned outside its native stream fail closed.

A request belongs to its declared span parent. If the request start is known it must fall within that owner's known lifecycle. The provider observation may arrive later. Model-request spans preserve the observation, while the parent owns its charge exactly once. A request can be directly measured, deterministically assigned to its scoped owner, or owned by a shared span. Associations are evidence, with no allocated tokens. Estimated allocation is outside this contract.

The provider adapter supplies normalized input, cached input, output, reasoning and total, using null for unknown counters. Uncached input is derived from input minus cached input. Reasoning stays part of output. Preserve provider-specific counters and semantics separately in the original event. Normalized arithmetic cannot use extra provider counters as new token charges.

Every complete reconciled span has inclusive usage equal to exclusive usage plus its immediate children's inclusive usage. Missing events or counters leave the affected exclusive or inclusive total unavailable. Use the observed subtotals by native scope to see measured contributions. Requests in one native scope can reconcile together. Combining charges from multiple scopes requires verified boundaries. Overlap with unknown ownership leaves owner and reviewer observations separate. Zero exclusive usage requires explicit evidence of an empty scope.

### Existing Codex receipts

Use `traceFromCodexReceipt(execution, inclusionReceipt)` from the private adapter, then `reconcileTrace(trace)`. The adapter preserves the retained provider fields and records their legacy receipt semantics. It cannot recover counters or identifiers omitted by the old capture. Tool item activity stays visible with unknown usage when request ownership is unavailable. This conservative view can leave a total unavailable even where an older reader reports a verified stream total under its own narrower boundary. The original receipt and existing reader continue to support that historical interpretation.

## Private skill observations

Use the existing tracked project skills through the explicit loader when
observable invocation evidence is useful. Run from the repository root.

```sh
node scripts/factory/load-skill.mjs load software-factory
node scripts/factory/load-skill.mjs activate frontend-architecture
```

`load` records a successful definition read. Use `activate` when starting
work that applies that skill's instructions. The command returns the exact
committed definition and a receipt containing its Git revision, SHA-256
version and an invocation reference. A nested invocation can pass the parent reference as the final
argument. The collector links the parent only from an earlier valid
observation in the same owner or reviewer attempt.

The Codex adapter accepts a completed and successful native command record
for the loader from a checkout root in this Git repository. Its receipt,
Git revision and committed definition must match the native output.
Incomplete output, generic file reads and automatic runtime injection
leave activation coverage incomplete. The private trace stores the skill
identity, version, status and evidence references. Skill text, shell
arguments, native IDs and paths stay outside this projection.

The next matching canonical request in the same attempt can be recorded
as a chronological association. Several invocations associated with one
request remain shared and unattributed. The associated request is counted
once in its original native stream. The receipt provides no proof of which
skill owned the request, what text entered model context, or how caching
affected that text, so exclusive tokens and context footprint stay
unavailable. The existing D03 accounting, receipt schema, capture hooks
and public projections retain their formats.

## Private tool observations

The private trace retains stable invocation IDs, the owning prompt or
agent attempt, lifecycle status and observed duration. Codex shell and
MCP records can include a second duration reported by the provider and
the UTF-8 byte counts of selected recorded payload fields. The footprint
basis identifies a text field or a JSON serialization. These numbers
describe the recorded value, which may have been truncated upstream.
They carry no inference about transmission size, CPU use or model context.
The projection keeps raw arguments, results and native identifiers out
of the trace. Conflicting duplicate lifecycle data stays unavailable.

The native rollout does not currently prove nested tool relationships,
retry intent, CPU or memory counters, external charges or model request
ownership. Repeated similar invocations and a later response supply no
such proof. The D05 library accepts an optional, already verified private
receipt for an exact invocation. A receipt must use version 1.0.0 and
source `verified_scoped`. It carries an opaque evidence reference,
optional parent and retry IDs, optional CPU and memory counters, an
optional charge identity with currency, integer minor units and scale,
and exact canonical request links. The collector never synthesizes these
receipts from shell output or tool activity.

Request links are `arguments`, `result_context` or `owned`. Each is
validated against the canonical owner and known timing. Competing
ownership stays unresolved. A verified complete direct-request window requires known start and end
times and a terminal lifecycle. It can report zero direct requests while associated model fragment usage
remains unavailable. Request references and direct external charges are
separate from the D03 accounting layer. The tool overlay adds no model
tokens to the root or an agent, and the existing public data stays as it
was.

## Published execution breakdowns

The execution pages render a version 2 disclosure view over the existing
published receipts. Legacy streams keep their published exclusive totals.
Unknown inclusive totals and allocations stay unavailable. Historical
observations and all existing JSON routes retain their original data.

For a separately approved trace, generate a version 2 document from the
private evidence and an owner-reviewed approval receipt. The three paths
below point outside all linked worktrees.

```sh
node scripts/factory/execution-breakdown-projection.mjs private-trace.json approval.json output.json
```

The approval carries the public `execution` slug, its exact `cutoff`, a
SHA-256 `traceDigest` over `JSON.stringify(trace)`, and `capabilities`
entries with a private `span` ID and its approved public `slug`. The
projector checks the native root scope and request counters against the
published receipt. Only public aliases, enum labels, approved capability
slugs and reconciled counters cross the projection boundary. Review the
generated document before copying it to
`content/factory/execution-breakdowns/<execution>.json`. Record its
printed `publicationDigest` under the execution slug in the separately
reviewed `execution-breakdown-approvals.json`. Prebuild and the server
reader require exact agreement between the approved digest and
published document.
The synthetic million-token fixture belongs in tests.

## Continuous evolution ledger

The native receipts remain the source for automatic capture. The ledger is an owner-only SQLite index at
`$FACTORY_TELEMETRY_ROOT/evolution/evolution.sqlite`. The native archive reconciler provides historical
prompt membership. It imports reconciled counters and leaves unavailable values null. Live submit and Stop
index the canonical receipt using the same prompt ID. The archive and the live index do not create additive
usage streams. The submit hook writes a content-addressed checkout manifest and keeps its original association
when later evidence changes. Checkout manifests record configuration files and their hashes. Served models,
runtime overrides, external configuration and actual invocations require separate evidence.

Use the existing opt-in hook procedure above to activate and independently verify live capture. A tested hook
envelope does not establish that a particular workstation or session has trusted the collector.

Run these commands from the selected worktree with Node 24:

```sh
npm run factory:evolution -- migrate 2026-12-15T20:44:39.000Z
npm run factory:evolution -- export /absolute/private/exports
npm run factory:evolution -- prompt <opaque-id>
npm run factory:evolution -- analytics /absolute/private/filters.json
npm run factory:evolution -- compare /absolute/private/baseline-filter.json /absolute/private/candidate-filter.json
npm run factory:evolution -- benchmark /absolute/private/matched-pairs.json
npm run factory:evolution -- register /absolute/private/improvement-revision.json
```

Use a fixed UTC end date or timestamp for migration. Run with `FACTORY_CODEX_ROOT` for an alternate native
source and `FACTORY_EVOLUTION_ROOT` for an isolated index. Keep these directories outside all worktrees.
The migration receipt identifies prompt coverage, unmatched canonical IDs and quarantined executions. An export
writes one JSON file per prompt and a content-addressed manifest. Keep these reports private.

The optional private HTTP API binds to `127.0.0.1`. Use
`npm run factory:evolution -- serve <port> /absolute/private/access.json` with a mode-0600 access file containing
a random 32-byte hex `token`. Requests use the `Authorization: Bearer` header and the exact loopback host.
Endpoints include `/v1/prompts`, `/v1/prompts/<id>`, `/v1/manifests/<id>`, `/v1/imports/<id>`,
`/v1/analytics` and `/v1/compare`. List offsets page through the filtered prompts. The comparison accepts
`baseline.<filter>` and `candidate.<filter>` query keys. Filters cover dates, execution, workflow, manifest,
category, model, reasoning, reviewed improvement links, observed capability and definition path/hash. A
definition filter selects which configuration was recorded. It supplies no evidence of invocation or token ownership.

To confirm that the ledger, the API and an individual export agree, run
`node scripts/factory/verify-ledger-parity.mjs`. It starts the API on a free loopback port with a temporary
token, prints only counts and digests, and removes the temporary export and token when it exits.

### Back up and restore the owner ledger

The owner ledger opens older versions read-only. Its writer upgrades using an ordered, checksummed SQLite
migration. The upgrade records its checksum in the database audit and rolls back the transaction if schema
validation fails. Before upgrading the working database, take a consistent SQLite backup and validate the
upgrade on a separate restored copy. Use fresh absolute directories inside an owner-only parent.
The writer, including the prompt hooks, also keeps a consistent owner-only copy in the ledger's
`pre-migration` directory before it applies any schema upgrade, and stops if that copy fails. Delete these copies
only after the upgraded ledger has been verified.

```sh
npm run factory:evolution -- backup "$FACTORY_BACKUP_DIR"
npm run factory:evolution -- restore "$FACTORY_BACKUP_DIR" "$FACTORY_RESTORE_DIR"
FACTORY_EVOLUTION_ROOT="$FACTORY_RESTORE_DIR" npm run factory:evolution -- upgrade
FACTORY_EVOLUTION_ROOT="$FACTORY_RESTORE_DIR" npm run factory:evolution -- analytics
```

A portable backup contains the database and a receipt with the format, database checksum, schema and migration
checksums, and reconciled row counts. It includes the manifests and import records stored in SQLite.
Keep the separately checksummed individual exports and referenced native sources in the owner backup location.
They contain finer evidence than the ledger and have their own retention policies.
Store the package outside every website worktree. Keep directories at mode 0700 and files at mode 0600.
Use the operating system's encrypted private storage when available. Keep API credentials separate from backups.
Issue a token locally when starting the API on a restored machine. Confirm integrity and counts before switching
the environment variable to a restored ledger. A failed restore leaves the working database usable.
Delete retired packages and their separately exported copies together when applying the owner's retention policy.

The authenticated `/v1/prompts/<id>/invocations` endpoint returns a bounded page of observed agents, skills and
tools, with parent relationships and explicit unknowns. Filter by `capability` and `capabilityVersion` for an
observed invocation. The existing `definition` filter continues to select a checkout configuration.
The current taxonomy retains explicit intent, domain, content type, complexity and outcome where the source
establishes them. Earlier observations keep their original category and missing evidence.

### Verify a static analytics snapshot

Generate a snapshot from a closed UTC evidence boundary in the private ledger. Use an owner-only path outside the
worktrees, and keep the sibling publication state private. A new manifest is installed after validation.
Unchanged payloads retain their asset paths. The versioned release manifests retain the exact asset references.

```sh
npm run factory:evolution -- publish "$FACTORY_SNAPSHOT_DIR" "$FACTORY_CUTOFF_UTC"
node scripts/factory/check-analytics-release.mjs "$FACTORY_SNAPSHOT_DIR"
```

Review the output and carry only its `manifest.json`, validated asset files and release manifests into the
website's `public/factory-analytics` directory. Any other file there, including `.DS_Store` or an interrupted
`.asset-*` staging file, fails the build. Retained releases are checked for identity, checksums, privacy and
current disclosure consent, but not against datasets added later. Their privacy check uses the current field
allowlist, so a field removed from it fails every retained release that carries it: before removing one, take
releases that were never pushed out of the snapshot and publish again from the last pushed release. The static build validates the directory when it is present and can build
from an approved snapshot without access to the private database or token. The public routes use the reference
archive if the approved dataset is unavailable. Keep the manifest revalidatable and serve its content-addressed
assets directly with immutable caching. Keep the existing Pages static hosting approach for these paths.

Only exact first-run content with an approved digest and a matching native submission and published receipt
can enter a detail projection. A reviewed public approval in `analytics-disclosure-approvals.json` binds each
approved slug to that exact content digest before a website build accepts it. Keep source files and private
approval records outside Git. If an interrupted run leaves `<snapshot>.publish-lock`, remove it once no publish is running. When withdrawing consent, omit the affected historical assets and manifests
from subsequent website exports. Use the approved hosting process for cache removal if an earlier release
may have included the content.

### Register and measure a change

1. Record the clean starting tree, matching benchmark IDs, provider/model/effort and cache conditions.
2. Create revision 1 with the experiment and improvement IDs, problem, hypothesis, description, capability list,
   expected benefits, baseline and rollback references. Link prompt IDs by `baseline`, `candidate`, `implementation`
   and `verification` in the `prompts` object when the evidence exists. Each benchmark pair needs an independent
   review receipt with the source `evidenceDigest`, a `reviewed_complete_root_only` accounting scope, and a
   `pairDigest` over `{ baseline, candidate, prompts: [baselinePrompt, candidatePrompt] }` in the ledger's JSON
   representation. The independent reviewer checks served model, effective effort, cache and quality evidence,
   including absence of unaccounted delegates and retries. The digest binds the review to the records. It
   does not identify or authenticate the reviewer. Retain the underlying review in the private evidence store.
   A native reported model and configured effort remain distinct from an attested served model and effective effort.
3. Run targeted regression checks for minor changes and selected cases from the
   [benchmark catalogue](../../docs/software-factory/benchmarks/evolution-catalogue.json) for material work.
   Use isolated starting trees and record actual conditions. Use independent review for architecture changes.
4. Append an immutable result revision with the candidate references, quality evidence, phase costs, remaining
   unknowns and outcome. Deduplicate the accepted prompt pairs before comparing individual or combined changes.
   Keep estimated API-equivalent cost, actual expenditure and subscription observations separate.
5. Update the allowlisted aggregate evidence in the existing Analytics page after disclosure review. Preserve private
   records and exact identifiers in the ledger. Existing publication approval controls still apply.

The context benchmark runner accepts a baseline checkout or Git archive extracted into an isolated directory:

```sh
python3 .codex/factory/tools/benchmark_context.py /absolute/path/to/baseline-checkout
```

It reports serialized UTF-8 JSON packet sizes for the baseline, both independent changes and the combination.
The baseline appends the original complete learning text to the original plan using its existing JSON formatting.
The candidate measures the selected learning context and compact formatting through the planner's normal CLI.
It verifies normalized review roles and gate fields plus specified learning coverage. Provider usage and
accepted engineering outcomes require equivalent prompt executions. The benchmark catalogue describes engineering
cases for that next layer. Its planning replay does not execute their implementation tasks.
