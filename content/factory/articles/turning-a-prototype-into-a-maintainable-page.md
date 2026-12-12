---
title: Turning a prototype into a maintainable page
description: What I learnt about taking an approved prototype into production code and editing factory articles through the Blog pipeline.
date: "2026-12-05"
author: Eduardo Aparicio Cardenes
tags: []
image: /images/blog/software-factory/visual-reference.webp
imageAlt: Comparing a rendered page with a prior implementation and with the approved design reference.
---

## Carry the design decision into the code

I used an approved prototype to define how readers should encounter the Software Factory. The learning loop comes first. The figures that follow let readers inspect the evidence behind the story. The prototype fixed that reading order and the relationship between the sections. The website supplied the theme, navigation and typography, while the existing telemetry supplied the chart values.

The previous overview gave one reconciled execution its own view. I wanted the new [overview](/projects/software-factory) to show the four measured prompts from the original Evolution delivery while preserving the narrower series in [analytics](/projects/software-factory/analytics). The difference matters when changing periods. Four measurements on one day give me four bars in the execution view and one observed bucket in the day view. The average still describes one day.

## Give writing and measurements their own source

The existing learning articles kept their paragraphs in TypeScript. I moved the prose into Markdown and reused the Blog’s article build and layout. Headings now drive the contents list, and the pipeline handles the cover and reading width. I can edit the explanation in one Markdown file. The original Evolution figures still come from the validated projection.

## See what the next comparable edit costs

The [original Evolution case study](/projects/software-factory/learning/building-the-software-factory-with-the-software-factory) retains its measurement boundary. I registered this delivery separately as `software-factory-visual-editorial-v1.0.0`. The investment includes implementing and reviewing the overview and moving the existing articles. To see whether reuse pays off, I would compare future article edits with similar scope and review requirements. I would count implementation, checks and retries through the accepted outcome.

## Related lesson

[Visual regression is not a design review](/projects/software-factory/learning/visual-regression-is-not-a-design-review)
