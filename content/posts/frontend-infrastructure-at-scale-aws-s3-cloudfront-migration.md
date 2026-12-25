---
title: "Frontend Infrastructure at Scale: Migrating AWS S3 and CloudFront Without Customer Disruption"
description: "A real-world frontend infrastructure migration story about moving critical payment delivery from shared AWS S3 and CloudFront resources to owned, auditable, jurisdiction-aware infrastructure using Terraform, hosted zones, feature flags, and progressive rollout."
summary: "How we moved a critical payment frontend from shared AWS S3 and CloudFront delivery to owned, auditable, jurisdiction-aware infrastructure without customer disruption."
date: "2026-06-28"
author: "Eduardo Aparicio Cardenes"
tags: ["Frontend Architecture", "AWS", "CloudFront", "S3", "Terraform", "Platform Engineering"]
topic: "Frontend Architecture and Platform Design"
topicSlug: "frontend-architecture"
slug: "frontend-infrastructure-at-scale-aws-s3-cloudfront-migration"
image: "/images/blog/frontend-infrastructure-at-scale-aws-s3-cloudfront-migration/hero-frontend-infrastructure-at-scale-aws-s3-cloudfront-migration.png"
imageAlt: "Technical illustration of a frontend infrastructure migration from shared cloud delivery to isolated jurisdiction-owned S3 and CloudFront paths for payment customers."
---

The most successful infrastructure migration is usually the one nobody notices.

There is no new button, no redesign, no visible product feature, and no customer-facing announcement that makes people say, "nice, the infrastructure is better now." There is only a quiet change underneath the surface of the product. A change that, if it goes well, disappears completely into the customer experience. A change that, if it goes wrong, can block the one journey the whole system exists to support.

In our case, that journey was payments.

The Player Cashier is the frontend experience responsible for money moving in and out of the product. It runs across web desktop, mobile web, Android, and iOS through an embedded iframe, which means the same experience has to behave correctly inside browsers, native WebViews, different domains, different jurisdictions, and different operational realities.

That is what made this frontend infrastructure at scale rather than a simple hosting change: we were migrating AWS S3 and CloudFront delivery without customer disruption while the cashier was still serving real payment journeys.

When this experience works, nobody thinks about the infrastructure behind it. Customers deposit, withdraw, authenticate, confirm, and continue with their journey. But when it fails, everybody notices very quickly. That is the reality of payment systems. A broken payment flow is not just a broken screen. It can affect revenue, customer trust, support teams, commercial teams, and incident response.

The AWS pieces mattered, but the risk was moving a live payment journey while customers still depended on the old path. The practical boundaries were ownership, CSP and origin validation, hosted-zone URLs, and whether we could roll back without asking customers to pay the price of our architectural evolution.

## The architecture that got us here

The old architecture was not wrong.

That is important to say, because after a migration is finished it is very easy to look back at the previous system and describe it as if it was obviously broken. Most of the time, that is not true. The previous architecture usually made sense for the company, the team, and the scale that existed when it was created.

Our frontend infrastructure had grown around a shared delivery model. The application was generated as static assets, uploaded to S3, and distributed through CloudFront.

```mermaid
flowchart LR
  accTitle: The original frontend delivery pipeline
  accDescr {
    The build uploads static assets to an S3 bucket. CloudFront distributes them from the bucket to customers.
  }

  A[Build] --> B[S3 Bucket]
  B --> C[CloudFront]
  C --> D[Customer]
```

For a static frontend application, this is a very reasonable model. It is simple, fast, cost-effective, and it lets you serve assets close to the customer without introducing a complex runtime layer. For a long time, it did exactly what we needed.

By the time we reached this migration, we had already taken one important step away from containerised static delivery. I wrote about that earlier move from Nginx containers to CloudFront in [Moving from Nginx to AWS CloudFront](/blog/moving-from-nginx-to-aws-cloudfront), where the goal was reducing cost and deployment complexity. The work in this article starts later in the story, when that same CDN-based delivery model had become part of a critical payment journey.

The complexity did not come from S3. The complexity did not come from CloudFront.

The complexity came from growth.

As the product expanded across more jurisdictions, the same shared infrastructure started carrying more responsibility. More markets. More configuration. More routing rules. More security policies. More assumptions. More people involved. More ways for a change in one place to affect something that was never meant to be touched.

What was once simple started becoming harder to reason about and once a payment experience becomes harder to reason about, you have a problem.

## Why shared AWS frontend infrastructure stopped scaling

The Player Cashier resolves a lot of its behaviour from the customer context. The URL matters. The environment matters. The jurisdiction matters. The runtime configuration matters.

That model gave us flexibility, but it also created coupling.

Several jurisdictions could depend on the same shared infrastructure resources: shared S3 buckets, shared CloudFront distributions, shared routing assumptions, shared security policies, shared operational ownership, shared access patterns, and shared billing visibility.

On paper, this can look efficient. Fewer resources, less duplication, one place to manage everything.

But infrastructure efficiency is not only about reducing the number of resources you have. It is also about reducing the amount of risk each resource carries.

That is where the old model started showing its limits. If a shared CloudFront distribution is misconfigured, the impact is not necessarily limited to one jurisdiction. If a Content Security Policy change is wrong, it can affect more than the market it was intended for. If a certificate renewal process depends on manual ownership and something is missed, the customer impact can become very real very quickly.

That risk became more concrete once we had seen how edge behaviour can amplify frontend failures. In [Mitigating Cache Poisoning in AWS CloudFront](/blog/mitigating-cache-poisoning-in-aws-cloudfront), I wrote about a case where the CDN cache itself became part of the incident. The lesson carried into this migration: shared edge infrastructure is powerful, but its blast radius has to be designed deliberately.

The bigger risk was usually more ordinary: a manual change, unclear ownership, a forgotten assumption, a security policy that had accumulated over time, or a production access surface wider than it needed to be.

That is the uncomfortable part of infrastructure work. Many of the most dangerous failures are not dramatic. They are boring. They live in the places where ownership is unclear, where historical configuration has accumulated, and where manual operations still exist because "that is how it has always worked."

## Why this became necessary

We did not start this migration because we wanted to use Terraform. We did not do it because creating new AWS accounts sounded exciting. We did not do it because "platform engineering" is a nice phrase to put in a presentation.

We did it because the existing model was optimising for a reality that had changed.

The original architecture optimised for shared delivery. The new reality needed owned delivery.

Some of that pressure was technical. Some of it was operational. Too many people needed access to shared frontend AWS accounts. Too many important details still depended on manual setup, historical knowledge, or configuration that was harder to audit than it should have been. Certificate renewal issues had already shown how small ownership gaps can become real customer risk when they sit in front of a critical journey.

Those access, manual setup, and certificate ownership problems made the drivers clearer: changes needed to be reviewable, production access needed to be narrower, and ownership needed to be visible before the next incident exposed the gap for us.

We wanted infrastructure changes to be reviewable. We wanted fewer people to need direct AWS access. We wanted to reduce manual setup. We wanted a clearer audit trail. We wanted better cost attribution. We wanted to reduce the blast radius of unrelated frontend changes. We wanted every jurisdiction to become easier to support, evolve, and reason about.

Most importantly, we wanted the infrastructure behind the Player Cashier to reflect the criticality of the experience it was serving.

Payments are not just another page. At the scale we operate, even a small infrastructure mistake can become expensive very quickly. So the question was not simply, "how do we move some resources into a new AWS setup?"

So the question became:

How do we move from shared frontend infrastructure to owned, auditable, jurisdiction-aware delivery without creating customer disruption?

That question shaped the whole migration.

## Moving from shared S3 and CloudFront to jurisdiction-owned delivery

The biggest architectural shift was deciding that the new unit of delivery should be the jurisdiction.

That sounds simple, but it changes the way you think about the whole system. Instead of treating the Player Cashier as one shared infrastructure estate with accumulated configuration, each jurisdiction would follow a repeatable infrastructure pattern.

Each jurisdiction could have its own dedicated S3 bucket, its own CloudFront distribution, its own Terraform configuration, its own CSP, its own routing boundary, its own monitoring view, and a clearer ownership model.

The new shape looked closer to this:

```mermaid
flowchart LR
  accTitle: Shared delivery compared with jurisdiction-owned delivery
  accDescr {
    In the old model, jurisdictions A, B and C all deploy to shared S3 buckets behind one shared CloudFront distribution, which serves every customer. In the new model, each jurisdiction has its own S3 bucket and its own CloudFront distribution, which serves only that jurisdiction's customers.
  }

  subgraph Old["Old model: shared frontend infrastructure"]
    A1["Jurisdiction A"] --> S["Shared S3 Buckets"]
    A2["Jurisdiction B"] --> S
    A3["Jurisdiction C"] --> S
    S --> C["Shared CloudFront Distribution"]
    C --> U1["Customers"]
  end

  subgraph New["New model: jurisdiction-owned delivery"]
    B1["Jurisdiction A"] --> S1["S3 A"] --> C1["CloudFront A"] --> U2["Customers A"]
    B2["Jurisdiction B"] --> S2["S3 B"] --> C2["CloudFront B"] --> U3["Customers B"]
    B3["Jurisdiction C"] --> S3["S3 C"] --> C3["CloudFront C"] --> U4["Customers C"]
  end
```

_The migration was not about creating more infrastructure for the sake of it. It was about moving from shared risk to jurisdiction-owned delivery boundaries._

Yes, this creates more resources. But more resources are not automatically a problem.

In our case, the meaningful cost was driven mostly by usage, not by the mere existence of another S3 bucket or CloudFront distribution. The extra infrastructure was a deliberate trade-off: a little more infrastructure surface in exchange for a lot less operational coupling.

For this payment journey, that trade-off was worth it because smaller infrastructure boundaries meant smaller failure boundaries.

Because at scale, the cheapest architecture is not always the one with the fewest resources. Sometimes the cheapest architecture is the one that fails in the smallest possible way.

## Terraform was not the story. Reviewability was.

The first practical step was reducing manual effort.

Manual infrastructure changes are risky because they are hard to review, hard to reproduce, and easy to forget. They also create organisational dependency: the person who knows where to click, the person who remembers the old setup, the person who knows which historical configuration should not be touched.

That does not scale.

So we introduced Terraform as the foundation of the new model. Terraform allowed us to describe the infrastructure as code. Buckets, CloudFront distributions, permissions, routing, policies, and environment-specific resources could be defined, reviewed, versioned, and applied consistently.

It moved infrastructure changes out of the AWS console and into pull requests, reviews, and version history. Buckets, CloudFront distributions, permissions, routing, policies, and environment-specific resources became part of the same engineering workflow as the application.

This mattered because the goal was not to create one new environment manually. The goal was to create a pattern. If we could create one jurisdiction reliably, we needed to be able to create the next one with the same level of confidence.

That is the value of deterministic infrastructure. Not because it removes all complexity, but because it makes complexity visible, reviewable, and repeatable.

## Dedicated AWS accounts

The next boundary was the AWS account itself.

The old model lived in a broader shared frontend AWS ecosystem. That meant more people had administrative access for different reasons, across different parts of the platform. For a critical payment experience, that was not the ownership model we wanted.

So we created dedicated AWS accounts for the Player Cashier: one account for non-production environments and one account for production environments.

This gave us a cleaner separation between validation and live customer traffic. It also reduced the number of people who needed direct access to production infrastructure.

That is not about distrust. It is about reducing the attack surface.

Every additional admin account is another possible path for accidental change, credential compromise, or unclear ownership. The more critical the system, the more intentional access needs to become.

Dedicated accounts also made billing and responsibility easier to understand. The Player Cashier infrastructure was no longer hidden inside a wider shared account. It had a clearer home, clearer ownership, and clearer operational boundaries.

That sounds simple, but it is not.

Clear ownership is one of the hardest things to retrofit into a growing system.

## Hosted zones and the right kind of ownership

The DNS layer was another important part of the migration.

Before the change, the Player Cashier lived under a broader website domain structure. That worked, but it also meant the payment experience was still coupled to the wider web ecosystem.

The new model introduced delegated hosted zones for cashier-owned domains. The Player Cashier did not need to own the wider website domain, but it did need to own the domain boundary used by the payment journey.

Production cashier domains could live inside the production cashier account. Non-production cashier domains could live inside the non-production cashier account. Jurisdiction-specific routing could be managed inside the cashier boundary, while the broader website domain could continue to be owned elsewhere.

That distinction matters. Good architecture is not always about centralising ownership. Sometimes it is about delegating ownership to the place where responsibility actually lives.

The Player Cashier team did not need to own the entire website domain ecosystem. But it did need to own the delivery boundary for a critical payment journey.

## Creating resources was the easy part

Creating the infrastructure was not the hardest part.

Moving a critical payment path safely was the hard part.

By the time the new infrastructure existed, we still had several challenges. The old and new architectures needed to stay in sync during the transition. Legacy URLs needed to keep working while the new path was being proven. Consumers needed explicit support for hosted-zone URLs. Environment detection had to avoid non-production falling through to production. CSP had to be correct per jurisdiction and environment. Web, iOS, and Android validation had to be coordinated. The rollout needed to be reversible. Monitoring needed to give confidence without giving everyone direct AWS console access.

This is where migrations often become risky. Not because the target architecture is wrong, but because the transition path is underdesigned.

A good migration is not only about where you want to end up. It is about how safely you can move while the business keeps running.

## Keeping the old and new worlds in sync

The safest migration path was not a big bang.

We needed the old and new infrastructure to coexist. The legacy infrastructure would continue serving customers. The new infrastructure would receive the same assets and stay ready. Both worlds needed to remain in sync while we proved the new path.

Because we already operate with continuous deployment, this was especially important. Developers continue shipping changes. The application continues evolving. The migration cannot ask the whole organisation to stop while infrastructure catches up.

So we extended our CI pipeline to deploy to both infrastructures.

```mermaid
flowchart TD
  accTitle: Deploying one build to both infrastructures
  accDescr {
    One application build goes through CI on GitHub Actions, which deploys it twice. The legacy deployment goes to the shared S3 and CloudFront and is served at the legacy URL. The new player cashier deployment goes to the jurisdiction's S3 and CloudFront and is served at the hosted-zone URL. Both URLs lead to the same customer experience.
  }

  A["Application Build"] --> B["CI / GitHub Actions"]

  B --> C["Deploy to Legacy Infrastructure"]
  B --> D["Deploy to New Player Cashier Infrastructure"]

  C --> E["Shared S3 + CloudFront"]
  D --> F["Jurisdiction S3 + CloudFront"]

  E --> G["Legacy URL"]
  F --> H["Hosted-Zone URL"]

  G --> I["Customer Experience"]
  H --> I
```

_The safest migration path was not replacing the old world immediately. It was keeping both worlds in sync until the new one had proven it could behave exactly like the old one._

The same application assets were published to the old path and the new path. This gave us a safety net because the new infrastructure could be validated using real builds, real deployment flows, and real production-like behaviour before customers depended on it.

That was the principle:

Do not replace the old world until the new world has proven it can behave exactly like it.

## Feature flags as the migration control plane

Keeping the assets in sync was only half of the problem. We also needed a way to decide which infrastructure a customer should use.

That decision had to be dynamic, reversible, and safe per environment and jurisdiction. So we introduced a configuration mode that allowed the Player Cashier to decide between the legacy path and the new hosted-zone path.

```ts
cashierUrlMode = 'legacy' | 'hosted-zone'
```

The legacy mode pointed to the existing infrastructure. The hosted-zone mode pointed to the new infrastructure. This was connected to feature flags, which allowed us to control traffic without redeploying the application.

That meant rollout was no longer tied to a deployment.

If we wanted to enable one jurisdiction, we could do it deliberately. If we saw something unexpected, we could roll back without asking the team to ship an emergency deployment during an incident.

```mermaid
flowchart TD
  accTitle: Choosing the cashier URL with a feature flag
  accDescr {
    When a customer opens the player cashier, the app resolves the environment and jurisdiction, then reads the cashierUrlMode feature flag. In legacy mode it uses the legacy cashier URL on the shared S3 and CloudFront. In hosted-zone mode it uses the new URL on the jurisdiction's own S3 and CloudFront. Both lead to the payment journey, which is monitored and validated. If no issue is detected, the rollout expands. If an issue is detected, the feature flag rolls back to the legacy URL.
  }

  A["Customer Opens Player Cashier"] --> B["Resolve Environment + Jurisdiction"]
  B --> C["Read cashierUrlMode Feature Flag"]

  C -->|legacy| D["Use Legacy Cashier URL"]
  C -->|hosted-zone| E["Use New Hosted-Zone URL"]

  D --> F["Legacy S3 + CloudFront"]
  E --> G["Jurisdiction-Owned S3 + CloudFront"]

  F --> H["Payment Journey"]
  G --> H

  H --> I["Monitoring + Validation"]
  I --> J{"Issue Detected?"}

  J -->|No| K["Expand Rollout"]
  J -->|Yes| L["Rollback via Feature Flag"]
  L --> D
```

_Feature flags turned the migration from a one-way release into a controlled operational switch._

In this migration, the feature flag mattered because it let us move traffic back without a redeploy. That is a very different kind of safety when the path being moved is a payment journey.

## Testing the boundary, not just the UI

Frontend testing at scale cannot only be about components.

I had already been moving towards that outside-in testing mindset in payment work. In [Testing Payment Flows with Outside-In Testing](/blog/testing-payment-flows-with-outside-in-testing-part-2), I described why confidence in a cashier does not come only from proving that components render. For this migration, that lesson became very practical: the important risks lived where the customer journey met URLs, feature flags, APIs, providers, WebViews, and runtime configuration.

Components matter, of course. But many of the failures that hurt customers happen at the boundaries: URLs, initialisation, runtime configuration, APIs, origins, CSP, WebViews, CDN behaviour, authentication, and environment detection.

For this migration, the URL was a critical boundary. The Player Cashier needed to behave the same whether it was loaded from the legacy infrastructure or from the new hosted zone.

So before moving customer traffic, we validated the new path across environments. QA helped verify the critical journeys. Each jurisdiction needed to be checked. The same application version needed to work through both delivery paths.

The goal was not just to prove that the new infrastructure existed. The goal was to prove that customers could not tell the difference.

For a payment journey, page load was not enough evidence.

## Running in production before sending traffic

One of the best decisions we made was allowing the new infrastructure to exist in production before it served customer traffic.

The new infrastructure was deployed, kept in sync, and validated, but customers were still using the legacy path. This gave us time to discover the kind of issues that only appear when a system touches real production boundaries.

For example, we found backend assumptions around allowed origins. That was not really a bug. It was a security control doing its job. The backend expected requests to come from known origins. Once the hosted-zone URLs existed, those origins needed to be explicitly supported.

CSP exposed the same kind of detail. A policy could be correct for the legacy URL and still be wrong for the new hosted-zone URL. It had to be correct per jurisdiction and per environment, because the cashier does not run in one abstract production. It runs through concrete market, domain, provider, and embedding combinations.

That meant the migration crossed more boundaries than the frontend. We needed to make sure that the new hosted-zone path worked with Server-Sent Events, push notifications, money-in journeys, money-out journeys, origin validation, CSP rules, and both web and native consumers.

This is where the project stopped being "frontend infrastructure" in the narrow sense. It became a system migration across frontend, infrastructure, backend, security, QA, commercial validation, and monitoring.

Each team touched a different part of the same boundary.

## The runbook was part of the architecture

Before rollout, we created a runbook.

This was not bureaucracy. It was risk management.

The runbook made the change explicit. Why are we doing this? What exactly is changing? Which jurisdictions are affected? What are the risks? What are the mitigations? How do we validate before rollout? How do we validate after rollout? Who needs to be involved? What dashboards do we watch? What is the rollback path?

When a change can affect a payment journey, stakeholders need more than confidence from the engineering team. They need a plan they can inspect. They need to understand the risk. They need to understand the mitigation. They need to know what happens if something does not behave as expected.

A good runbook does not slow the team down. It helps the team move without relying on heroics.

## Rollout: start small, learn, expand

The rollout was incremental.

We started with web. We started with lower-risk jurisdictions. We validated. We observed. We expanded. Then we moved towards larger markets.

The pattern looked like this:

```mermaid
flowchart LR
  accTitle: The rollout cycle
  accDescr {
    Prepare, sync the old and new infrastructure, validate critical journeys, enable the smallest rollout and observe production signals. If the rollout is healthy, expand it and then complete the migration. If it is not, roll back safely and validate the critical journeys again.
  }

  A["Prepare"] --> B["Sync old and new infrastructure"]
  B --> C["Validate critical journeys"]
  C --> D["Enable smallest rollout"]
  D --> E["Observe production signals"]
  E --> F{"Healthy?"}
  F -->|Yes| G["Expand rollout"]
  F -->|No| H["Rollback safely"]
  H --> C
  G --> I["Complete migration"]
```

At every stage, the feature flag gave us a rollback path. That matters because a migration without rollback is a bet. A migration with rollback is a controlled change.

Those two things feel very different when the system handles payments.

The native work continued in parallel because iOS and Android needed support for the new hosted-zone URLs inside their WebViews. That meant web rollout could move ahead while native validation continued on its own path.

This is another important part of real migrations: not every consumer moves at the same speed. The architecture has to allow that.

Backwards compatibility was not an optional detail. It was the safety net.

## Observability without opening the console to everyone

Another important part of the new model was observability.

If fewer people have direct AWS access, the system still needs to be visible. You cannot reduce access by making the system harder to support.

So we relied on dashboards and monitoring instead of asking everyone to open the AWS console. CloudFront health could be observed centrally. Payment behaviour could be checked through business reporting. Errors could be monitored through frontend observability tools. Queries could be tailored when needed to validate specific rollout scenarios.

That was the balance we needed: less direct production access, but more operational visibility. Security should not make teams blind. It should make the right information available through safer paths.

## The outcome

The new infrastructure moved the Player Cashier from shared AWS infrastructure to owned, auditable, jurisdiction-aware delivery. The result was not just a different AWS setup. It was a stronger operating model.

We gained clearer ownership, better auditability, fewer manual AWS changes, smaller operational blast radius, better cost attribution, dedicated production and non-production boundaries, jurisdiction-specific CSP, better support for jurisdiction-specific evolution, safer access patterns, a repeatable infrastructure template, and better observability without broad AWS console access.

At the time of the rollout, the new CDN infrastructure was already handling hundreds of requests per second and growing.

Most importantly, the migration completed with zero production incidents.

Customers do not care that you migrated your infrastructure.

They care that they never noticed you did.

## What this taught me as a frontend engineer

This project reinforced something I have felt more and more as my career has progressed.

Frontend engineering at scale does not stop at the browser.

The UI still matters. The customer journey still matters. The code still matters. But the responsibility becomes wider.

You need to understand where your application is hosted, how it is deployed, how it is cached, how it is secured, how it fails, who owns it, who can change it, who pays for it, and who gets paged when something breaks.

That is the difference between delivering features and owning a system.

In this migration, the most important decisions were not only technical decisions. They were boundary decisions. Where should ownership live? Where should access be reduced? Where should cost be attributed? Where should failure be isolated? Where should traffic be controlled? Where should rollback happen?

Those are the questions that make architecture real.

## Final thought

The old architecture was not a failure. Looking back at the work that came before this migration, it made sense for the stage the product was in. The infrastructure had grown gradually, jurisdiction by jurisdiction, across markets such as Serbia, Poland, Brazil, and others. For a while, that model was enough. Manual changes were manageable, shared infrastructure was practical, and the complexity was still small enough to reason about.

However, that stage helped us reach a point where the organisation, the product, and the operational reality had changed. Once that happened, the architecture also had to change with it.

Proposing and driving this change was not only a technical exercise. It required alignment across different parts of the organisation, support from teams outside frontend, and enough patience to build confidence step by step through the quarter. The work was not just about creating new AWS resources. It was about creating a migration path that others could trust.

That is the part I wanted to share from this experience. The important lesson is not only how we moved from shared S3 and CloudFront delivery to hosted-zone, jurisdiction-owned infrastructure. It is the methodology behind the transition: start from the customer reality, understand where the current architecture no longer matches the stage of the company, and design the next version so it supports scale without putting the existing customer journey at risk.

Architecture is not something you design once and preserve forever. It has to keep reflecting the reality of the business. When the reality changes and the architecture does not, complexity starts leaking into ownership, delivery, security, support, and customer experience.

In this migration, the important work was keeping the payment journey alive while the delivery model changed underneath it. The old URL still had to serve customers. The new hosted-zone path had to prove itself. Backend origin checks, CSP, monitoring, WebViews, and rollback all had to line up before the migration could be considered safe.

That is the part I will carry forward: once frontend infrastructure sits in the payment path, it is no longer only delivery. It is part of how you manage customer risk.

[Watch the eight-step AWS frontend infrastructure migration playbook](/speaker/aws-multi-tenant-frontend-migration-from-console-to-terraform).

If you are working through a similar frontend architecture or platform migration problem; it's something you are working through, feel free to connect with me on [LinkedIn](https://www.linkedin.com/in/eacardenes/) or through my [ADPList mentoring profile](https://adplist.org/mentors/eduardo-dev). I am always happy to compare notes with people dealing with these kinds of trade-offs in real systems.
