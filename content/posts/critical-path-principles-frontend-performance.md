---
title: "The Critical Path Principles: What Happens Before Your Customer Can Pay?"
seoTitle: "Critical Path Principles for Faster Single-Page Applications"
description: "Why a payment application that worked well in two markets took 16 seconds to be ready in a third, and the three principles we used to rethink its critical path."
date: "2027-01-10"
author: "Eduardo Aparicio Cardenes"
tags: ["Web Performance", "Critical Path", "Frontend Architecture", "Single-Page Applications", "Player Cashier"]
topic: "Web Performance, Reliability and Edge Security"
topicSlug: "web-performance-reliability-security"
image: "/images/blog/critical-path-principles-frontend-performance/hero-critical-path-16-seconds-to-under-3.webp"
imageAlt: "16 seconds to under 3. No rewrite. Eduardo stands beside a payment window that is still loading. A chart of the weekly 90th percentile load time in Brazil falls from 16.8 seconds in July 2025 to 2.4 seconds in July 2026, with SSG fully rolled out on 7 May and API loading moved earlier on 20 May."
---

You've finally decided to pay for something. You press the button, the payment window opens, and you wait.

Five seconds. Ten seconds. Fifteen seconds.

At what point do you start wondering whether something is broken? At what point do you close the window and decide that perhaps you didn't need it that much?

In July 2025, that was the reality for some of our customers in Brazil. We had just finished rolling out our extracted payment experience when we saw a surge of loads exceeding our 10-second performance budget, which raised some concerns that required further exploration. During that time, Sentry traces and our internal monitoring metrics showed that loading times were higher than expected, reaching up to 16.8 seconds at the 90th percentile for the Player Cashier to be ready.

As I am preparing my talk for 26 January 2027 at JS Monthly, where I tackle the third critical principle in depth, I thought it would be valuable to share some of the history behind the principle, as it expands on [the story I told in twelve minutes at React Alicante](/speaker/optimising-payment-frontend-critical-path-from-16s-to-under-3s).

Therefore, I'd like to spend some time reflecting on how I got to the critical path principles, linked to the other content I have written about the Player Cashier on my blog over the past year and a half, because understanding it turned out to be the most valuable part of the work.

Hence, this is the first article, providing the overall introduction as a follow-up to React Alicante and showing how I reached a deeper understanding of web performance in the context of large-scale projects without compromising delivery, which is always a difficult balance to achieve.

## How did we get here?

Let me give you a bit of context first.

Imagine you join a new team with a very ambitious goal: extracting the payment experience from the native applications, Android and iOS, and the website into a separate iframe, to strengthen security, reduce coupling and speed up time to market.

That was me in March 2025.

The application is called Player Cashier, and it's where customers deposit and withdraw their money. Payments used to be part of every product that needed them. Now they would live in a single project, isolated inside an iframe on the web and a WebView in the native applications.

One project. Four channels: web, mobile web, Android and iOS.

There were three good reasons for doing so:

- **Strengthen security:** Payments would live in their own isolated space, away from the third-party scripts like Google Tag Manager, Ads, and everything else running on the page.
- **Decoupling:** The payment experience could evolve without depending on every application that hosts it, as long as we [tested the boundaries between them](/blog/outside-in-testing-strategy-building-confidence-for-continuous-deployment).
- **Speed up time to market:** We could build something once, deliver it to all four channels and, over time, evolve at a faster pace by [moving away from the release candidate cycle of web and native into continuous deployment](/blog/from-release-candidates-to-continuous-deployment-player-cashier-journey).

I still believe it was the right decision. But every architectural decision has a cost, and we were about to discover ours.

When it came to building it, the technical goal was clear, but payments are local, and every market has its own reality: different payment methods, providers and configuration.

So we built market by market. When I joined, the team had already built it for Serbia, which was our smallest market at the time. When we launched, customers started adopting it, the numbers looked healthy, and that gave us the confidence to continue our migration.

Then we moved to Poland, one of our largest markets at the time. More customers, more configuration, more complexity. We launched, we optimised, we learned. There were some early signs, but nothing at the time was telling us to stop.

So we went to Brazil, and that's where everything changed. Same Player Cashier. Same approach. A completely different customer reality.

![Player Cashier delivery journey: average daily opens were 2.0k in Serbia, 9.3k in Poland and 226k in Brazil. Median, P75 and P90 time until ready were 3.6, 6.0 and 9.0 seconds in Serbia; 4.0, 6.9 and 11.9 seconds in Poland; and 5.6, 9.1 and 16.1 seconds in Brazil. image-narrow](/images/blog/critical-path-principles-frontend-performance/player-cashier-delivery-journey.webp)
_Figure 1: Player Cashier latency and scale across different markets._

We saw a surge of customers waiting for the Player Cashier to be ready, exceeding our ten-second performance budget.

## Why are we talking about this?

You might be wondering, *'Eduardo, I don't work in payments, and I don't have customers in Brazil. Why should I care?'*

Because very little of what follows is specific to payments.

Think about the last single-page application you worked on. It probably downloads some JavaScript, works out who the user is, asks for some configuration, checks a few feature flags, loads the translations and then requests the data for the page. Each of those steps was added by somebody, at some point, for a perfectly good reason. When was the last time anybody looked at all of them together?

There's also something particular about the moment when it happens. When a customer opens a payment form, they've already made their decision. We don't need to convince them of anything. The only thing left for us to do is to get out of their way, and that's precisely when we were asking them to wait.

And when an application is slow, it's very tempting to start with the solution. We could move to another framework. We could add server-side rendering. We could make the bundle smaller. Any of those might be the right answer, but how would you know?

That's the reason I wanted to write this series. Building isn't only about choosing the right technology. It's about understanding the reality that technology has to operate in.

## When every dashboard says you are ready

I couldn't help but ask myself one question:

What did we miss?

So we went back to the data, because from the system's point of view, we thought we were ready:

- **CDN:** the cache hit rate was above 99.5%.
- **Assets:** they were immutable and cached.
- **S3:** in the correct region South America to reduce origin latency

On paper, our infrastructure in the player cashier there was very little to complain about, and yet, customers were waiting. When we looked at how people in Brazil were opening the cashier, we found that more than one in four of the web loads we captured in Brazil, 26.4%, came from Android 13 or earlier, many of them older devices with low CPU and low memory.

![Two panels on the customer reality in Brazil. Devices: 26.4% of web loads, more than one in four, ran on Android 13 or earlier, 37.1% on Android 14 or later, 33.2% on iOS and the rest on other systems. Network at the 90th percentile: the round-trip time was 59 milliseconds in Europe and 106 in Brazil, 1.8 times as long, and the time to first byte was 56 to 75 milliseconds in Europe and 190 to 389 in Brazil, at least 2.5 times as long. image-narrow](/images/blog/critical-path-principles-frontend-performance/customer-reality-in-brazil.webp)

_Figure 2: The customer reality in Brazil, by device and network._

However, the customer reality measured in Brazil have shown us was showing us the following signals:
1. Many customers where using older devices with low CPU and low Memory
2. We looked at the network, Round-Trip Time (RTT) was almost twice than Europe and Time To First Byte (TTFB) up to 2.5x slower

There was the moment with those constraints clear, we started looking at the cost of our own architecture.

## What does the application need to do before the customer can use it?

If you've worked on web performance before, you've probably come across the critical rendering path, which describes [the steps the browser takes to convert HTML, CSS and JavaScript into pixels](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Critical_rendering_path). It's an excellent way of understanding what happens before the first render.

However, in a single-page application the first render is quite often a loading skeleton, and nobody has ever completed a payment with a loading skeleton. 😅

Throughout this series, when I talk about the critical path, I mean something slightly wider: **everything that stands between the customer and a page they can actually use**.

What stood in the way between our customers in Brazil and a usable Player Cashier?

When I investigated it, I found that it wasn't a single load. It was four initialisation phases:
1. We **bootstrap** the Player Cashier by rendering the iframe or WebView.
2. We **sync with the parent application** to get the execution context.
3. We **retrieve the data we need** from the APIs, the feature flags and the translations.
4. We **resolve the payment options** by fetching their assets and composing the final payment experience for the customer.

Each phase waits for the one before it, so the customer pays for all of them in sequence.

![The Player Cashier startup as eight numbered steps across five lanes: the parent app, the cashier, the CDN, our APIs and LaunchDarkly, which is external. Phase 1, bootstrap: the parent app opens the iframe or WebView, index.html arrives from the CDN, then main-{hash}.js and css-{hash}.css load in parallel. Phase 2, sync: the cashier asks the parent app for its settings and waits for the session, market, language and currency. Phase 3, retrieve: the feature flags from LaunchDarkly, the customer data from our APIs and the translations from the CDN load in parallel, and the cashier waits for all three. Phase 4, resolve and compose: the cashier sets up and chooses the payment options, loads the form wrapper and every payment option in parallel, waits for all of them and composes the page. Only then is it ready. One line marks the critical path through the slowest step of each group. The diagram is illustrative, not to scale. image-narrow](/images/blog/critical-path-principles-frontend-performance/critical-path-initialisation-sequence.webp)

_Figure 3: The initialisation sequence of the Player Cashier._

Look at any of those steps on its own in a pull request and you would probably approve it:

- The iframe needs its context because we isolated it from the page.
- The flags are there because payment providers have outages.
- The options are resolved at the end because they depend on everything that came before.

The problem wasn't any individual step. It was **the compounded effect of processing time and network latency across the whole critical path**.

Even in the simplest case, where each phase costs a single round trip:

- With a round trip of 20 milliseconds, the customer waits at least 80 milliseconds.
- With a round trip of 100 milliseconds, they wait at least 400 milliseconds for exactly the same code.

In reality, each phase costs several round trips, and an older phone still has to process every response. Running requests in parallel helps, but only up to a point, because a group of parallel requests takes as long as its slowest member.

**Brazil didn't increase the complexity of our application. It made the cost of that complexity impossible to ignore.**

## The question that led to the principles

At this point we knew where the time was going. Understanding our customer reality had led us to the root cause of the problem. Now it was time to solve it.

However, **the stakes were high.** We had invested months in delivery, and we were only halfway through: three markets launched and three to go, all sharing the same application, which kept evolving while customers were using it.

Brazil was the exception from a performance point of view, but it was also our largest market. We couldn't ignore it, and we couldn't put everything else on hold for it either.

**How could we improve Brazil's performance without compromising delivery for the other markets?**

That's where the critical path principles came in.

## The critical path principles

There are three principles, and you can apply them to any step that stands between your customer and a usable page:

1. **If the customer doesn't need it, remove it.**
2. **If the customer needs it, move it earlier.**
3. **If it doesn't need to happen at runtime, move it out of runtime.**

![Three startup timelines. In the first, a step is removed. In the second, a step moves before the moment the customer opens the page. In the third, a step moves to build time. In each one, fewer steps stand between the customer and a ready page. image-narrow](/images/blog/critical-path-principles-frontend-performance/critical-path-principles.webp)

_Figure 4: The three critical path principles applied to a startup sequence._

**The principles are simple. What's interesting is what they forced us to change in the Player Cashier.**

### If the customer doesn't need it, remove it

In payments, we use kill switches behind feature flags, so that we can turn off a payment option when its provider has an outage. That gave us safety, but it came with a cost: every customer had to wait for those checks before they could continue.

If you look back at Figure 3, the feature flags were part of phase three. **In Brazil, in some cases, resolving them took up to 15 seconds.**

At the time, we had a single payment option in Brazil for deposits and withdrawals, with multiple providers behind it as a fallback. That left us with a decision:

**Do we keep every customer waiting for an exception, or do we trust the backend to validate whether their payment can go ahead when it matters?**

We chose the second. The check still existed, but it was no longer blocking the customer rendering.

![Two startup timelines of the Player Cashier, before and after. Before, the cashier runs bootstrap and sync, then waits in phase three for the feature flags, the backend and the translations, with the feature flags taking up to 15 seconds, and only then composes the page and is ready. After, the feature flag block is crossed out and marked as checked at payment, so phase three ends when the backend answers and the cashier is ready earlier. The timelines are illustrative, not to scale. image-narrow](/images/blog/critical-path-principles-frontend-performance/remove-it-feature-flags-before-after.webp)

_Figure 5: Removing the feature flag checks from startup._

**We didn't remove the safety net. We removed waiting for an exception.**

But not every request can be removed. Some data is necessary for the customer to use the experience, like their balance and their bank accounts.

### If the customer needs it, move it earlier

At first, those requests sat in the initialisation path as part of phase three. Under those conditions, **the network became the bottleneck.**

So the question is: **Can we make them earlier?**

First, we moved them into the parent application. **This allowed the requests to start while the Player Cashier was loading.** That improved the experience, but there was still a synchronisation point. If the customer reached the cashier before the data was ready, they still had to wait.

To remove that wait, we moved them earlier again, immediately after login, optimising for the **first-time deposit journey**. Now, by the time the customer reached the Player Cashier, **the data could already be there.**

![Three startup timelines of the Player Cashier across two lanes: the parent page and the cashier. Before, the requests for the customer, their balance and their bank accounts run inside the cashier in phase three, after bootstrap and sync. Next, the same requests start in the parent page as soon as the deposit page opens and run alongside the cashier's startup, leaving a dashed outline where they used to run, but the cashier still waits for them after loading the translations. Finally, the requests start in the parent page right after login, so the data is there before the cashier needs it. The cashier is ready earlier at each step. The timelines are illustrative, not to scale. image-narrow](/images/blog/critical-path-principles-frontend-performance/move-it-earlier-account-requests-before-after.webp)

_Figure 6: Starting the customer's requests in the parent page, then right after login._

When that reached all our customers in Poland, in May 2026, the cold start there went from 4.6 to 2.4 seconds at the [median / P90].

**We didn't make the API faster. We changed when we paid the cost.**

But does all of this really need to happen at runtime? That's where our last principle comes in.

### If it doesn't need to happen at runtime, move it out of runtime

At that point, the Player Cashier was a single-page application. But much of the initial experience was predictable. We knew the market, the language, and the route before the customer arrived.

So, instead of doing everything at runtime, **we pre-rendered those predictable parts.**

Then we resolved the experience at the edge based on the market, language, and route, and only fetched the correct pre-rendered assets.

The dynamic initialization still continued in parallel, but the predictable work was no longer blocking the customer.

![Two startup timelines of the Player Cashier across three lanes: build time, parent page and cashier. Before, the cashier loads the translations and composes the first screen at runtime, after bootstrap and sync. After, the translations and the first screen are prepared at build time, so the first screen is visible as soon as the deposit page opens while the cashier bootstraps, syncs and takes over, and the cashier is ready earlier. The timelines are illustrative, not to scale. image-narrow](/images/blog/critical-path-principles-frontend-performance/move-it-out-of-runtime-first-screen-before-after.webp)

_Figure 7: Preparing the translations and the first screen at build time, which the next article explores._

And we did that without rewriting the application or moving it to server-side rendering. 

**We kept the single-page application and wrapped it with static site generation.**

## What changed in Brazil?

Over the following year, working alongside the delivery of the other markets, the improvements we brought in over time drastically reduced the time for the Player Cashier to be ready in Brazil, from around 16 seconds at the 90th percentile to under three seconds.

![A line chart of the weekly 90th percentile time until the Player Cashier was ready in Brazil, on the web, from June 2025 to July 2026. It sits between 15.6 and 17.1 seconds in June, is 16.8 seconds at the starting point in July 2025, drops to 8.6 seconds in September 2025 in the first major step-change, and stays between about 6 and 7 seconds until May 2026. On 7 May 2026, with static site generation fully rolled out, moving work out of runtime, it falls towards 4 seconds, and on 20 May 2026, with the API loading moved earlier, it crosses into the target zone under 3 seconds. It ends at 2.4 seconds, after 11 weeks in a row under 3 seconds. Behind the line, a grey area shows the trend of weekly approved deposits, without a scale, which grows over the same period. image-narrow](/images/blog/critical-path-principles-frontend-performance/result-in-brazil-weekly-p90.webp)

_Figure 8: The weekly P90 time until the Player Cashier was ready in Brazil._

And that happened while the number of weekly deposits kept growing.

The three critical path principles let us improve performance in Brazil without compromising delivery in the other markets: remove blocking work, move requests earlier and pre-render predictable work.

**No rewrite. No pause in delivery. Just a different look at the critical path.**

But what was important wasn't just the improvement. **It was how we got there.**

## How we got there

Understanding our customer reality led us to that result. The method behind it fits in four words: **Measure. Understand. Build. Repeat.**

![A loop of four steps. Measure: what the customer is actually experiencing; in Brazil, 16.8 seconds at P90 until the cashier was ready. Understand: the reality behind it; in Brazil, older devices, a slower network and a long critical path. Build: based on that evidence; in Brazil, remove it, move it earlier, move it out of runtime. Repeat: measure again; in Brazil, weekly P90 down to 2.4 seconds, 11 weeks in a row under 3 seconds. A dashed arrow labelled measure again leads from Repeat back to Measure. image-narrow](/images/blog/critical-path-principles-frontend-performance/measure-understand-build-repeat.webp)

_Figure 9: Measure, understand, build, repeat._

- Measure what the customer is actually experiencing.
- Understand the reality behind it.
- Build based on that evidence.
- Then measure again.

> Building is about understanding the reality that technology has to operate in.

## Try it on your own application

Here's a small exercise. Pick one journey in your application, ideally one where the customer already knows what they want to do. Write down every step that happens before they can do it.

Then go through your list and ask:

- If this step disappeared tomorrow, would the customer notice?
- What is the earliest moment at which we know enough to start it?
- Does this step give the same result for everybody who visits this page, or a different one for each customer?

You might recognise the three principles in those questions.

To see the third one in action first, try [Prerender Pay](/projects/prerender-spa-without-nuxt-nextjs), a fictional checkout I built in Vue and React. [The static demo](https://eduardoac.github.io/prerender-spa-without-nuxt-nextjs/) runs in your browser, with nothing to install:

- [Race the checkouts side by side](https://eduardoac.github.io/prerender-spa-without-nuxt-nextjs/#/race) for the market, locale, journey and network you choose.
- [Load each one with a slowed CPU](https://eduardoac.github.io/prerender-spa-without-nuxt-nextjs/#/lab) and watch when the form appears and when Pay works.
- [See what each option costs](https://eduardoac.github.io/prerender-spa-without-nuxt-nextjs/#/costs), and who pays for it.

Watch the gap between seeing the form and being able to pay. Once you've tried the exercise, I'd be curious to know which step surprised you the most.

## Final thought

Looking back, the architecture we launched with wasn't wrong. It brought one payment experience to several markets and channels. Every step in its startup had been added for a sensible reason. What we hadn't done was to stand at the end of that path, where the customer was, and look at everything they had to wait for.

That's what Brazil gave us: a view from where the customer stood. We went looking for something broken and we found an application doing reasonable things, one after the other, while somebody waited to pay.

There was no shortage of great ideas for fixing it: a new framework, server-side rendering, a rewrite. But the business had its own goals, with three more markets still to launch, and every improvement had to fit alongside that delivery. What got us there wasn't the biggest idea. It was breaking the work down and taking each step through the same loop: measure, understand, build, repeat.

That loop isn't specific to payments or to Brazil. You can apply it to every project you work on, starting with the next step your customer has to wait for.

*This article is based on [the talk I gave at React Alicante](/speaker/optimising-payment-frontend-critical-path-from-16s-to-under-3s), where you can also watch the recording and explore the slides.*
