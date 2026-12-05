# Software Factory telemetry · v1.0.0

`content/factory/telemetry-v1.0.0.json` is the reviewed public snapshot. The build validates it against the allowlist in `schemas/factory-telemetry-public-v1.0.0.schema.json`. The current snapshot intentionally contains no observations. Keep internal reports, import envelopes and unapproved snapshots outside the static export.

With the repository's Node 24 runtime, run `npm run factory:report` and open `generated/factory-telemetry/dashboard.html` directly. The generated HTML and JSON are deterministic for a given snapshot. The timestamp describes the evidence snapshot and is unavailable when no export has been imported.

## Import a completed export

Use a user-approved exchange directory outside both worktrees. Use immutable, uniquely named exports. The local v1.1.0 adapter wraps the unchanged upstream per-run schema. Its JSON envelope has `schema_version`, optional `generated_at`, `registered_agents`, `runs` and `outcomes`. The registry identifies each agent by `agent_id`, with role, model and nullable reasoning effort. The executable adapter and test fixtures specify the required task fields. No collector is installed by this showcase.

```sh
npm run factory:report -- --input /path/to/completed-export.json \
  --out-public /path/to/review/projection.json \
  --out-dashboard /path/to/review/dashboard.html
```

Run the import against a completed sanitised export. Approve labels and aggregate values independently before copying a snapshot to the public source. Retain prior snapshots in Git. Keep monetary amounts out of public snapshots unless explicitly approved. Schema validation establishes field shape. Publication review establishes that values inside allowed fields are safe to disclose.

## Compare configurations

Before collecting observations, freeze the task class, matched case IDs, input or complexity match, rubric and gates, model version and effort, reviewer roles, topology, skill versions and loading strategy, harness revision, and tool/cache state. Record every attempt, including review, retries and learning work. Compare only accepted outcomes against the same cases and gates. The initial comparator requires scores of at least 95, full quality coverage, no loss of recall, and no increase in high-priority false positives or reduction in quality score. Use two or more matched cases to mark a candidate eligible for further evaluation. Keep the authorised configuration as provisional until repeated evidence supports a task-specific change.

Rank eligible configurations on attributable billed cost with a common basis and currency. If bills are unavailable, compare observed end-to-end tokens and leave cost unknown. Consider elapsed time and rework as tie breakers. Preserve distinct trade-offs where no option dominates. Keep learning investment and steady-state use separate and withhold savings and break-even until a matched positive saving is measured. Never add skill associations or inclusive rollups to leaf usage.

Run `npm run test:factory` to exercise the import and projection with synthetic records that stay out of runtime data.

## Runtime capture and acceptance

Use `npm run factory:usage -- <after-UTC> [through-UTC]` in the active Codex chat to print an allowlisted capture. To include it in the local report, redirect it to `generated/factory-telemetry/follow-up-usage.json` and pass it explicitly with `npm run factory:report -- --capture generated/factory-telemetry/follow-up-usage.json`. Use the same argument with `factory:report:check` to verify that output. The default report uses only tracked inputs. Capture reads only the matching active rollout. It sums provider response records once and reconciles them to the native turn counter. Missing or partial turns remain visible. The library also accepts explicit authorised rollout records for delegated streams. Only set disjoint-boundary verification when the complete participant registry and inclusion semantics have been independently established.

Projection filters apply to observations. Summary values describe the full input. Role, model, attempt, agent and phase slices share outcome memberships, so only task-level slices expose accepted-task denominators. Credit totals require the provider-reported basis. Withhold cumulative costs when the source supplies no cost delta semantics. For reviewed exclusive skill evidence, supply `skill_exclusive_attribution` with a linked `run_id`, skill `label` and `basis: verified_dedicated_run`. A complete dedicated run appears once and is subtracted from the shared remainder. Linked usage remains separately visible. For ROI, designate an explicit `comparison_reference` cohort and link one-time investment via `learning_comparison_group`.

Report implementation readiness, measurement coverage, local publication readiness and longitudinal outcomes separately. A verified fixture or a functioning importer establishes a capability. Real equivalent repeats establish efficiency and learning ROI.

## Historical observations and publication review

The default dashboard reads the tracked, sanitised v1.1.0 ledger transcription at `docs/software-factory/benchmarks/historical-observations-v1.1.0.json`. Its task records link back to headings in `token-usage.md`. All records are private and all usage windows are excluded from aggregation. The private outcome's optional `observation` supplies the source heading, recorded boundary, quality evidence and any measured context counters by run. Use the latest supported window per stream. Preserve superseded snapshots in the source ledger. Where the source explicitly reports both a rollup and its components, label them and keep both non-additive. Evidence-only replays and learning reviews appear as dedicated phases where the source identifies them.

Keep future completed exports immutable and run the import command above. Rerun it with `--check` and the same paths to verify the exact artefacts. Keep projections and the dashboard outside deployable assets.

The proposed public projection would expose only approved task-class summaries, rounded aggregate usage by verified boundary and measurement availability, alongside a statement that quality-equivalent repeat evidence is pending. It needs explicit approval for the specific labels and values. Drop streams, agent and session identities, source paths, exact cutoffs, raw provider fields and unapproved cost values. The tracked public projection stays empty while approval is pending.
