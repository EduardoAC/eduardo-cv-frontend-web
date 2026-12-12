---
title: "Visual regression is not a design review"
description: "I changed what the factory uses as a design reference after regression checks preserved the wrong baseline."
summary: "Why verifying visual stability can preserve the wrong design."
date: "2026-12-05"
author: "Eduardo Aparicio Cardenes"
tags: []
image: "/images/blog/software-factory/visual-reference.webp"
imageAlt: "Comparing a new render with the previous implementation and with the approved design reference."
---

## When the baseline is wrong

When I started building the Software Factory showcase, one of the things I wanted to preserve was the visual identity of my website. The factory had already validated the page across different viewport sizes and themes. Its regression checks passed. Yet the result did not feel consistent with the work I had recently completed on my Blog, Speaking and Mentoring pages.

The issue was not that the regression test was wrong. It was answering a different question. It could tell me whether the implementation had changed, but not whether the existing implementation was the right reference in the first place.

I wanted the factory to distinguish between preserving an approved design and reproducing an older one. I also wanted to retain the background pattern that gives my website its own identity, without letting it compete with the content.

## Choose a design reference

The correction was therefore both visual and procedural. The showcase adopted the more recent editorial conventions, while the factory's review process gained an explicit requirement to establish the appropriate design authority before evaluating a change. Visual regression remains important, but it is now complemented by a review of design conformance.

In the corrected showcase I kept the background pattern in one strip outside the reading column. I used the Blog for reading hierarchy and compared the showcase with Speaking and Mentoring before reviewing the result across themes and viewports.

The lesson I take from this is that a test can pass and still leave the underlying question unanswered. Improving the factory means improving the questions it asks, not simply adding more tests.

[Review the Software Factory engineering evidence](/projects/software-factory#evidence-title)

## Related lesson

[Turning a prototype into a maintainable page](/projects/software-factory/learning/turning-a-prototype-into-a-maintainable-page)
