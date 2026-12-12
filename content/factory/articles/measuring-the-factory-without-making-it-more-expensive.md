---
title: "Measuring the factory without making it more expensive"
description: "I am moving routine measurement into deterministic tooling and keeping shared model usage distinct from exclusive charges."
summary: "Move routine measurement outside the reasoning loop."
date: "2026-12-05"
author: "Eduardo Aparicio Cardenes"
tags: []
image: "/images/blog/software-factory/deterministic-capture.webp"
imageAlt: "Prompt lifecycle events feed a deterministic collector and a private record, followed by an allowlisted public projection."
---

## Why collection belongs outside the model

If the purpose of the Software Factory is to make engineering more efficient, the way I measure that efficiency should not become another expensive engineering activity.

The initial measurement workflow gave me access to useful token counters and a historical dashboard. It also exposed a limitation: having a way to register an execution is not the same as having an execution that is automatically measured.

The direction I am taking is to move routine collection outside the model's reasoning loop. A deterministic collector should use the execution evidence available from the runtime, preserve the relationship between a prompt and its delegated work, and retain the original measurement boundaries.

## Where the accounting boundary sits

The current implementation has an importer and a private collector with deterministic tests. The offline report can show a primary stream and a reviewer stream separately. For the showcase follow-up, I could inspect each counter, but I could not establish whether they could be added. That distinction matters more than getting one number on the page.

There is an important distinction here. A model request can be associated with several skills or tools, but that does not mean the whole request should be counted against each of them. The accounting needs to preserve the shared relationship without counting the same consumption multiple times.

The same principle applies when the runtime does not expose a measurement. An unknown value is not a zero, and a functioning importer is not proof that every execution is automatically captured.

## What still needs verification

The tests establish the collector’s behaviour with controlled inputs. Ordinary-prompt capture across runtime configurations, complete delegated accounting and coverage for historical prices still need verification.

My goal is to build a measurement capability that becomes cheaper to operate as it matures, while giving me enough evidence to make better engineering decisions. Whether the factory achieves that goal is something the subsequent executions will need to demonstrate.

[Review the Software Factory engineering evidence](/projects/software-factory#evidence-title)

## Related lesson

[The hidden cost of a long AI conversation](/projects/software-factory/learning/the-hidden-cost-of-a-long-ai-conversation)
