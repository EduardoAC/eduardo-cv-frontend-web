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
- **Backend:** it was responding within its normal times.
- **Network:** it was stable.

On paper, there was very little to complain about.

And yet, customers were waiting. When we looked at how people in Brazil were opening the cashier, we found that more than one in four of the web loads we captured in Brazil, 26.4%, came from Android 13 or earlier, many of them older devices with low CPU and low memory.

![Two panels on the customer reality in Brazil. Devices: 26.4% of web loads, more than one in four, ran on Android 13 or earlier, 37.1% on Android 14 or later, 33.2% on iOS and the rest on other systems. Network at the 90th percentile: the round-trip time was 59 milliseconds in Europe and 106 in Brazil, 1.8 times as long, and the time to first byte was 56 to 75 milliseconds in Europe and 190 to 389 in Brazil, at least 2.5 times as long. image-narrow](/images/blog/critical-path-principles-frontend-performance/customer-reality-in-brazil.webp)

_Figure 2: The customer reality in Brazil, by device and network._

How can both things be true at the same time?

Every one of those dashboards was answering a question about our system. None of them was answering a question about the person on the other side of the screen. We knew the CDN was healthy. What those dashboards couldn't tell us was which part of the startup was blocking our customers, or how their device and their connection changed the picture.

Knowing that something is slow does not tell you why it is slow.

So instead of jumping into solutions, we tried to ask a better question: what does the customer reality in Brazil tell us?

## The customer reality in Brazil

The first signal was the devices. On the older phones behind that 26.4%, every kilobyte of JavaScript takes longer to parse and every blocking step costs more than it does on the laptop where we wrote the code.

The second signal was the network. The round-trip time at the 90th percentile was 106 milliseconds in Brazil, compared with 59 in Europe, and the time to first byte was at least two and a half times as long.

That's slower, of course, but it's worth pausing for a second here. How do you get from 106 milliseconds to 16 seconds?

You don't, unless you pay for that round trip again and again.

That was the moment when we stopped looking at Brazil and started looking at the cost of our own architecture.

## What does the application need to do before the customer can use it?

We had been thinking about the cashier as something that loads. When we followed what happens between the moment a customer opens it and the moment they can use it, we found four initialisation phases, one after the other:

![The Player Cashier startup as eight numbered steps across five lanes: the parent app, the cashier, the CDN, our APIs and LaunchDarkly, which is external. Phase 1, bootstrap: the parent app opens the iframe or WebView, index.html arrives from the CDN, then main-{hash}.js and css-{hash}.css load in parallel. Phase 2, sync: the cashier asks the parent app for its settings and waits for the session, market, language and currency. Phase 3, retrieve: the feature flags from LaunchDarkly, the customer data from our APIs and the translations from the CDN load in parallel, and the cashier waits for all three. Phase 4, resolve and compose: the cashier sets up and chooses the payment options, loads the form wrapper and every payment option in parallel, waits for all of them and composes the page. Only then is it ready. One line marks the critical path through the slowest step of each group. The diagram is illustrative, not to scale. image-narrow](/images/blog/critical-path-principles-frontend-performance/critical-path-initialisation-sequence.webp)

_Figure 3: The initialisation sequence of the Player Cashier._

Each phase waits for the one before it, so the customer pays for all of them in sequence.

1. **Bootstrap.** The HTML and the JavaScript arrive, and the application starts inside its iframe or WebView.
2. **Sync with the parent.** The cashier asks the application around it for its context: the session, the market, the language and the currency.
3. **Retrieve the data.** Feature flags, backend requests and translations, all running side by side.
4. **Resolve and compose.** We work out which payment options are available, fetch their assets and put the final experience together.

Look at any of those phases on its own in a pull request and you would probably approve it. The iframe needs its context because we isolated it from the page. The flags are there because payment providers have outages. The options are resolved at the end because they depend on everything that came before.

The problem was the compounded effect of processing time and network latency across the whole path.

Imagine five steps that wait for each other, each costing one round trip. With a round trip of 20 milliseconds, a customer pays 100 milliseconds for that sequence. With a round trip of 100 milliseconds, they pay half a second for exactly the same code. And that's before we count what an older phone needs to do with every response.

Running things in parallel helps, but only up to a point, because a group of parallel requests takes as long as its slowest member. In Brazil, we saw the feature flags in phase three take anywhere from 300 milliseconds to 15 seconds to resolve. It didn't matter how quickly the backend and the translations had answered. The customer was still waiting for the flags.

Brazil didn't increase the complexity of our application. It made the cost of that complexity impossible to ignore.

### So, what is the critical path?

If you've worked on web performance before, you've probably come across the critical rendering path, which describes [the steps the browser takes to convert HTML, CSS and JavaScript into pixels](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Critical_rendering_path). It's an excellent way of understanding what happens before the first render.

However, in a single-page application the first render is quite often a loading skeleton, and nobody has ever completed a payment with a loading skeleton. 😅

So throughout this series, when I talk about the critical path, I mean something slightly wider: **everything that stands between the customer and a page they can actually use**. In our case, all four phases were on it.

## The question that led to the principles

At this point we knew where the time was going, and we also knew what we couldn't do about it.

We had launched three markets and we still had three to go. All of them shared the same application, and it kept evolving while customers were using it. Brazil was the exception from a performance point of view, but it was also our largest market, so we couldn't ignore it and we couldn't put everything else on hold for it either.

How could we improve the performance in Brazil without compromising the delivery of the other markets?

We needed something that would help us decide what to change, one step at a time. That's where the critical path principles came in.

## The critical path principles

There are three principles, and you can apply them to any step that stands between your customer and a usable page:

1. **If the customer doesn't need it, remove it.**
2. **If the customer needs it, move it earlier.**
3. **If it doesn't need to happen at runtime, move it out of runtime.**

![Three startup timelines. In the first, a step is removed. In the second, a step moves before the moment the customer opens the page. In the third, a step moves to build time. In each one, fewer steps stand between the customer and a ready page. image-narrow](/images/blog/critical-path-principles-frontend-performance/critical-path-principles.webp)

_Figure 4: The three critical path principles applied to a startup sequence._

They look almost too simple to write down. What I found interesting is what each of them forced us to question.

### If the customer doesn't need it, remove it

Remember those feature flags? We use them as kill switches, so that we can turn off a payment option when its provider has an outage. That gave us safety, but it also meant that every customer had to wait for those checks before they could continue.

At the time, we had a single payment option in Brazil for deposits and withdrawals, with multiple providers behind it as a fallback. So we had a decision to make. Do we keep every customer waiting in case today is the exception, or do we trust the backend to validate whether their payment can go ahead?

We chose the second. The check still existed, but it was no longer standing in front of the customer.

![Two startup timelines of the Player Cashier, before and after. Before, the cashier runs bootstrap and sync, then waits in phase three for the feature flags, the backend and the translations, with the feature flags taking up to 15 seconds, and only then composes the page and is ready. After, the feature flag block is crossed out and marked as checked at payment, so phase three ends when the backend answers and the cashier is ready earlier. The timelines are illustrative, not to scale. image-narrow](/images/blog/critical-path-principles-frontend-performance/remove-it-feature-flags-before-after.webp)

_Figure 5: Removing the feature flag checks from startup._

**We didn't remove safety. We removed waiting for an exception.**

I'd be careful with this one. It worked for us because the backend was still enforcing the rule. If your flag is the only thing preventing a customer from doing something they shouldn't, the wait is justified.

### If the customer needs it, move it earlier

Not everything can be removed. The cashier needs to know who the customer is, their balance and their bank accounts, and there's no clever default for somebody's balance.

Those requests started inside the cashier, once it had loaded and synchronised with its parent. But the application around it already knew who the customer was. So we moved the requests there first, where they could start while the cashier was still loading, and later we moved them again, to the moment immediately after login.

![Three startup timelines of the Player Cashier across two lanes: the parent page and the cashier. Before, the requests for the customer, their balance and their bank accounts run inside the cashier in phase three, after bootstrap and sync. Next, the same requests start in the parent page as soon as the deposit page opens and run alongside the cashier's startup, leaving a dashed outline where they used to run, but the cashier still waits for them after loading the translations. Finally, the requests start in the parent page right after login, so the data is there before the cashier needs it. The cashier is ready earlier at each step. The timelines are illustrative, not to scale. image-narrow](/images/blog/critical-path-principles-frontend-performance/move-it-earlier-account-requests-before-after.webp)

_Figure 6: Starting the customer's requests in the parent page, then right after login._

When that reached all our customers in Poland, in May 2026, the cold start there went from 4.6 to 2.4 seconds. The requests themselves never got faster.

**We didn't make the API faster. We changed when we paid the cost.**

There's a trade-off here too. Some customers will log in and never open the cashier, so you'll be making requests that nobody uses. It's worth asking how many people will need that data, and how fresh it has to be by the time they do.

### If it doesn't need to happen at runtime, move it out of runtime

The last principle questions something we rarely question when we build single-page applications. Does all of this need to happen in the browser, in front of the customer?

Think about the first screen of a deposit page. The layout, the labels, the translations and the theme are the same for everybody who shares a market, a language and a route. We knew all three before the customer arrived, and we were still asking an older Android phone to work it out from scratch, every single time.

What if we could prepare that screen before anybody asked for it?

![Two startup timelines of the Player Cashier across three lanes: build time, parent page and cashier. Before, the cashier loads the translations and composes the first screen at runtime, after bootstrap and sync. After, the translations and the first screen are prepared at build time, so the first screen is visible as soon as the deposit page opens while the cashier bootstraps, syncs and takes over, and the cashier is ready earlier. The timelines are illustrative, not to scale. image-narrow](/images/blog/critical-path-principles-frontend-performance/move-it-out-of-runtime-first-screen-before-after.webp)

_Figure 7: Preparing the translations and the first screen at build time, which the next article explores._

That question took us to static site generation, and it deserves an article of its own, so I'll leave it open for now.

## What changed in Brazil?

Over the following year, the time until the cashier was ready in Brazil went from around 16 seconds at the 90th percentile to under three seconds.

The three critical path principles allowed us to improve performance in Brazil without compromising delivery in the other markets, by capturing simple actions such as removing blocking work, moving requests earlier and pre-rendering predictable work in advance.

Thanks to these efforts, we delivered a great outcome without having to rewrite the application or stop delivering to the other markets.

## Try it with your own application

I'd like to propose a little exercise. Pick one journey in your application, preferably one where your customers have already made up their minds about what they want to do. Write down every step that happens before they can do it.

Then go through your list and ask:

- If this step disappeared tomorrow, would the customer notice?
- What is the earliest moment at which we know enough to start it?
- Is the answer different for every customer, or is it the same for everybody who visits this page?

You might recognise the three principles in those questions. I'd be curious to know which step surprised you the most.

## Final thought

Looking back, the architecture we launched with was not wrong. It allowed us to bring one payment experience to several markets and channels, and every step in its startup had been added for a sensible reason. What we hadn't done was to stand at the end of that path, where the customer was, and look at everything they had to wait for.

That is what Brazil gave us. We went looking for something broken and we found an application doing reasonable things, one after the other, while somebody waited to pay.

If I had to fold all of this into one loop, it would be the one I closed the talk with: measure what the customer is actually experiencing, understand the reality behind it, build based on that evidence, and then measure again.

In the next article, I'll go back to the question we left open. If part of your application can be prepared before the customer arrives, how do you decide which part? And if your page appears a second sooner, does that mean your customer can pay a second sooner?

*This article is based on [the talk I gave at React Alicante](/speaker/optimising-payment-frontend-critical-path-from-16s-to-under-3s), where you can also watch the recording and explore the slides.*
