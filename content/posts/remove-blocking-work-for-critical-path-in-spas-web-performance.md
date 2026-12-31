---
title: "If the Customer Doesn't Need It, Remove It: Blocking Work and Web Performance"
seoTitle: "Remove Blocking Work for Web Performance in SPAs"
description: "Every customer in Brazil waited for feature flags before they could pay, some up to 15 seconds. A web performance lesson on removing blocking work."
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

In the first article, [The Critical Path Principles for Web Performance](/blog/critical-path-principles-for-web-performance) of this series, I shared the story of how the Player Cashier took up to 16.8 seconds at the 90th percentile to be ready in Brazil, and how understanding our customer reality led us to three critical path principles without compromising delivery to the other markets. As a reminder, the principles are:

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

Over the life of any project, complexity and tech debt grow, so these steps pile up, and in the era of AI, where code is produced at a staggering rate, they pile up faster.

## What does the customer actually need?

Before removing anything, we need to put ourselves in the customer's shoes and understand their journey in depth, so we have a clear definition of what "need" means.

When a customer opens the Player Cashier, they have already decided to make a deposit. **What they need is a form they can use,** but around it sit other things: eligibility checks, their saved cards, or a new A/B experiment on the colour of a button.

Everything we run at startup still matters:
- Analytics tell us how customers use the product
- Experiments help us decide what to build next
- Safety checks protect customers when something goes wrong

Removing a step from the critical path doesn't mean removing what it does. It means finding a different path for it, one where the customer doesn't have to wait.

And the only way to find that path is the same loop I described in the first article: **measure, understand, build, repeat.** We measured what the customer was waiting for, we understood why each step was there, and only then did we decide where it should run.

So the question I started asking myself about every step in the initialisation sequence was slightly different from *'Do we need this?'*:

**Why does the customer need to wait for this when it isn't helping them make a payment?**

That question changes the conversation. We are no longer arguing about whether something has value. It does. We are asking whether it should block the customer, or whether it can do its job somewhere else.

## The step nobody questioned

If you look back at [the initialisation sequence from the first article](/blog/critical-path-principles-for-web-performance#what-does-the-application-need-to-do-before-the-customer-can-use-it), phase three waited for three things in parallel: 
- the customer data from our APIs
- the translations from the CDN
- the feature flags from LaunchDarkly.

![The Player Cashier startup as eight numbered steps across five lanes, with every step faded except the feature flags from LaunchDarkly in phase three and the cashier waiting for all three requests. A note beside the flags reads: every customer waited for the flags, up to 15 seconds in Brazil. The diagram is illustrative, not to scale. image-narrow](/images/blog/remove-blocking-work-for-critical-path-in-spas-web-performance/remove-it-feature-flags-in-startup.webp)

_Figure 1: The feature flags in the initialisation sequence of the Player Cashier._

As I mentioned in the first article, in payments we use kill switches behind feature flags to disable payment options during provider outages. That gave us safety, but it came with a cost: we needed those checks to complete before the customer could continue.

As the diagram shows, the feature flags were part of phase three, and in Brazil, resolving them took up to 15 seconds.

Next to them sat our experiments, which also depended on a third-party SDK to decide which variant each customer would see, but they had a downside at the time even internal we were routing the traffic through Europe at the time slowing down the API response.

Both made sense. Both had been approved in a pull request. And because phase three ran its requests in parallel, they didn't look like a problem on their own.

But remember: **a group of parallel requests takes as long as its slowest member.**

Most of the time, the flags answered in a fraction of a second. But for as long as they took, every customer waited, including those for whom every payment option was working perfectly.

Consequently, we needed to make a decision: **Do we make customers wait, on every single load, for an exception, or do we trust the backend to check for payment availability?**

So, let's look at what removing that check would mean.

## What happens if it isn't there?

When you want to remove a step, the most useful question isn't *'Why is it there?'*. Somebody always has a good answer to that one.

The useful question is: **'What happens if it isn't there?'**

For the kill switches in Brazil, the answer depended on our context. We had one payment method for deposits and withdrawals, with three providers behind it. If one provider went down, the payment could still go through another.

So a payment was only blocked if all three providers were down at the same moment. With independent providers, the chance of that is:

**P(all down) = (1 − A)<sup>N</sup>**

A is each provider's availability and N is the number of providers. This holds only if the providers fail independently and payments arrive evenly over time. A shared dependency, like the same bank rails, would break it.

Our providers' SLAs promised at least four nines, 99.99%. So a given provider is down for about 1 in every 10,000 payments, and all three at once for about 1 in a trillion:

**(1 − 0.9999)<sup>3</sup> = 10<sup>−12</sup>**

That takes us from four nines to twelve nines, 99.9999999999% availability. Even at a billion payments a year, we would expect one blocked payment every thousand years.

The kill switch guarded against a failure that would almost never happen, and every customer paid for it on every page load.

And even if all three were down, the backend would still validate the payment, stop it and show the customer a "Something went wrong, try again later" message.

So the customer was still protected. The only thing the runtime check added was telling them a little earlier, in an edge case, at the cost of making every customer wait on every load.

For the experiments, the answer was simpler. We were not running any experiments in Brazil at the time. Every customer there waited for the experiment check, and it always came back with the same answer: nothing to change. We were paying, on every load, for an answer we already knew.

Therefore, we decided to remove both blockers from the startup path for every customer in Brazil.

Let's look closely at what we removed.

## What we removed

At the end of August 2025, we replaced the feature flag and experimentation SDKs in Brazil with local defaults.

- **Feature flags** became local values, shipped with the application. No network call, no waiting.<sup>1</sup>
- **Experiments** became a local mock that always returned the control variant.

The startup sequence kept the same steps, and the flags step still ran. It just finished straight away, because there was nothing left to wait for.

We also retired experiments that had already finished. A finished experiment still leaves a gate in the code, and every gate is one more thing the application must resolve before it knows what to show.

![Two startup timelines of the Player Cashier, before and after. Before, the cashier runs bootstrap and sync, then waits in phase three for the feature flags, the backend and the translations, with the feature flags taking up to 15 seconds, and only then composes the page and is ready. After, the feature flag block is crossed out and marked as checked at payment, so phase three ends when the backend answers and the cashier is ready earlier. The timelines are illustrative, not to scale. image-narrow](/images/blog/critical-path-principles-frontend-performance/remove-it-feature-flags-before-after.webp)

_Figure 2: Removing the feature flag checks from startup._

**We didn't remove the safety net. We removed waiting for an exception.**

<sup>1</sup> To replace feature flags, we moved to production deployments of feature branches. Each version became its own separate bundle, rather than both versions living in one codebase behind a flag. A/B tests then chose which bundle to serve, not which code path to run. I wrote about this in [From release candidates to continuous deployment](/blog/from-release-candidates-to-continuous-deployment-player-cashier-journey).

## What did it change?

Removing the flag and experiment wait moved **load time**: the time until the Player Cashier was ready to use.

During the investigation, we gathered the understanding we needed and wanted to apply this first principle as soon as possible. However, most of the extra time went into alignment: first with the business, making sure they were on board, and then with the rest of the team, because it would change our ways of working moving forward. Finally, it had to go through QA and validation. Therefore, we released the change at the end of August, marked by the dashed line in Figure 3.

![A line chart of the weekly 90th percentile time until the Player Cashier was ready in Brazil, on the web, from the week of 7 July 2025 to the week of 27 October 2025. It starts at 16.8 seconds in July 2025, eases to 13.3 seconds by the end of August, where a dashed line marks the release that removed the feature flag and experiment checks, drops to 8.6 seconds in the first week of September in the first major step-change, and stays between about 7 and 8 seconds until the end of October. A shaded band marks the target zone under 3 seconds. image-narrow](/images/blog/remove-blocking-work-for-critical-path-in-spas-web-performance/brazil-weekly-p90-july-to-october-2025.webp)

_Figure 3: The weekly P90 time until the Player Cashier was ready in Brazil, July to October 2025._

In the last week of August, the Player Cashier took 13.3 seconds to be ready at P90. A week later, it took 8.6 seconds, and it stayed between 7 and 8 seconds until the end of October. That's 4.7 seconds, about a third of the wait.

We ship all the time, so other changes went out that week too, and we can't isolate this one perfectly. But the drop came the week of the release, it was the largest of the period, and it held for two months, so we credit most of it to removing two steps the customer never needed. We don't credit the slower decline before it, from 16.8 to 13.3 seconds, to removing the flags, because we can't explain it as clearly.

That last point matters to me. Over the following year, several changes improved the Player Cashier in Brazil, and each one moved a different metric. When we report a result, **we credit each change only for the metric it was meant to move.** Removing the flag wait shortened the path to a usable form. It didn't make the first paint any faster, and I won't claim that it did.

## What did it cost us?

No change on the critical path is free, and I'd be telling you half the story if I didn't mention what we gave up.

- **We disabled LaunchDarkly in Brazil, and lost the instant kill switch.** Turning off a payment option now needed a configuration change, a pull request, a merge and a release, instead of flipping a flag. Because we had already reached continuous delivery, the whole flow took about 15 minutes.
- **We disabled the experimentation platform SDK in Brazil.** It was one more async moving part to load, and it added latency before the page could render. We lost the A/B testing automation that came with the platform, but not experimentation: we could still put a variant in front of customers through feature branch production deployments<sup>1</sup>.
- **Brazil behaved differently from the other markets.** One codebase, one pipeline, but one market with its own rules. That's one more thing every engineer has to remember when they change the startup.

For us, at that point, the trade was worth it. We swapped an instant switch for a 15-minute one, to guard against an outage of all three providers that would almost never happen, and every customer in Brazil stopped waiting for the flags. The payment-level validation still protected them in the rare cases the kill switch was meant for.

The kill switch could go further, with the third principle. Render the payment option twice at build time, enabled and disabled, and let the edge serve the right one, as it already does for each market and language. No runtime wait at all. That's for a later article.

## How do you find what your customers don't need?

You may or may not find these areas to clean up by just looking at your code, as it's likely every step looks reasonable there. If one doesn't, you have an easy win, because chances are you've spotted technical debt.

If that's not the case, or your system is as complex as ours, I encourage you to follow the loop I mentioned before: **measure, understand, build, repeat.**

Especially, focus your measurements on the customer's journey, from the customer's point of view, and measure what is causing the extra slowdown.

This is what worked for me:

1. **Start by running the application as close to production as you can in your validation environment**, then measure the core elements that slow down the experience with Sentry and the browser profiler, and use breakpoints to understand the order they run in, with the browser throttled to the CPU and network conditions your real user monitoring identified for your customers. CPU throttling slows your own machine down by a multiple, so it gets you closer to a low-end device, but not the same as one.
2. **Write down every step the application waits for before the customer can use the page**, then cross out the ones nothing waits for, because only the ones something waits for are on the critical path, even if the rest can still compete for bandwidth and CPU.
3. **For each step, write down who needs it and when**, then decide whether the customer needs it before they can act, or the business needs it at some point during the session.
4. **Ask what happens if it isn't there**, then check whether another place in the system already covers it, like the backend validating a payment.
5. **Look at the tail, not the median**, then read the P90 and P99 of each step in your monitoring, because a step that answers in 100 milliseconds for most customers and 15 seconds for some is one of the most expensive steps on your path, and the median will hide it from you. Don't add the step percentiles together, though: slow steps hit different sessions, so they don't sum to the P90 of the whole load.
6. **Look outside your own systems**, then list the third-party SDKs for flags, experiments, analytics or consent that sit on the critical path, because you don't control their latency.

The steps you find usually fall into one of three groups:

- **Not needed at all.** Remove them.
- **Needed, but not before the customer can act.** Stop waiting for them. Let them run alongside, or move them to the moment they matter.
- **Needed before the customer can act.** Keep them, and look at the next two principles.

## Try it on your own: what is your application waiting for?

Every step in our startup looked reasonable in the code, so reading the code didn't help us much. What helped was watching the application start, and then taking pieces away to see what happened.

You can do the same with your own application in an afternoon.

### 1. Find every wait

Search your startup code for the places where it stops and waits: every `await`, every `Promise.all`, every `ready()` or `waitForInitialization()`, every loading state that hides the page. Those are the steps your customer pays for.

Put a [performance mark](https://developer.mozilla.org/en-US/docs/Web/API/Performance/mark) before and after each one and send the timings with your real user data. Then look at the 90th percentile, not the median. Our flags answered in a fraction of a second for most customers, and in up to 15 seconds for some. The median would have hidden that from us.

### 2. Break it on purpose

Open your application in Chrome, go to the network panel and [block one request at a time](https://developer.chrome.com/docs/devtools/network-request-blocking): the feature flags, the experiments, the analytics, the chat widget, anything that isn't yours. Then reload.

There are three possible answers, and each one tells you something:

- **The page works, and it's faster.** The customer never needed it. You've found something to remove or defer.
- **The page works, but something is missing.** Is that something the customer needs before they can act, or could it arrive a moment later?
- **The page never loads.** Your customer depends on that server to use your page at all. Even if it's needed, it deserves a timeout and a default.

This is the question *'What happens if it isn't there?'*, answered by your application instead of by a meeting.

### 3. Look at what you download but never run

Open the [Coverage panel](https://developer.chrome.com/docs/devtools/coverage), reload and do only what the customer came to do. It shows you how much of each file was used. Code that loads at startup and never runs is the easiest thing to remove: the customer pays for it, and nothing depends on it.

### 4. Decide where each step belongs

You'll end up with a list of steps and what you learnt about each one. For every step, there are only a few places it can go:

- **Nowhere.** Nobody needs it anymore. Delete it, and the code behind it.
- **Later.** It matters, but not before the customer can act. Stop waiting for it, and let it run alongside or at the moment it's needed.
- **At build time.** The answer rarely changes, so decide it once.
- **Where it is.** The customer can't act without it. Keep it, and look at the next two principles.

I'd be curious to know which step surprised you the most, and how many you could take away.

## Are other companies doing the same?

You might be thinking: *'Who is this Eduardo, suggesting something this crazy?'* And you'd be absolutely right to ask. I'm just one more individual contributor, adding my grain of sand to the developer community.

So don't take my word for it. Look at how other big tech companies have approached the same problem, and how each of them handled it in its own way. **If the customer doesn't need it, remove it** can take very different shapes, depending on the problem you're trying to solve.

**Lyft removed requests.** Their Android driver app made network requests at launch that were no longer required, and blocked on a check for a feature most drivers didn't need at that moment. They removed the first, moved the second to the background and cached data that rarely changed. The app was ready [21% sooner, and driver sessions increased by 5%](https://eng.lyft.com/mobile-performance-lyft-68d0e5185024).

![The Lyft driver app launch, before and after, across three lanes: the driver app, the device and the Lyft backend. Before, the app launches and waits for every backend request, calls that were no longer needed, the home screen data, a check for whether the shortcut is on and the landing page, before it shows the home screen. Nothing is cached between sessions. After, the calls that were no longer needed are removed, the landing page comes from a cache on the device, the home screen data is the only request left on the path, and the shortcut check runs in the background after launch. Ready 21% sooner, 3.7 seconds on average, and 5% more driver sessions, from an Android experiment covering all changes together. Illustrative, not to scale. image-narrow](/images/blog/remove-blocking-work-for-critical-path-in-spas-web-performance/lyft-driver-app-launch-before-after.webp)

_Figure 4: What the Lyft driver app waited for at launch, before and after._

**Facebook removed code people would never run.** When they [rebuilt facebook.com](https://engineering.fb.com/2020/05/08/web/facebook-redesign/), an A/B test meant downloading both versions of a component, even though each person would only ever see one. So the code declares both options, and the server checks the experiment when the page is requested and sends only the version that person needs. It works because the answer stays the same for a person between visits.

![Facebook's experiment-driven dependencies, before and after, across the browser and the server. Before, the browser requests the page, the server sends JavaScript with both NewComposer and OldComposer to everyone, and the browser checks the experiment before it renders the composer. After, the server checks the experiment for this person when the page is requested and sends only NewComposer, while OldComposer stays on the server, so the browser downloads one version and renders it. It works because the answer stays the same between visits. Illustrative, not to scale. image-narrow](/images/blog/remove-blocking-work-for-critical-path-in-spas-web-performance/facebook-importcond-send-only-the-version-needed.webp)

_Figure 5: Sending only the version each person needs, based on Meta's description of the new facebook.com._

**Netflix removed a framework from the browser.** Their logged-out homepage had very little to interact with, so they kept React on the server and replaced it in the browser with a little plain JavaScript. That was more than 200 kB less, and [Time to Interactive dropped by over 50%](https://medium.com/dev-channel/a-netflix-web-performance-case-study-c0bcde26a9d9).

![The Netflix logged-out homepage, before and after, across the browser and the server. Before, the server renders the page with React, the browser shows the HTML, downloads about 300 kB of JavaScript and runs React and its libraries before the page is interactive. After, the server still renders with React, but React and its libraries are no longer sent to the browser. The browser shows the HTML, downloads a little plain JavaScript and is interactive, then prefetches the sign-up page in the background. Time to Interactive dropped by over 50%, with over 200 kB less JavaScript. Illustrative, not to scale. image-narrow](/images/blog/remove-blocking-work-for-critical-path-in-spas-web-performance/netflix-logged-out-homepage-before-after.webp)

_Figure 6: The Netflix logged-out homepage without React in the browser._

**Wikipedia removed code nobody used.** They looked for code in their startup file that never ran in practice, and trimmed the rest. The file went [from 36.2 to 27.2 KB](https://phabricator.wikimedia.org/phame/post/view/175/wikipedia_s_javascript_initialisation_on_a_budget/), which saves around 4.3 TB of bandwidth every day.

![The startup file every Wikipedia page loads, before and after. On every page view, the browser opens the page, downloads the startup file and then loads what the page needs. Before, the 36.2 KB file contains the modules the site uses, code nobody used, 248 modules for the Wikidata client and long version IDs. After, the 27.2 KB file has the code nobody used removed, 42 modules for the Wikidata client and shorter version IDs. 9 KB less on every page view, around 4.3 TB of bandwidth a day. Illustrative, not to scale. image-narrow](/images/blog/remove-blocking-work-for-critical-path-in-spas-web-performance/wikipedia-startup-file-before-after.webp)

_Figure 7: What Wikipedia removed from the startup file every page loads._

Different companies, different steps and their own way of measuring, so I wouldn't expect the same numbers in your application. But the question was the same as ours: does the customer have to wait for this, here?

## Final thought

Looking back, removing the flags wasn't a technical challenge. The code change was small. What took the time was the conversation. 

First, showing the business that a kill switch guarding against an outage of all three providers, which would almost never happen, didn't need to stand between every customer and their payment. I created what it's called an operational level agreement(OLA) with business to align expectations how fast we should react within these extreme circumstances.

Then, agreeing as a team to swap an instant switch for a 15-minute one, which only worked because we had already [moved to continuous delivery](/blog/from-release-candidates-to-continuous-deployment-player-cashier-journey).

That's why I keep coming back to the loop from the first article [The Critical Path Principles for Web Performance](/blog/critical-path-principles-for-web-performance): **measure, understand, build, repeat.** Measuring showed us the wait. Understanding showed us it was a wait for an exception. Only then did removing it become an easy decision, and one we could defend.

**The fastest step on the critical path is the one that doesn't run.**

But not everything can be removed. Without the customer's balance and their bank accounts, there's no payment. Those steps have to stay, so the question changes: if the customer needs it, how early can we start it? That's the second principle, and the next article.

*This article is part of a series based on [the talk I gave at React Alicante](/speaker/optimising-payment-frontend-critical-path-from-16s-to-under-3s), where you can also watch the recording and explore the slides.*
