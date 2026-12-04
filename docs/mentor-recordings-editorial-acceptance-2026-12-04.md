# Mentor recordings — editorial and pre-publication acceptance

- **Date:** 4 December 2026
- **Branch:** `feature/mentor-profile-experience`
- **Baseline:** `a33e9a321bc7ca409ac573f62052f9efb0c446b3`
- **Product commits:** `847461e` (canonical Speaking page and source artwork), `f8654e7` (Mentor story and resource row)
- **Scope:** the two existing Mentor recording sections, `/speaker/mentorship-at-scale`, and their direct discovery paths. No deployment.
- **Review mode:** same-context acceptance after a separate read-only comparison with the approved contract and frozen export.

## Source and content decisions

- LinkedIn displays Vishakha Motwani’s statement under her name. It contains the previously proposed sentence about strengths she had not seen in her own work and confirms the mentoring relationship and first-guest invitation. No republication permission was found, and the role “Host of The Unfiltered Engineer” was not necessary to the story. The quote is omitted. The featured section uses Eduardo’s first-person account from the same public episode post and links quietly to [Vishakha’s original statement](https://www.linkedin.com/posts/eacardenes_ep-1-can-ai-take-this-feat-eduardo-aparicio-activity-7493718985906057217-VBbU).
- [Dan Neciu’s publisher notes](https://neciudan.dev/takeaways/mentorship-at-scale-with-eduardo-aparicio-cardenes) identify Episode 6, 58 minutes, and cover unfamiliar problems, promotions and relationships, clear communication, mock interview role-swapping, Staff/Principal growth and burnout. The Mentor description and six canonical takeaways are original paraphrases of these themes, not quotations.
- The publisher page supplied the authentic 1920×1080 Mentorship at Scale artwork. Its historical role/employer wording is preserved in the image. The same local source is now the Speaking catalogue thumbnail and Mentor preview; responsive variants come from the existing image pipeline. The featured Vishakha still is the previously owner-approved image already used by Speaking.
- The supplied YouTube page did not expose a verifiable chapter list. Candidate timestamps were not published and no chapter links were added.
- Existing Mentor destinations remain `/speaker/can-ai-take-this#recording` and `/speaker/mentorship-at-scale#recording`; the canonical Scale page now has a contextual `/mentor-profile` return path. Original appearance title, date, ID, recording ID, metadata, reflection and related articles remain intact.

## Acceptance matrix

| Gate | Result | Evidence |
|---|---|---|
| E01 Editorial differentiation | PASS | Featured story presents the documented mentoring relationship; Scale is described through teaching themes and visitor value. |
| E02 Source fidelity | PASS | Original public statement and publisher notes verified; unauthorised testimonial quote and unverified role omitted. |
| E03 Authentic media | PASS | Speaking still and publisher Scale artwork are genuine source images with local responsive delivery. |
| E04 Mentor composition | PASS | Position, media/text order and both exact canonical recording anchors preserved. |
| E05 Educational completeness | PASS | Six concise takeaways added after the recording, beneath the unchanged reflection. |
| E06 Chapter accuracy | PASS | No chapter navigation is published because the available source did not verify timestamps. |
| E07 Ecosystem links | PASS | Mentor links to both recordings; Scale page links contextually back to mentoring; source links remain subordinate. |
| E08 Design consistency | PASS | Existing neutral theme tokens and bordered controls; resolved Speaking comparison and negative controls pass in light and dark. |
| E09 Regression protection | PASS | Mentor journey 9/9, protected Speaker suite 110/110, exact two article cards, analytics/consent, archive, booking, recognition and idle player verified. |
| E10 Learning and telemetry | PARTIAL | Separate tracked learning and local commits are included. Provider token/model-effort/tool counters and prompt start time are unavailable, so the requested actual usage benchmark cannot be completed. |

### Pre-publication gate carry-forward

The scoped change passes its product checks. Existing whole-page fallback gaps remain accurately labelled: V01 is the approved text-led hero pending a cleared portrait; V02 uses documented historical mentoring evidence rather than the six unsupported target metrics; V09 retains source-associated archive photos with provider failures falling back to initials. These were not changed by this iteration. V03 and V06 now use genuine episode imagery. V04, V05, V07, V08 and V10 remain as accepted in the previous handoff. V11 is supported by this export, browser suites and captures. V12 is partial only for unavailable usage telemetry. This is not a whole-page original-intent PASS, production check or deployment approval.

## Rendered evidence

Captures use the Node 24.14.0 static export with remote requests blocked; required local media was scrolled into view and decoded. The recording pages had no iframe before activation.

- Before, paired featured story: [light-theme comparison crop](/private/tmp/mentor-colour-alignment-2026-12-04/captures/comparison-light-featured.png)
- Before, paired Scale row: [light-theme comparison crop](/private/tmp/mentor-colour-alignment-2026-12-04/captures/comparison-light-recording.png)
- After, Mentor story and Scale row: [desktop light](/private/tmp/mentor-editorial-2026-12-04/mentor-story-1440-light.png), [desktop dark](/private/tmp/mentor-editorial-2026-12-04/mentor-story-1440-dark.png), [mobile light](/private/tmp/mentor-editorial-2026-12-04/mentor-story-375-light.png), [mobile dark](/private/tmp/mentor-editorial-2026-12-04/mentor-story-375-dark.png)
- After, canonical recording and takeaways: [desktop light recording](/private/tmp/mentor-editorial-2026-12-04/speaker-recording-1440-light.png), [desktop light takeaways](/private/tmp/mentor-editorial-2026-12-04/speaker-takeaways-1440-light.png), [desktop dark takeaways](/private/tmp/mentor-editorial-2026-12-04/speaker-takeaways-1440-dark.png), [mobile light takeaways](/private/tmp/mentor-editorial-2026-12-04/speaker-takeaways-375-light.png)
- Asset/decode and capture records: [`capture-summary.jsonl`](/private/tmp/mentor-editorial-2026-12-04/capture-summary.jsonl), [`speaker-capture-summary.jsonl`](/private/tmp/mentor-editorial-2026-12-04/speaker-capture-summary.jsonl)

## Checks

- Node 24.14.0: `npm run speaker:validate` — 15 appearances and 10 decks validated.
- Node 24.14.0: `npm run build` — passed; TypeScript passed in build. Image validation reported zero errors. Existing unrelated blog image-size and export-weight warnings remain.
- `npm run lint` — passed with zero warnings.
- `node --test tests/mentor-content.test.mjs tests/mentor-presentation.test.mjs` — 16/16 passed.
- `node --test tests/mentor-ecosystem.test.mjs` — 9/9 passed.
- `npm run test:speaker` — 110/110 passed, including all protected appearance pages.
- `node --test tests/speaker.test.mjs` — 10/10 passed, including canonical title/date/recording ID, responsive poster, six takeaways, idle player and return-path assertions.
- `MENTOR_DESIGN_BASE_URL=http://127.0.0.1:43144 node --test tests/mentor-design-consistency.test.mjs` — 2/2 passed, including five style negative controls.
- `git diff --check` — passed.

## Scoped score and measurement

**95/100 for the requested recording/story scope only.** Editorial differentiation, factual support, authentic imagery, responsive composition, direct recording paths and protected behaviour are evidenced. Five points are withheld because provider-side usage telemetry was unavailable. This is not a page-wide score; the pre-publication carry-forward above records the remaining whole-page fallback gaps.

| Scoped dimension | Weight / awarded | Basis |
|---|---:|---|
| Editorial differentiation | 15 / 15 | Human mentoring story and educational episode answer separate visitor questions. |
| Source fidelity and attribution | 15 / 15 | Public statement, host notes, role limits and publication-permission boundary checked. |
| Authentic media and association | 15 / 15 | Both previews use the correct original episode artwork, locally registered and decoded. |
| Educational completeness | 15 / 15 | Six original takeaways span the verified themes; no speculative chapters. |
| Visual and responsive fulfilment | 15 / 15 | Existing Speaking treatments; section captures at 1440/375 in light/dark. |
| Canonical routes and player privacy | 10 / 10 | Correct anchors, contextual return path, no duplicate or idle iframe. |
| Regression and acceptance evidence | 10 / 10 | Mentor, Speaking, consent, typography and negative-control checks passed. |
| Prompt telemetry | 0 / 5 | Provider usage/model-effort counters and elapsed prompt boundary unavailable. |

| Measurement | Value |
|---|---|
| Runtime | Node 24.14.0 for production export and primary checks |
| Actual model / reasoning effort | Unavailable in this execution environment |
| Input / cached / uncached tokens | Unavailable; no provider counters exposed |
| Output / reasoning tokens / provider total | Unavailable; not estimated |
| Tool invocation total | Unavailable; not reconstructed from chat messages |
| Prompt start / elapsed seconds | Start was not recorded; total elapsed unavailable |
| Corrective iterations | 5 test/assertion correction rounds; 2 screenshot-runner adjustments for memory and lazy image decode |
| Builds / browser captures | 2 production build invocations (final pass); 15 new PNG captures plus 2 before crops reused from the preceding accepted render |
| Exclusions | Earlier phase usage is non-overlapping historical work and is not included in this prompt record. Closeout and separate approval accounting are unmeasured. |

The complete local tree after the learning/report/handoff commit is recorded in Git history; no push, merge or deployment was made.
