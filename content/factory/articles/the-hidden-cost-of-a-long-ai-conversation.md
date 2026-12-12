---
title: "The hidden cost of a long AI conversation"
description: "A short response can still require substantial context. I look at what two prompt windows reveal about repeated input."
summary: "Understanding repeated context processing."
date: "2026-12-05"
author: "Eduardo Aparicio Cardenes"
tags: []
image: "/images/blog/software-factory/context-growth.webp"
imageAlt: "Successive requests reprocess a growing context while generating short outputs."
---

## What each request processes

One of the assumptions I wanted to challenge when building the Software Factory was that a shorter answer meant a cheaper task.

As I began measuring the executions, I found that the amount of context processed by the model was often considerably larger than the amount of content it generated. A review could produce a fairly short result while repeatedly processing a substantial amount of input.

## Two measured prompt windows

In the reissued showcase prompt, the primary stream processed {{evidence:reissued.input}} input tokens over {{evidence:reissued.responses}} responses and produced {{evidence:reissued.output}} output tokens. The later showcase follow-up processed {{evidence:followup.input}} input tokens over {{evidence:followup.responses}} responses. Its first response took {{evidence:followup.firstInput}} input tokens and its peak reached {{evidence:followup.peakInput}}. These totals include cached input. The follow-up reached a higher peak even though it processed less input overall.

## Give reviewers enough context

This changed the question I was asking. Instead of focusing only on which model to use, I started looking at the information each agent needed to perform its responsibility. Does a reviewer need the full implementation history, or would the acceptance criteria, the affected changes and the supporting evidence be enough?

The factory now has guidance for progressive skill loading, compact reviewer handoffs and advisory context budgets. The aim is to reduce repeated work without reducing the quality of the review.

The early measurements are useful for identifying where to investigate, but they do not yet establish a saving. Different tasks involve different requirements, and cached input does not necessarily have the same financial cost as uncached input. The next step is to compare equivalent work under the same acceptance criteria.

For me, the interesting part is not simply making a conversation smaller. It is learning how to give each agent enough context to make a good decision, without repeatedly asking it to process information that does not contribute to that decision.

[Review the Software Factory engineering evidence](/projects/software-factory#evidence-title)

## Related lesson

[Measuring the factory without making it more expensive](/projects/software-factory/learning/measuring-the-factory-without-making-it-more-expensive)
