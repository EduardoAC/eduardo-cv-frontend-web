---
title: "Cutting the Factory's telemetry token cost"
description: "How I reduced the prompt tokens the Software Factory spent on its own telemetry from 8.7% of all usage to a few dozen tokens per request, while measuring every request in more detail."
summary: "Take telemetry out of the prompt, then attribute every request without spending tokens on it."
date: "2026-12-20"
author: "Eduardo Aparicio Cardenes"
tags: []
image: "/images/blog/software-factory/execution-telemetry-plan.webp"
imageAlt: "Stop hooks call the telemetry package, which stores per-request facts and publishes only an aggregate export to the analytics page."
---

## The Factory was paying to watch itself

Over eight days, 1,083 prompts and 158 workflows, the Software Factory's coding agents spent 89.5 million prompt tokens measuring their own token use. That was 8.7% of everything they consumed, and it bought no feature, fix or answer.

The cause was ordinary. My Software Factory asked the model to close every task with a usage report. To write it, the model ran telemetry commands, read the results back and summed the figures itself. Each of those results then stayed in context and was re-read on every later request.

This is how I optimised the Factory's token usage by taking that work out of the prompt entirely. Telemetry now costs a few dozen tokens per request, and it measures each request in more detail than before.

## Finding the waste

I started with a plain audit of the Factory’s telemetry: what it produced, where, and at what cost. The first pass looked at compute and money, and found almost nothing. Everything was local, in a SQLite ledger and some JSONL files, with no vendor bill.

The real cost was elsewhere: tokens spent by the model *on* telemetry. A second audit found three sources:

- **Telemetry commands run by the model:** 18 calls across 5 ordinary prompts.
- **Carried context:** every telemetry result stayed in the context window and was re-read as a cache read on each later request.
- **Always-loaded instructions:** 177 tokens per request telling the model how to report usage, and a 54.8 KB README it read to do so.

The first estimate was 28,393 tokens per prompt. Once I could measure carried context properly, the same five prompts came to 36,129 per prompt, because the first estimator never counted the re-reads.

## What I was aiming for

I didn’t want to drop telemetry. I wanted it to cost the model nothing and still show exactly where every token goes. My Software Factory publishes analytics on how its agents work, so measurement isn’t optional. The question was where it should run.

I set five targets:

1. **Zero model work.** Capture, totals and reports run in code, outside the model’s context. The model spends tokens only on the task.
2. **The right granularity.** A prompt total can’t tell me which agent, skill or tool is expensive. I wanted every request attributed through workflow, prompt, phase, agent, skill and tool.
3. **Numbers I can trust.** Totals have to match the ledger to the token, and anything estimated has to say so, with its error.
4. **Reusable beyond this site.** A project-neutral package, with facts stored by measure, so duration, money and outcomes can follow tokens later.
5. **Cheap to build.** The build itself shouldn’t repeat the waste: small contexts, mechanical checks and independent reviews.

## The fix: take telemetry out of the model

The principle is simple. Anything deterministic belongs in code that runs outside the model. The model should spend tokens only on work that needs judgment.

The agent tools already had the right place for this: Stop hooks, which run after each reply and outside the model’s context. I made three changes:

1. **The hook writes the summary.** At Stop, the hook copies the prompt’s token totals from the ledger into a small private file. The model never sees it, and the figures match the ledger by construction.
2. **The model stops reporting.** The instruction became “token usage is recorded by the Stop hook; report it only if the owner asks”. When I do ask, the model quotes the file instead of recomputing.
3. **The instructions got shorter.** The always-loaded lines dropped from 177 tokens per request to about 47. The 54.8 KB README was replaced by a reference of under 1 KB.

With that, the model’s telemetry work dropped to zero. What remained was a few dozen instruction tokens per request.

## The plan

Three structural decisions turned a closeout fix into a system that measures every request for free.

![Stop hooks call aiet capture; the package indexes transcripts into its own store, reads the host ledger read-only, and the public projection reads only the aggregate export.](/images/blog/software-factory/execution-telemetry-plan.webp)

- **Hooks, not the model, capture usage.** Claude Code’s Stop hook runs asynchronously and Codex’s hands off to a detached process, so capture adds no tokens and almost no wait: 58 ms on the largest transcript.
- **A package with a hard boundary.** `ai-execution-telemetry` owns its parsing, attribution and database. The repo reaches it only through its CLI, and it reads the existing ledger read-only, to prove its totals match. A check script fails any import from outside the package or any mention of this site, so the package stays reusable in other projects.
- **The public site reads only an export.** `aiet export --profile public` writes aggregates and a manifest, with no paths, prompt text or tool arguments. The site’s analytics are built from that alone.

The delivery was planned the same way: steps ordered so the biggest saving shipped first, before any of the detailed attribution existed.

## More detail at no cost to the model

Removing telemetry from the model didn’t mean losing detail. A package, `ai-execution-telemetry`, now attributes every model request to the work that caused it. It runs entirely in hooks.

![The execution tree runs from workflow through prompt, phase, agent, skill and tool to the model request, whose native counters split exactly into tool results, instructions, cache rebuilds, compaction and a shared remainder.](/images/blog/software-factory/execution-telemetry-tree.webp)

The API reports native counters for each request: uncached input, cache writes, cache reads, output and, where available, reasoning. The package tracks what was in the context window when each request ran. It then splits the request’s counters across those parts: each tool result, the instruction files, and buckets for cache rebuilds, compactions and anything unexplained.

Two rules keep the numbers honest:

- **Totals are exact.** Prompt ca6b99af totals 2,258,034 tokens across 23 requests, and the package matches the ledger to the token. So do all 127 Claude Code prompts and all 25 Codex prompts in the ledger, on every token class.
- **Estimates say so.** Splitting a request between its parts is an estimate, and the package reports how good it is. For Claude Code, the median error is about 8% and the 90th percentile about 24%. Codex started far worse, at a 90th percentile of 91%. Measuring its messages and tool results the way Codex actually sends them brought that down to 51%. Its figures stay labelled low-confidence until they reach 30%. The unexplained bucket stays small: at most 4.4% of any Claude Code prompt in the backfill.

Facts are stored by measure, not as fixed columns. Adding duration, money or tool outcomes later means new rows, not a new schema.

## What the history shows

I backfilled every retained transcript and measured what telemetry cost before the change. From 12 to 20 December 2026, it took **89.5 million of 1.03 billion tokens (8.7%)**. Weighted by price, that’s 12.0 million input-equivalent tokens. Producing it took the model 797 tool calls across 6,473 requests.

Every level of the execution tree paid for it:

| Level | Before the change (12–20 Dec 2026) | Now |
| --- | --- | --- |
| Workflow | All 158 workflows paid telemetry overhead: 78.7M tokens in main workflows, 9.8M in subagent workflows | Captured by hooks; no workflow pays for capture |
| Prompt | 1,083 prompts, 8.7% of all tokens. Most paid only the instruction lines (median 126 tokens); closeout prompts paid hundreds of thousands | Instruction lines only, about 47 tokens per request |
| Agent | Main agents 78.2M tokens; subagents and reviewers 10.4M | No agent makes telemetry calls |
| Tool | Codex `exec` 56.2M; Claude Code `Bash` 32.6M; instruction lines 0.74M | 0 telemetry tool calls by design (see the gate below); instruction lines about 73% smaller |
| Client | Claude Code 9.9% of its tokens (113 prompts); Codex 8.1% (970 prompts) | Both captured by hooks |
| Skill | 149 skill nodes detected: 33.2M tokens to load and carry, 8.1M of them telemetry | Skill loads detected from project-configured signals |
| Phase | 79 closeout phases, 5.98M tokens | Phases derived from configured markers |

It was mostly cache reads: 87.9 million of the 89.5 million. Each telemetry result stayed in context and was re-read on every later request. That’s why attributing the *carry*, not only the call, mattered so much.

Those figures cover 7.6 days. At the same pace, that’s roughly 350 million tokens a month (about 47 million input-equivalent) no longer spent on bookkeeping. The 797 avoided tool calls are also 797 model turns that each re-read the whole context.

Two notes on method. Input-equivalent uses Anthropic’s list-price ratios for both clients, so the Codex figures are approximate. The fourteen prompts since the change are excluded from these figures. Nine of them were spent building this package and ran telemetry on purpose, so the gate skips them too. The proof on ordinary work is the gate I run after five ordinary prompts.

## The trend since the change

The [analytics page](/projects/software-factory/analytics) publishes the share of tokens each day spent on telemetry, from the same export. The step is 20 December, and the export has days but no time of day, so that day mixes prompts from before and after it. There is no full day after the change yet.

| Client | Before the step | Step day (20 Dec) |
| --- | --- | --- |
| Claude Code | 10.2% of tokens on 19 Dec (69 prompts); median prompt 11.6% | 6.4% (58 prompts); median prompt 7.3% |
| Codex | 8.6% of tokens, 12–19 Dec (913 prompts); median prompt 0.21% | 2.8% (57 prompts); median prompt 0.26% |

The share fell for both clients on the step day. The Codex median prompt barely moved because it hardly paid for telemetry before either, so the drop comes from the few heavy prompts. Over the whole dataset, telemetry is 8.1% of all attributed tokens (99.8 million of 1.23 billion), and that still includes the days before the change. I’ll read the real effect once a few full days have gone by.

## Results

Telemetry overhead fell from about 36,000 input-equivalent tokens per prompt to an estimated 50–150, a reduction of more than 99.5%. Detail went up at the same time.

| Measure | Before | After |
| --- | --- | --- |
| Telemetry overhead per prompt | 36,129 input-equivalent tokens | About 50–150 (estimate; instruction lines only) |
| Telemetry calls by the model | 18 across 5 prompts | 0 by design; the gate still found 18 across the latest 5 (see above) |
| Always-loaded telemetry instructions | 177 tokens per request | About 47 tokens per request |
| What can be attributed | Prompt totals | Workflow, prompt, phase, agent, skill, tool, model request |
| Agreement with the ledger | Not checked | 127 of 127 Claude Code prompts and 25 of 25 Codex prompts, exact on every token class |
| Stop hook time, largest transcript (15.6 MB) | Not measured | 58 ms incremental; full re-index about 350 ms |

The “after” overhead is an estimate: about 47 instruction tokens over the roughly 11 requests of a typical prompt, mostly cache reads. The proof is a gate I run in my own terminal after five ordinary prompts, so checking it costs the model nothing. I have run it once on the latest five ordinary prompts, and it failed: they made 18 telemetry calls between them, with some telemetry output and uncached tokens, where the limit is none. The two most recent made no telemetry calls at all, but five prompts need to pass before I replace the estimate with a measured figure. The gate does measure the instruction lines: 47 tokens per request.

The new detail also surfaced a cost I hadn’t seen. **2.56 million tokens** went to cache rebuilds after sessions sat idle past the one-hour cache lifetime. Resuming an idle session means paying to rewrite its whole context, so I now start fresh sessions from a short handoff file instead.

## How it was built

The build itself followed the same rule as the package: keep each agent’s context small.

The work ran as four implementation sessions, each in a fresh session that started from a 2 KB architecture file and a 1 KB handoff. Each session ran its steps without stopping, committed after every step, and stopped at a review point. The heavy design and engine sessions used Opus at high effort.

After each session, a separate read-only session reviewed the commits against the plan. Its only output was a list of corrections, which the next session applied first. A reviewer that didn’t write the code caught real problems:

- **Storage that wasn’t linear.** One table stored a row per request per context segment, which the plan forbade. The fix was an additive migration, not an edit to the locked one.
- **Repo scripts opening the package’s database directly.** They now go through the CLI.
- **Measures counted twice.** Cache-write TTL parts, reasoning and the price-weighted total could all be summed on top of their parent. Every measure now declares a role (base, subset or derived), and totals sum base measures only.
- **A Codex bug that wasn’t one.** One session reported 291,536 unrecorded cache-write tokens. The review checked all 4,733 usage records and found none.
- **A broken measurement.** Trimming an instruction line stopped the tagging pattern from matching it, so the instruction cost was undercounted.

A mechanical check backed all of this. `npm run ai-execution-telemetry:check` enforces the package’s rules: no imports from outside, no host names, numbered and locked migrations, versioned schemas, and size limits on the files every session reads. On success it prints one line, so passing checks cost the agent almost nothing to read.

## Lessons and what’s next

Four lessons carry over to any agent setup:

1. **Every token the model spends on bookkeeping is a token not spent on the task.** If code can compute it, code should, in a hook outside the model’s context.
2. **A tool call’s real cost is its carried context.** A small result is re-read on every later request, so it can cost ten times its own size. Count the carry, or the estimate will be wrong.
3. **Measure before trusting the measurement.** The old estimator missed about a fifth of the real cost, which was 27% higher than it reported. A cache-write “bug” turned out not to exist. Exact reconciliation with an independent ledger is what made the numbers trustworthy.
4. **Fresh sessions beat long ones.** Small starting context, a written handoff and no idle resumes saved more than any single optimisation.

The package, `ai-execution-telemetry`, is project-neutral, so it can be used in any repo. Its data model stores facts by measure, so tokens are only the first measure. Duration, money, tool outcomes and retries can join the same tree without a schema redesign. A Rust port can be checked against the same fixtures.

One small step is still open: deleting the last instruction line would take telemetry to zero model tokens. The cost is that I couldn’t ask the agent “how many tokens did that use?” any more. For now I’m keeping it.

## Related lesson

[Measuring the factory without making it more expensive](/projects/software-factory/learning/measuring-the-factory-without-making-it-more-expensive)
