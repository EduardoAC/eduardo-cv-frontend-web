---
title: "If the Customer Doesn't Need It, Remove It: Blocking Work and Web Performance"
seoTitle: "Remove Blocking Work for Web Performance in SPAs"
description: "Feature flag checks made every customer in Brazil wait up to 15 seconds to pay. A web performance lesson on removing blocking work and keeping the safety net."
date: "2027-01-17"
author: "Eduardo Aparicio Cardenes"
tags: ["Web Performance", "Critical Path", "Feature Flags", "Single-Page Applications", "Player Cashier"]
topic: "Web Performance, Reliability and Edge Security"
topicSlug: "web-performance-reliability-security"
series: "The Critical Path"
seriesOrder: 2
image: "/images/blog/remove-blocking-work-for-critical-path-in-spas-web-performance/hero-if-the-customer-doesnt-need-it-remove-it.webp"
imageAlt: "If the customer doesn't need it, remove it. Eduardo stands beside a payment window that is stuck on the feature flags step. Two startup timelines of the Player Cashier in Brazil: before, every customer waits up to 15 seconds for the feature flags before the page can be composed; after, the flags are checked at payment, off the path, and the cashier is ready sooner."
---

Think about the last time you waited for a page to load. What was it waiting for?

Most of the time, we never find out. We see a spinner or a loading skeleton and assume the page is doing something important. And most of the time, it is. But is it doing something **you** need, right now, before you can do what you came to do?

In the first article, [The Critical Path Principles for Web Performance](/blog/critical-path-principles-for-web-performance) of this series, I shared the story of how the Player Cashier took up to 16.8 seconds at the 90th percentile to be ready in Brazil, and how understanding our customer reality led us to three critical path principles without compromising delivery to the other markets, as a reminder our principles are:

1. **If the customer doesn't need it, remove it.**
2. **If the customer needs it, move it earlier.**
3. **If it doesn't need to happen at runtime, move it out of runtime.**

In this article, I'd like to go deeper into the first one. It sounds like the most obvious of the three, and in some ways it is. But it was also the hardest conversation to have, because every step we wanted to remove was there for a good reason.

## Why start with removing?

The other two principles change **when** and **where** we pay a cost. Moving a request earlier still makes the request. Moving work out of runtime still does the work, only somewhere else.

Removing is the only principle that makes the cost disappear.

In most cases, it is also the cheapest one to apply. There's no new infrastructure, no build pipeline and no change in architecture. Quite often, it's a few lines of code.

So why don't we do it more often?

Because nobody adds a step to the critical path by accident. Each one has an owner, a reason and, quite often, an incident behind it. Removing it means somebody has to say: *'We don't need this here anymore'*, and accept the consequences if they are wrong.

Over time in any codebase, complexity and tech debt will grow making common to find these scenarios over time and life cycle of any project, particularly in the era of AI where code is produce at an staggering rate.

## What does the customer actually need?

Before removing anything, we need to put ourselves in the customer shoes and understand what the customer journey in depth so we can have a clear definition of what "need" means.

When a customer opens the Player Cashier, they have already decided to make a deposit. **What they need is a form they can use,** but to it might be other constrains like eligibility, the new A/B experiment for color buttons, user previous saved cards, etc. 

Everything, we run at startup is still important:
- Analytics tell us how customers use the product
- Experiments help us decide what to build next
- Safety checks protect customers when something goes wrong.

Removing a step from the critical path doesn't mean removing what it does. It means finding a different path for it, one where the customer doesn't have to wait.

And the only way to find that path is the same loop I described in the first article: **measure, understand, build, repeat.** We measured what the customer was waiting for, we understood why each step was there, and only then did we decide where it should run.

So the question I started asking myself about every step in the initialisation sequence was slightly different from *'Do we need this?'*:

**Why does the customer need to wait for this when it isn't helping them make a payment?**

That question changes the conversation. We are no longer arguing about whether something has value. It does. We are asking whether it should block the customer, or whether it can do its job somewhere else.

## The step nobody questioned

If you look back at [the initialisation sequence from the first article](/blog/critical-path-principles-for-web-performance#what-does-the-application-need-to-do-before-the-customer-can-use-it), phase three waited for three things in parallel: 
- the customer data from our APIs
- the translations from the CDN / s3 origin
- the feature flags from LaunchDarkly.

![The Player Cashier startup as eight numbered steps across five lanes, with every step faded except the feature flags from LaunchDarkly in phase three and the cashier waiting for all three requests. A note beside the flags reads: every customer waited for the flags, up to 15 seconds in Brazil. The diagram is illustrative, not to scale. image-narrow](/images/blog/remove-blocking-work-for-critical-path-in-spas-web-performance/remove-it-feature-flags-in-startup.webp)

_Figure 1: The feature flags in the initialisation sequence of the Player Cashier._

As mentioned before in payments, we use kill switches behind feature flags to disable payment options during provider outages. That gave us safety, but it came with a cost: we needed those checks to complete before the customer could continue.

As the diagram shows, the feature flags were part of phase three, and in Brazil, resolving them took up to 15 seconds. Additionally, Brazil had a single payment option, with multiple payment providers as a fallback.

However, we needed to consider this kill switches safety net only was relevant in very extreme circumstances, and in many cases we could keep providing service even if a provider outage appears by routing traffic to other providers.

Next to them sat our experiments, which also depended on a third-party SDK to decide which variant each customer would see, but they had a downside at the time even internal we were routing the traffic through Europe at the time slowing down the API response.

Both made sense. Both had been approved in a pull request. And because phase three ran its requests in parallel, they didn't look like a problem on their own.

But remember: **a group of parallel requests takes as long as its slowest member.**

Most of the time, the flags answered in a fraction of a second. But for as long as they took, every customer waited, including those for whom every payment option was working perfectly.

Consequently, we needed to make a decision: **Do we make customers wait, on every single load, for an exception, or do we trust backend to check for payment availability?**

So, let's dive in the impact analysis of removing such a check.

## What happens if it isn't there?

When you want to remove a step, the most useful question isn't *'Why is it there?'*. Somebody always has a good answer to that one.

The useful question is: **'What happens if it isn't there?'**

For the kill switches in Brazil, the answer depended on our context. We had one payment method for deposits and withdrawals, with three providers behind it. If one provider went down, the payment could still go through another.

So a payment was only blocked if all three providers were down at the same moment. With independent providers, the chance of that is:

**P(all down) = (1 − A)<sup>N</sup>**

A is each provider's availability and N is the number of providers. Our providers' SLAs were at least four nines, 99.99%. Assuming traffic is spread evenly, one provider fails about 1 in every 10,000 payments. Three together fail about 1 in every trillion:

**(1 − 0.9999)<sup>3</sup> = 10<sup>−12</sup>**

That takes us from four nines to twelve nines, 99.9999999999% availability. Brazil handled hundreds of millions of payments a year, so we would expect one blocked payment every few thousand years.

This only holds if the providers fail independently. A shared dependency, like the same bank rails, would break it. Even so, the kill switch guarded against a failure that would almost never happen, and every customer paid for it on every page load.

And even when all provider are doing API request for the payment level would still validate it and stop the payment from going ahead showing the error to the customer of "try again later/something went wrong".

So the customer was still protected. The only thing the runtime check added was telling them a little earlier, in an edge case, at the cost of making every customer wait on every load.

For the experiments, the answer was simpler. We were not running any experiments in Brazil at the time. Every customer there waited for the experiment check, and it always came back with the same answer: nothing to change. We were paying the cost of a safety net that held nothing.

Therefore, we decided to remove those blockers from the critical path initialisation journey for all Brazilian customers allowing us to improve the overall performance.

Let's look closely at what we removed.

## What we removed

At the end of August 2025, we replaced the feature flag and experimentation SDKs in Brazil with local defaults.

- **Feature flags** became local values, shipped with the application. No network call, no waiting.<sup>1</sup>
- **Experiments** became a local mock that always returned the control variant.

The startup sequence kept the same steps, and the flags step still ran. It just finished straight away, because there was nothing left to wait for.

<sup>1</sup> To replace feature flags, we moved to production deployments of feature branches. Each version became its own separate bundle, rather than both versions living in one codebase behind a flag. A/B tests then chose which bundle to serve, not which code path to run. I wrote about this in [From release candidates to continuous deployment](/blog/from-release-candidates-to-continuous-deployment-player-cashier-journey).

The startup sequence still had the same steps. The flags step still ran. It just finished immediately, because there was nothing left to wait for.

![Two startup timelines of the Player Cashier, before and after. Before, the cashier runs bootstrap and sync, then waits in phase three for the feature flags, the backend and the translations, with the feature flags taking up to 15 seconds, and only then composes the page and is ready. After, the feature flag block is crossed out and marked as checked at payment, so phase three ends when the backend answers and the cashier is ready earlier. The timelines are illustrative, not to scale. image-narrow](/images/blog/critical-path-principles-frontend-performance/remove-it-feature-flags-before-after.webp)

_Figure 2: Removing the feature flag checks from startup._

**We didn't remove the safety net. We removed waiting for an exception.**

We also retired experiments that had already finished. A finished experiment still leaves a gate in the code, and every gate is one more thing the application must resolve before it knows what to show.

## What did it change?

Removing the flag and experiment wait moved **load time**: the time until the Player Cashier was ready to use.

![A line chart of the weekly 90th percentile time until the Player Cashier was ready in Brazil, on the web, from the week of 7 July 2025 to the week of 27 October 2025. It starts at 16.8 seconds in July 2025, eases to 13.3 seconds by the end of August, where a dashed line marks the release that removed the feature flag and experiment checks, drops to 8.6 seconds in the first week of September in the first major step-change, and stays between about 7 and 8 seconds until the end of October. A shaded band marks the target zone under 3 seconds. image-narrow](/images/blog/remove-blocking-work-for-critical-path-in-spas-web-performance/brazil-weekly-p90-july-to-october-2025.webp)

_Figure 3: The weekly P90 time until the Player Cashier was ready in Brazil, July to October 2025._

During the initial investigation we gather the necessary understanding and start applying this first action as soon as possible. However, additional time required was focus on aligning with business making sure they were onboard first and the rest of the team later as it will change the ways of working moving forward and finally go through QA and validation. Therefore we released the change at the end of August, marked by the dashed line in Figure 3.

In the last week of August, the Player Cashier took 13.3 seconds to be ready at P90. A week later, it took 8.6 seconds, and it stayed between 7 and 8 seconds until the end of October. That's 4.7 seconds, about a third of the wait, from removing a step the customer never needed.

We can't fully explain the slower decline before it, from 16.8 to 13.3 seconds, so we don't credit it to removing the flags.

That last point matters to me. Over the following year, several changes improved the Player Cashier in Brazil, and each one moved a different metric. When we report a result, **we credit each change only for the metric it was meant to move.** Removing the flag wait shortened the path to a usable form. It didn't make the first paint any faster, and I won't claim that it did.

## What did it cost us?

No change on the critical path is free, and I'd be telling you half the story if I didn't mention what we gave up.

- **We lost the instant kill switch in Brazil.** Turning off a payment option there now needs [TBC: a configuration change and a release / another mechanism].
- **We lost experiments in Brazil.** Every customer saw the control variant, so we couldn't test new ideas in our largest market until we found a way to bring them back without blocking startup.
- **Brazil behaved differently from the other markets.** One codebase, one pipeline, but one market with its own rules. That's one more thing every engineer has to remember when they change the startup.

For us, at that point, the trade was worth it. The customers in Brazil were paying for the flags on every single load, while the payment-level validation still protected them in the rare cases the kill switch was meant for.

And removing the wait doesn't have to be the end of the story for the kill switch. Technically, we could eventually hand it over to the third principle: render the payment option twice at build time, once available and once disabled, and compose the right one when we bundle the application. The customer would still see a disabled option in those edge cases, without waiting for anything at runtime. But that's a conversation for a later article in this series.

[Optional, your call: in the December deck, you mention that Brazil started reading remote flags again in late September 2026, with a new wait of up to 10 seconds. It would make a strong, honest closing for this section ("removing something once doesn't mean it stays removed"), but only if you're comfortable sharing it publicly.]

## How do you find what your customers don't need?

You won't find these steps by looking at your code. Every step looks reasonable in the code. You find them by looking at the path from the customer's point of view.

This is what worked for us:

1. **Write down every step the application waits for before the customer can use the page.** Not every request, only the ones something waits for.
2. **For each step, write down who needs it and when.** Does the customer need it before they can act, or does the business need it at some point during the session?
3. **Ask what happens if it isn't there.** Is there another place in the system that already covers it, like the backend validating a payment?
4. **Look at the tail, not the median.** A step that answers in 100 milliseconds for most customers and 15 seconds for some is one of the most expensive steps on your path, and the median will hide it from you.
5. **Look outside your own systems.** Third-party SDKs for flags, experiments, analytics or consent often sit on the critical path, and you don't control their latency.

The steps you find usually fall into one of three groups:

- **Not needed at all.** Remove them.
- **Needed, but not before the customer can act.** Stop waiting for them. Let them run alongside, or move them to the moment they matter.
- **Needed before the customer can act.** Keep them, and look at the next two principles.

## Try it with your own application

Here's a small exercise. Open the network panel in your browser, throttle it to a slow connection and load one of your most important pages. Then look at every request that finishes before the page becomes usable.

For each one, ask:

- Does the customer need this before they can do what they came to do?
- What would happen if it wasn't there?
- Is it ours, or does it depend on somebody else's server?

I'd be curious to know how many you can cross out.

## Final thought

Looking back, removing the flag wait wasn't a technical challenge. The code change was small. The difficult part was agreeing that a safety mechanism, built for a good reason, didn't need to block every customer to keep them safe.

**The fastest step on the critical path is the one that doesn't run.**

But not everything can be removed. The customer's balance and their bank accounts aren't optional: without them, there's no payment. In the next article, I'll look at the second principle. If the customer needs it, how early can we start it?

*This article is part of a series based on [the talk I gave at React Alicante](/speaker/optimising-payment-frontend-critical-path-from-16s-to-under-3s), where you can also watch the recording and explore the slides.*
