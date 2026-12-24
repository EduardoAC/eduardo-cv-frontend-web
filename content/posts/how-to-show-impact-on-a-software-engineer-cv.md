---
title: "Would You Hire Yourself Based on Your CV?"
seoTitle: "How to Show Impact on a Software Engineer CV"
description: "Learn how to tailor your software engineer CV to a job description, explain your contribution and demonstrate your impact with two practical examples."
date: "2026-12-23"
author: "Eduardo Aparicio Cardenes"
tags: ["Software Engineering", "Career", "Communication Skills", "Interview Preparation", "Mentoring"]
topic: "Engineering Leadership, Mentoring and Career Growth"
topicSlug: "engineering-leadership"
series: "The Three Cs of Communication"
seriesOrder: 2
image: "/images/blog/how-to-show-impact-on-a-software-engineer-cv/hero-eduardo-interviews-himself.webp"
imageAlt: "Eduardo interviews himself across a desk, reviewing his own CV under the question 'Would You Hire Yourself?'"
---

Imagine that you're looking for a plumber to install a new boiler in your house.

You receive a CV containing an extensive list of every screwdriver, spanner, wrench and power tool the plumber has used throughout their career. You also discover that they have experience installing bathrooms, repairing toilets and fixing leaking taps.

Fantastic.

But can they install my boiler?

![A plumber shows Eduardo a CV listing tools while Eduardo points to the faulty boiler.](/images/blog/how-to-show-impact-on-a-software-engineer-cv/plumber-cv-and-boiler.webp)

As software engineers, how often do we do exactly the same thing when writing our CVs?

This is something I see quite frequently when [mentoring engineers](/mentoring) looking for their next opportunity. We spend a considerable amount of time listing the technologies we've worked with, the positions we've held and the responsibilities we've had throughout our careers.

Meanwhile, the person reading our CV is trying to determine whether we can help them solve a particular problem.

## Would you invite yourself for an interview?

Open your CV and the job description for a position you'd love to apply for.

Now comes what I suspect might be the most difficult part of this exercise. Forget everything you know about yourself. 😅

You have the unfair advantage of having lived through every single experience described in that document. The person reading it hasn't.

When you read *'Migrated our application to AWS'*, you might remember the alternatives you explored with your colleagues, the constraints you were working under and why you decided to migrate one part of the application at a time. All I know is that you moved something to AWS.

Imagine that you convinced the team to migrate the application gradually and a colleague worked out how to do it without interrupting the service. You could both have written exactly the same sentence on your CVs.

Imagine I asked you to explain why you'd be a good fit for the position. How much of what you'd tell me could I have worked out by reading your CV?

## How to tailor your CV to a job description using the three Cs

In [How to Answer Interview Questions Without Rambling](/blog/how-to-answer-interview-questions-without-rambling), I shared a technique I came up with during a mentoring session, which I decided to call the three Cs of communication: clear, concise and connected.

During an interview, I can quite happily spend 20 minutes giving you context you never asked for. When writing my CV, I can leave out the very detail that would have prompted you to invite me for an interview in the first place.

Now, you might be wondering, *'Eduardo, how on earth am I supposed to practise active listening when the person reading my CV isn't even in the room?'*

Well, what have they already told you?

Imagine you came across the following sentence in a job description:

> We're looking for a frontend engineer to help us understand why our payment form takes so long to load and work with the team to improve it.

### Clear: What problem are they hiring me to solve?

Which words caught your attention? I could quite easily pick out *'frontend engineer'* and *'payment form'* and start listing all the payment platforms I've worked on.

However, two parts of that sentence would influence which experience I'd choose and how I'd describe it:

- *'Help us understand why'*: How did I go about investigating a performance problem when I didn't know what was causing it?
- *'Work with the team to improve it'*: What did I contribute, and what did we achieve together?

One experience immediately comes to mind. Our payment platform in Brazil was taking about 16 seconds to load at the 90th percentile. To complicate matters, the payment form was running inside somebody else's application.

Now, I appreciate that I've made my life considerably easier by writing the job description myself. 😅

What if all they'd given me was *'Experience building scalable, high-performance web applications'*? I'd still include the example from Brazil. I'd also make a note of something I'd quite like to ask them during the interview: *'How do you decide what's fast enough for your customers?'*

### Concise: Which details would help them decide?

I could start by giving you a list of technologies:

> <strong>Skills</strong> · JavaScript, TypeScript, React, Webpack, AWS, CloudFront, Web Vitals.

You might quite reasonably suggest that we have a look at the section of my CV describing my professional experience. Let's see what I've written there.

> Responsible for improving the performance of a payment platform used by customers in Brazil.

How much have you learnt about my ability to investigate your performance problem?

Here's what I'd write about that experience:

> Analysed the network waterfall to identify which requests had to finish before customers could see a payment form embedded in an iframe. Our team reduced the 90th-percentile loading time in Brazil from approximately 16 seconds to under three.

Why did I use two sentences? The first tells you what I investigated and how. The second tells you what we achieved as a team. Imagine everyone who worked on that project included the same result on their CV. Wouldn't you be curious to read each person's first sentence?

I've written about [using metrics to communicate business value](/blog/leveraging-metrics-to-communicate-business-value), and one question I'd ask myself before including a figure on my CV is, *'What can I actually claim on the strength of that measurement?'* Those loading times alone can't tell you whether more customers completed a payment.

#### What if I haven't measured the impact of my work?

Now, you might be thinking, *'That's all very well, Eduardo. You happen to know how long your application took to load before and after those improvements. I don't have that information.'*

Let's take those figures out of my CV and see what we're left with.

> Analysed the network waterfall to identify which requests had to complete before customers could see the payment form and which ones we could defer.

I'd still be quite interested in understanding how you worked out which requests could wait. For instance, how did you make sure that deferring a request wouldn't cause a problem a few seconds later when the customer tried to pay?

If you can explain what you discovered and what you did with that information, I'd start there. I certainly wouldn't invent a percentage simply because somebody suggested that every achievement on my CV should contain a number.

### Connected: What have they told me about their priorities?

Let's change a few words in the job description.

> We're looking for a frontend engineer to help our teams decide which performance improvements to prioritise and how to measure their impact.

Would you still lead with the network waterfall?

I'd probably start here:

> Worked with the team to prioritise improvements against a ten-second performance budget, using the results of each change to decide what to tackle next. Together, we reduced the 90th-percentile loading time of our payment platform in Brazil from approximately 16 seconds to under three.

![The payment platform's 90th-percentile load time in Brazil fell from 16 seconds to under three. Two CV examples highlight finding bottlenecks and prioritising improvements.](/images/blog/how-to-show-impact-on-a-software-engineer-cv/payment-performance-cv-examples.webp)

Interestingly enough, I haven't acquired any additional professional experience in the time it's taken me to rewrite those two sentences. What changed was the question I heard when I read each job description. In the first, it was, *'Can you help us find the problem?'* In the second, *'How would you help us decide what to tackle first?'*

## How much of my first job still belongs on my CV?

Having spent all this time suggesting what you could leave out of your CV, I thought it was only fair that I had a go at trimming some of my own work history. 😅

In 2008, whilst I was still at university, I started working as a junior software developer. Here's one way I could describe that experience:

> Developed graphical interfaces in C++ using Eclipse and cross-compiled the application using CodeWarrior.

I've managed to tell you which development environment I used in my last year at university and you still have absolutely no idea what I built. Let's try that again.

> Developed a TV guide in C++ that displayed programme information from a satellite feed so viewers could see what was on across all the channels.

Now, if you were looking for someone to develop software for a set-top box, I'd be quite happy to put the bit about cross-compiling back in.

### How would I describe the same work ten years later?

One of the advantages of keeping my website in Git is that I can go back and see what I wrote about myself in 2016. I'm beginning to wonder whether that's always an advantage. 😅

I worked on two websites for the same company. On my website, I described each project separately. By the time I put together my 2017 CV, I'd combined them into a single entry. Here's a sentence from each version, exactly as I wrote it, alongside what I'd write today if you were looking for someone to build a website your team could maintain.

<dl class="cv-comparison">
  <div>
    <dt>2016 · My website</dt>
    <dd>The support I provided was 6 months for changes.</dd>
  </div>
  <div>
    <dt>2017 · My CV</dt>
    <dd>Create basic CMS using high interactive elements as Drag and Drop menu selector, Settings panel for notifications, Customization of SEO parameters, etc.</dd>
  </div>
  <div>
    <dt>2026 · How I'd rewrite it</dt>
    <dd>As the sole developer on two websites, I built a content management system that let clients rearrange menus and change notification settings themselves. I provided six months of support for each site.</dd>
  </div>
</dl>

What I find particularly interesting is what disappeared between 2016 and 2017. I found room on my CV to tell you that the websites were compatible with Internet Explorer 6, but somehow the six months of support didn't make the cut.

If you were about to hand over the day-to-day running of your website to someone who'd never used a content management system, which of those two details would you be more interested in discussing?

For the role we discussed earlier, I might leave both websites out altogether. If I had room for one more sentence, I'd much rather use it to explain how we decided which requests we could defer in Brazil.

## What conversation would your CV start?

Choose one achievement from your CV and ask someone to read it alongside the job description. Resist the temptation to explain the project to them. Believe me, that last bit can be quite challenging.

Ask them three questions:

- What problem do you think I was trying to solve?
- What do you think I personally contributed?
- What would you like to ask me about it during an interview?

If you find yourself saying, *'Oh, but what I actually did was...'*, write down whatever comes next. That might be the sentence your CV is missing.

If you're doing this exercise on your own, put your CV aside for a couple of days. When you come back to it, underline the words that tell you what the problem was and what you contributed. Then jot down one question you'd like to ask the person who wrote them. Try to resist the temptation to give yourself credit for anything you haven't actually written down.

Now, read the job description and your revised CV again. Would you hire yourself based on what you've written?

If you're thinking, *'Well, Eduardo, I'd quite like to interview myself first'*, what would you ask? And which sentence on your CV made you curious enough to ask it?

And yes, I'd still include the relevant technologies. I'd just make sure the person looking for a plumber knows I can install their boiler.

## Would you like to go through your CV together?

If you're still wondering what to leave out, bring a job description and one paragraph from your CV to a [one-to-one mentoring session](/mentoring#booking). Feel free to remove any names or personal details. I'd quite like to read the paragraph before you tell me anything about the project.

I'll tell you what I think you did, and you can tell me what I missed. We can then rewrite the paragraph together and see whether it prompts the sort of question you'd love to be asked during an interview.

If you'd like to work together over several sessions, from choosing which experiences to highlight to practising how you'll talk about them, [get in touch about ongoing paid mentoring](/contact). Tell me which role you're aiming for and where you're getting stuck.
