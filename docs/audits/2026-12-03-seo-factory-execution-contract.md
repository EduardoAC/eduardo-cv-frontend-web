# SEO factory refinement — verified execution and audit contract

Active amendment is [the owner refinement](2026-12-03-seo-factory-owner-refinement.md). It supersedes the earlier requirements below to preserve Vienna’s social title and a separate HTML title. Apply the amended G02–G07 expectations during re-audit. Earlier wording is retained as historical contract evidence.

Date prepared: 2026-12-03
Target: https://eduardoac.dev/speaker
Expected existing branch: `feature/speaker-engineering-authority-and-metadata`
Default execution model: GPT-6.2 Sol, Medium reasoning, if available (select in Codex before execution). Use the actual selected model; no automatic switch.
Companion skill: `factory-outcome-audit/SKILL.md` and its `references/` directory.
This contract supersedes the separate earlier execution and audit prompts for this iteration. It does not supersede later explicit owner decisions.

## 1. Outcome and boundary

Improve the factory's reusable SEO, editorial and brand-discovery capabilities, then independently audit the speaking ecosystem for a later implementation. The desired business outcomes are qualified discovery, talk viewing, slide exploration, recognition of Eduardo Aparicio Cárdenes, repeat readership, conference invitations and relevant senior engineering opportunities. SEO scores are internal proxies, not outcomes or ranking predictions.

Continue the existing feature branch and conversation. No new branch, reset, rebase, history rewrite, merge, push or deployment unless separately authorised. Preserve owner edits and previous commits. Capture HEAD and working tree, record available starting usage counters, and read AGENTS.md and its applicable nested instructions. If the expected branch is not current, verify the existing feature branch and switch only if safe; if ambiguous, stop mutation and report. Never invent repository paths. The only production content correction authorised here is Vienna's approved HTML title and the smallest implementation change necessary to render it. Other product recommendations are read-only audit findings. Repairs to in-scope skills, tests, routing, evidence and reports are authorised within the bounded loop in section 7; all other product changes require owner approval.

## 2. Owner-approved decision (binding)

Vienna final generated HTML title, exactly:

`Scaling a Payment Frontend: 20 Months of Engineering Evolution`

No author suffix, conference suffix or alternative wording for this HTML title. Verify generated output, not merely the metadata source. Preserve the existing canonical URL, original visible conference title, event identity, author attribution, recording, slides, downloads, analytics and visual appearance. Preserve other pages' metadata. Search and social metadata are separate decisions; do not change the social title unless needed to preserve existing behaviour after the HTML title correction. Report the distinction.

Rejected title alternatives from the conversation:
- `Scaling a Payment Frontend Over 20 Months`: loses the engineering evolution framing.
- `20 Months of Payment Platform Engineering`: loses the explicit frontend scope and transformation.
- `Scaling a Payment Frontend: 20 Months of Engineering Evolution — HalfStack Vienna 2026`: event branding is not necessary in the approved HTML title.

Current description to retain and evaluate, not silently replace:

> How our team took a payment iframe from release trains to continuous deployment, tested real journeys, moved shared code into Nx and cut startup time in Brazil.

The description is not a verified assertion of every detail in isolation: inspect source material before recommending alternatives. Preserve collaboration attribution and metric definitions. If evidence reveals an error, flag it for owner review; do not invent facts. The presentation spans delivery, outside-in testing, developer efficiency and customer experience; verify chronology and details against the original materials. Do not equate frontend optimisation with scaling the entire payment platform.

## 3. Locate once; use exact paths

Use targeted searches (`git ls-files`, `rg`, existing scripts) to identify the actual tracked paths. Read the relevant definitions, not the entire repository. Record a compact path map in the outcome report. Existing repository conventions take precedence over suggested locations below. Do not create duplicate skills or parallel sources of truth.

| Locate | Read/use | Change permitted |
|---|---|---|
| AGENTS.md and relevant nested instructions | Task routing and conventions | Only add a short routing reference if demonstrably missing and appropriate |
| Vienna content record (search for the rejected titles and event name) | Approved metadata, official title, event and sources | Exact HTML title; preserve all other fields unless technically necessary |
| Shared metadata builder/template and route renderer | Identify inherited author suffix and generated HTML | Smallest opt-out/absolute-title mechanism for Vienna; no global change |
| `web-quality` skill | SEO and metadata decisions | Semantic preservation, page/channel-aware branding, output verification, evidence |
| `editorial-identity` skill | Voice, identity and evidence | Approved-decision precedence, authority, reader intent and claim scope |
| `speaker-content` skill | Talk classification and discovery | Overview vs specialist content, viewing motivation, event attribution |
| `software-factory` skill | Workflow, model policy and evidence | Cheap-first routing, escalation, acceptance and measurement boundaries |
| Existing project context/rules | Durable owner preferences | Record approved-decision handling and discovery goals; page-specific title belongs in content source of truth |
| `frontend-architecture`, `web-experience-design`, `visual-regression` | Existing architecture, engagement and regression guidance | Read relevant portions; change only if a specific validated gap justifies it |
| Existing harness/fixtures/test commands | Deterministic and editorial evaluation | Extend existing checks and representative cases; no new dependency by default |
| Existing audit directory | Baseline and previous outcomes | New read-only discovery audit, independent outcome report and repair evidence; do not rewrite historical reports |
| Supplied `factory-outcome-audit/` | Independent verification skill and references | Integrate into existing tracked skill location; preserve read-only role, use separate execution phase for repairs |
| Existing tracked benchmark | Model/token usage | Append incremental measurement entry; do not create parallel benchmark |

If no applicable skill or benchmark exists, follow repository conventions to create the minimum needed, and explain why. Confirm learning files are tracked (not ignored); do not force-add temporary files or rewrite .gitignore for convenience.

## 4. Model routing and cost control

The caller selects GPT-6.2 Sol Medium before starting. A Markdown file cannot change the running model. The following are execution policies, not an assertion that model switching or subagents are available. Do not launch paid additional sessions or switch models automatically unless the environment explicitly supports it and the owner has authorised it. If a cheaper model is unavailable, report the actual model used.

| Stage | Preferred execution | Escalation condition |
|---|---|---|
| Find files, inventory metadata, link validation, diff and test execution | Existing deterministic tooling; Sol Medium for orchestration | Tool failure that cannot be resolved from repository guidance |
| Correct Vienna and verify generated HTML | Sol Medium | Two targeted attempts fail or safe correction requires a wider architectural change |
| Edit existing skill sections and fixtures | Sol Medium, using the exact rules in section 5 | Contradictory requirements or failed semantic evaluations after one focused revision |
| Inventory and audit each appearance | Sol Medium; scripts for extraction | Ambiguous source evidence, competing intents or major trade-offs that remain unresolved |
| Resolve a specific semantic/architecture conflict | Sol High, if authorised; Astra High only if still unresolved | Return a bounded escalation packet, not the entire repository |
| Future repetitive tasks after comparable benchmark | Terra Medium candidate, not default for this task | Regressions, failed gates, or cost per accepted outcome exceeds Sol |

Use one shared repair budget across implementation, tests and outcome audit: at most two corrective rounds after the first implementation pass. Failed retries or repairs during initial execution count against this budget; do not reset it at stage boundaries. Each round permits one targeted attempt per distinct confirmed finding, not repeated speculative rewrites. One focused editorial evaluation repair and at most two Vienna repair attempts total are allowed within this budget. Do not loop indefinitely or waive gates to save tokens. See section 7 for the controlling loop and stopping rules. If blocked, retain the last working state, document the issue and continue independent read-only work if possible. Escalation packet: file paths, minimal relevant excerpts, exact conflict, attempted changes, test output, candidate decisions and required outcome. Record actual model, effort, reason and measurement boundary if a switch occurs. No fabricated usage or hidden fallback.

## 5. Exact reusable skill improvements

Integrate these requirements into the relevant existing skill sections, replacing contradictory guidance rather than duplicating it. Do not embed the entire historical discussion in every skill. Record a short cross-reference if appropriate.

### web-quality — semantic metadata and discovery

- Determine page purpose, audience, primary and secondary intent, distinctive problem, technical scope, transformation and supporting evidence before choosing metadata.
- Remove filler/redundancy first, evaluate the value of event/author branding next; never remove distinctive technical meaning merely to meet a character count or inherited suffix. Display width is a presentation consideration, not a ranking rule. A concise title is clear, not necessarily short.
- Evaluate branding per page and channel. Identity-led pages generally benefit from full author identity. Topic-led articles/talks may omit a title suffix when it adds less value than the technical subject. Keep full visible attribution and applicable author entities. No invented aliases.
- Compare current, content-led, brand-led and event-led candidates only when the decision is meaningful. Record what each preserves/removes and the reason to retain or change. Keep strong metadata unchanged.
- Treat HTML title, social metadata, visible H1, conference title and canonical route as distinct contracts. Verify actual generated HTML, including inherited templates. No URL change merely to improve title text.
- Evaluate recording discoverability and links with privacy/consent intact; distinguish external recording links, video indexing eligibility and measured indexing. No unsupported ranking or traffic claims. Use current official Google Search Central guidance when accessible; record dated sources and limitations.

### editorial-identity — authority and decisions

- Owner-approved exact wording is binding. Generic conventions and agent recommendations do not override it. If new evidence warrants reconsideration, retain the decision and document the alternative and trade-off for owner approval; if factual, legal or privacy concerns arise, flag them immediately instead of silently publishing misleading claims.
- Express experience through real constraints, decisions, trade-offs, technical direction, collaboration and contextualised outcomes. Preserve accurate technical scope, measurement definitions and role titles. Do not equate first-hand collaborative work with sole ownership. Do not invent technical depth or transcripts.
- E-E-A-T is a trust and editorial quality framework, not a measurable Google ranking factor. Protect original voice and evidence. Conciseness follows clarity; do not replace distinctive content with generic marketing language.

### speaker-content — content consumption and personal brand

- Classify each appearance: specialist explanation, implementation, engineering case study, overarching journey, event-focused appearance or podcast. Use the classification to distinguish technical search intent, event discovery and viewing motivation.
- Preserve the original talk title, conference/date, author, publisher links, recordings and slide assets. Show why a reader would watch or explore the slides using source-supported details. Link to complementary resources only when useful; avoid duplicated adjacent destinations.
- Consider organic technical searches, branded searches, conference and video discovery, social sharing and credible external publisher references separately. Do not assume the title alone will increase exposure. Do not propose artificial backlinks or third-party tracking.

### software-factory — evidence, model routing and quality

- Use the cheapest model that passes the acceptance contract. Prefer deterministic extraction and verification over model reasoning. Use explicit scope, paths, inputs, allowed changes and outputs. Escalate bounded ambiguity, not entire tasks.
- Treat approved decisions as durable project context, with page-specific facts in the content source of truth. Check the final artefact against the contract; successful builds alone are insufficient.
- Compare baseline and improved skills with the same model, effort, fixtures and rubric where practical. Distinguish model-driven re-evaluation from deterministic tests. Record actual usage and failed attempts. Do not confuse smaller token counts with better efficiency.
- Separate implementation, skill validation, read-only discovery audit, outcome audit, repair and measurement; commit sequentially. Invoke the outcome auditor as a distinct verification phase, and route confirmed in-scope defects back to the implementer using bounded repair packets. Never let the implementer change an acceptance gate to make its own result pass. Learnings must be tracked and generalise beyond the specific case.

## 6. Sequential execution and commit gates

### A. Correct Vienna

Use the smallest appropriate change to support an exact title, preserving inherited defaults elsewhere. Inspect build/render output and check the seven previously discussed presentations plus representative branded pages for unexpected title changes. Confirm Vienna H1, canonical, author attribution and existing social metadata remain intact. Run applicable tests and inspect diff. Commit `fix(speaker): restore approved Vienna metadata`. If already exact, document verification instead of creating an empty commit.

### B. Improve skills and tracked rules

Apply section 5 to the actual files identified in section 3. Resolve contradictions, avoid duplicated lengthy prompts, and store page-specific decisions once. Capture the baseline behaviour and root cause with evidence from the current implementation; do not invent the cause if not verifiable. Commit `feat(factory): strengthen discovery and editorial authority intelligence`.

### B2. Integrate the outcome auditor

Install the supplied skill and its two reference files in the existing skill directory (do not assume a particular path). If an equivalent skill already exists, merge responsibilities into it without duplicate routing or weakening the independent checks. Update existing orchestration/AGENTS routing only where necessary so the skill is discoverable. The core stays domain-independent and read-only; load the SEO reference only for relevant tasks. Verify tracked paths, reference resolution and invocation. Commit `feat(factory): integrate independent outcome audit` if there is a material change. Do not add a new agent runtime or dependency merely to run this skill.

### C. Extend and validate the acceptance harness

Use the existing harness. Structural checks: approved exact HTML title, unexpected suffix, protected visible original title, unchanged canonical URL, appropriate author attribution, other pages' metadata unchanged by opt-out, no duplicate titles introduced, existing presentation functionality. Negative fixtures must fail for the rejected Vienna variants and unintended suffix. Semantic checks require evidence-based review rather than brittle word-count or keyword assertions.

Use the following eight required design/evaluation cases. They are not held-out cases merely because they are listed here. At minimum evaluate:

| Case | Expected behaviour |
|---|---|
| Vienna approved title and rejected variants | Exact title preserved; no suffix; negative variants rejected |
| AWS Console-to-Terraform migration | Preserve distinctive migration direction and scope; no generic simplification |
| Alicante vs CityJS | Distinguish wider iframe optimisation from Vue hybrid static rendering; no false causal claims |
| Branded About/experience page | Preserve full identity and accurate formal role claims |
| Conference-led appearance | Preserve event discovery when it is the main intent |
| Thin appearance with missing evidence | Retain accurate concise record; no invented details |
| Social preview | Consider author recognition and viewer motivation independently of HTML title |
| Strong existing metadata | Retain rather than generate gratuitous changes |

Pass/fail gates: all applicable deterministic checks pass; no approved decision overridden, unsupported claim, scope regression or inappropriate title suffix in evaluation. For editorial scenarios, document expected behaviour, actual output and evidence; at least 7/8 satisfactory and all trust/approval gates pass is a provisional internal acceptance target, not a ranking metric. If baseline cannot be replayed under comparable conditions, report the limitation instead of claiming a measured capability lift. In addition, freeze at least two source-supported held-out cases not used to design the revised skills (e.g. different existing pages or independent fixtures); record their identities and expected criteria before editing skills where practical. Both must satisfy trust/approval and semantic requirements. Do not use held-out examples to tune the skill and then call the same run independent; if used for repair, select fresh held-out cases for the next evaluation. One focused repair cycle for failed semantic scenarios within the shared section 7 budget; if still failing, report an escalation packet. Commit `test(factory): prevent semantic metadata and approved decision regressions` when changes are justified.

### D. Read-only audit using the improved skills

After skill/test commits, audit `/speaker` and every discovered descendant, not just the previous count of 14. Read related articles/projects only as needed. Use a single metadata inventory from generated output or actual production requests; identify environment, date, commit and evidence coverage. Do not conflate branch changes with live deployment. Validate against original source material and prior approved decisions.

For each page record exact current HTML title (including suffix), H1, canonical, author attribution, meta description, social metadata, page type, primary/secondary intent, viewing hook, event identity, video/slide availability, relevant relationships, current strengths and specific recommended title/description/social values (or RETAIN). Explain what information changes, reader benefit, brand trade-off, confidence, effort, acceptance criteria, evidence and how to measure impact. Respect the Vienna title and retain the current description in production; provide description alternatives only in the report. No production modifications in this stage.

Where useful, evaluate candidate metadata using the same internal rubric: search intent 25%, differentiation 20%, viewing motivation 20%, brand authority 15%, accuracy 10%, clarity 10%. Accuracy and approved-decision compliance are hard gates. Scores are qualitative and optional for straightforward retain decisions; do not invent search demand or forecast rankings. Prioritise recommendations by reader value, discovery/viewing opportunity, confidence and cost.

Assess search, video, conference, social and external publisher discovery. Use authorised available Search Console and GA4 data; if unavailable, specify a measurement plan instead. Define baseline/post comparison windows and page/query segments; measure non-branded/branded impressions and clicks, CTR, qualified site visits, video starts/meaningful playback if instrumented, publisher views only where available, slide exploration/downloads and speaker enquiries. Distinguish site player interactions from actual video views; consent and seasonality can limit comparisons. No guaranteed lift or causal claim from simple before/after comparisons.

Write a tracked audit report (suggested `docs/audits/YYYY-MM-DD-speaking-discovery-and-brand-audit.md`) with root cause, exact path map, corrected Vienna evidence, skill changes, evaluation results, page inventory, ranked recommendations, retained decisions, measurement plan and limitations. Commit `docs(audit): assess speaking discovery and brand opportunities`.

### E. Provisional benchmark and candidate handoff

Prepare the iteration entry in the existing tracked token benchmark before outcome verification so the auditor can check its integrity. Append once per iteration with a stable iteration ID; update this same entry after the loop rather than double counting. Record actual date, task, model/effort, baseline and final SHA, incremental usage boundary, input/cached/output/reasoning/total tokens where exposed, tool calls, elapsed time, failed attempts, test outcomes, editorial acceptance, audit coverage and measurement source. Account for cached and reasoning tokens according to provider semantics; do not double count. Capture per-model usage if applicable. Do not count previous session consumption again. Mark missing telemetry unavailable and disclose whether the benchmark commit/final response is outside the measurement boundary. If cost can be estimated from applicable published rates, label it estimated, not a subscription charge. Commit the provisional entry if needed for the candidate audit; label it provisional and identify its cut-off. Finalise it in section 7.

Freeze the candidate HEAD and record the path map, validation commands and artefact references. Proceed to the controlling independent audit and repair loop below. No further production implementation outside the approved correction.

## 7. Controlling execution → outcome audit → repair loop

This section governs the merged workflow. The discovery audit (section 6D) is a product opportunity assessment. The outcome audit is an acceptance review of the entire delivered iteration, including the discovery audit itself. They are different deliverables. Do not use a favourable discovery score as a completion gate.

### 7.1 Freeze acceptance before implementation

Record the original iteration baseline SHA, pre-existing owner working-tree changes, acceptance contract version and exact approved decisions. Freeze the following mandatory gate IDs and relevant expected output before changing skills. Record actual baseline evidence where available. Do not later lower a threshold, alter a fixture's intended expectation, remove a mandatory test, or redefine scope to turn a failure into a pass.

| Gate | Mandatory acceptance evidence |
|---|---|
| G01 Scope/history | Same existing feature branch, original HEAD preserved in history, owner edits preserved, no unauthorised product mutations, coherent commits |
| G02 Approved title | Actual generated/rendered Vienna HTML title exactly matches section 2, without suffix |
| G03 Protected output | Original H1, event, canonical, description, social fields, attribution, slides/recording/downloads/analytics and relevant unrelated metadata preserved; verify shared component effects |
| G04 Skill integration | Targeted SEO/editorial/speaker/factory guidance addresses verified causes; tracked, discoverable, no contradictory rules or unnecessary duplication; outcome auditor and references routed correctly |
| G05 Regression tests | All applicable deterministic tests pass, real production rendering path exercised, known rejected titles and unwanted suffix fail guards, correct title passes; existing relevant regression/build checks pass |
| G06 Semantic evaluation | Eight required cases evaluated with at least 7/8 satisfactory, all trust/approval gates pass, plus two genuinely held-out cases satisfactory; actual outputs and evidence recorded |
| G07 Discovery audit | Every discovered appearance and hub covered; exact current and proposed fields or RETAIN, evidence, intent/viewing/brand rationale, effort/trade-offs, acceptance and measurement plan; no unapproved recommendations implemented |
| G08 Evidence integrity | Claims match actual commands, exit codes, revision, source material and observed artefacts; no fabricated analytics or capability gains; deployment/local boundaries clear |
| G09 Usage integrity | One tracked benchmark entry per iteration, actual available model/usage, non-overlapping implementation/repair/audit boundaries, missing data explicitly unavailable; no invented measurements |
| G10 Final integrity | Final diff matches scope, no unrelated staged changes or secrets, outcome report includes all round verdicts and evidence, accepted candidate SHA and final evidence-only changes reconciled |

Required but unavailable implementation evidence (e.g. actual generated HTML or required regression tests) is BLOCKED. Unavailable optional Search Console/GA4, deployment access, model replay or runtime telemetry does not block acceptance if the contract's disclosure and measurement-plan requirements are met. Do not claim those outcomes verified. An evidence-supported local PASS is not a claim of deployment or growth. If an applicable gate cannot be executed safely, mark it BLOCKED rather than waive it.

### 7.2 Initial outcome audit (round 0)

After sections 6A–E, invoke the installed `factory-outcome-audit` skill with the frozen contract, original baseline, candidate HEAD and protected owner changes. Load its SEO reference and report template. Prefer a fresh auditor context or separately authorised agent if available; do not automatically create paid sessions. If using the same Codex context, separate the audit pass, reconstruct evidence without treating the implementation report as fact and label the independence limitation as self-review. A different role alone is not proof of independent model evaluation.

The auditor stays read-only: no product, skill or test edits, no commit changes and no fixing findings during verification. It may write the authorised outcome report/evidence (and the orchestrator may commit it). Use deterministic checks before subjective review. Inspect full diff from the original baseline plus the incremental diff; re-run required checks independently. Record the candidate SHA and actual evidence for each G01–G10 gate. At candidate time G10 covers all available evidence; final evidence-only reconciliation is checked in section 7.5. Verdict: PASS, REJECT or BLOCKED using the skill's rules. Optional opportunities never force another round.

### 7.3 Correct only confirmed, authorised failures

If PASS, stop repair and proceed to finalisation. If REJECT, create a compact repair packet for each confirmed mandatory failure: finding ID and gate ID, audited SHA, expected/observed, evidence and reproduction command, exact affected paths, smallest permitted correction, protected fields, acceptance test and verification method. The auditor proposes; the implementation phase makes the correction. Group closely related failures into a coherent repair round and independently commit each coherent change (`fix(factory): ...`, `fix(speaker): ...` or `docs(audit): ...` as appropriate). Never stage unrelated owner files.

Authorised repairs: the exact Vienna title/necessary narrowly scoped implementation, relevant tracked skill/rule/routing gaps, acceptance checks, and incorrect/incomplete audit evidence or recommendations in reports. Unauthorised: rewriting other presentation titles/descriptions, changing Vienna's description or social title (except technically necessary preservation), URL migrations, adding product features, weakening gates, or implementing discovery audit opportunities. If a necessary fix exceeds scope, stop that repair and provide a bounded escalation packet for owner review. Preserve the last working state without destructive Git operations.

If BLOCKED, make at most one targeted non-destructive evidence recovery attempt for the specific missing proof (count any repeated implementation work within the shared budget). If the mandatory evidence remains unavailable, stop with BLOCKED. Do not invent evidence or modify the implementation merely to avoid a blocked result. A confirmed mandatory failure remains REJECT even when other gates are blocked.

### 7.4 Re-audit and termination

After each repair round, freeze the new candidate HEAD. Invoke the auditor again against the **original iteration baseline** and the latest candidate, with the prior findings and repair commits. Verify repaired gates, all affected regression checks, and previously passed gates that the repair could invalidate. Before accepting, verify the full applicable gate matrix for this revision; reuse prior proof only where input/revision equivalence is demonstrated. Rebuild/regenerate changed outputs when required. Do not accept a stale report or test result from a different revision.

Maximum: initial audit plus two corrective rounds/re-audits, with the shared budget in section 4 (if initial execution consumed repair rounds, fewer remain). No repeated speculative retries, model switches without authorisation, scope expansion or subjective score chasing. Stop immediately at PASS; stop at REJECT/BLOCKED if the budget is exhausted, a repair is outside scope, evidence remains unavailable, or further progress needs owner/model escalation. Report unresolved mandatory gates rather than claiming completion. A later explicitly authorised iteration may use the bounded escalation packet to continue on this branch.

### 7.5 Finalisation and evidence integrity

Maintain one append-only round history within the outcome report (suggested `docs/audits/YYYY-MM-DD-seo-factory-outcome-audit.md`), recording each audited SHA, verdict, gates, repair packets, correction commits and re-audit results. Keep historical reports unchanged. Use the existing report template and documentation conventions. Capture final available usage by phase: initial execution, deterministic validation, discovery audit, outcome audit(s), repairs and reporting. Record actual model/effort, telemetry boundary, unavailable fields, retry counts, gate coverage and independent versus self-review status. Distinguish incremental and cumulative counts; no overlapping session totals. Finalise the same benchmark entry, even if REJECT/BLOCKED, with the verdict and outstanding issues.

Commit authorised evidence-only report and benchmark changes independently. To avoid an endless report-SHA loop, identify the audited candidate SHA separately from final report/benchmark commit SHAs. Verify `git diff <audited-candidate>..<final-head>` contains only the authorised evidence documents/benchmark, review their truthfulness, and check status and staged paths. Record final evidence-only reconciliation in the final response; no requirement to recursively commit a report of its own commit. If any non-evidence change occurs, it invalidates the verdict and must be re-audited within the remaining budget. Capture the telemetry cut-off as late as practical and disclose final commit/response overhead outside it. Final verdict applies to the accepted candidate plus verified evidence-only changes, not any later mutation.

## 8. Definition of done and final report

PASS requires all applicable G01–G10 gates to be verified and passed, with no unresolved mandatory defect. A REJECT or BLOCKED handoff is an honest incomplete outcome, not a successful implementation. Return: branch, original baseline, candidate and final HEAD; root cause (observed vs hypothesis); exact Vienna output; changed paths and sequential commits; mandatory gate matrix/coverage; round history and repairs; evaluation cases/results and evidence; discovery audit's highest-value later recommendations; actual measured incremental usage by available phase/model; report and benchmark paths; limitations, independence status and escalation if needed. Never equate this acceptance with actual Google ranking, watch-time or hiring improvement.

The desired outcome is more effective decisions, fewer owner corrections and lower cost per verified outcome—not shorter titles, more commits or higher subjective SEO scores.
