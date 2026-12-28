# Mentor profile implementation handoff

**Phase 4 and final integrated local acceptance passed at runtime commit `1e1121a`.** Phase 3 was accepted at `4c91aaf`. Phase 2 remains accepted at `e961210` with the owner’s Q04 amendment. Continue sequentially on `feature/mentor-profile-experience` under the autonomous implementation brief. Phase 0 accepted baseline `16e187f` follows verified main `c78f4bbc08e18f8bf811198376b5c7eda45b9cb5`. The owner pack stays local. Node 24.14.0 is the validated runtime.

## Phase 1 implementation and evidence

- `app/mentor-profile/testimonial-catalogue.json` binds 24 immutable IDs to exact legacy record fingerprints, publication states and categories. `lib/mentoring/testimonials.ts` validates identity, date, source and asset rules. The default public projection accepts approved records only. The existing route opts into continued legacy display. Keep that distinction and never include pending or withdrawn records. All 24 source rows retain their original role/date/quote/rating, including repeat sessions, two rating-only rows and the bilingual record.
- The route replaced 24 external avatar references with decorative initials and added 24 permanent `#testimonial-…` anchors. The approved local photo map is empty. On a direct visit the old CSS reveal opens a targeted collapsed card without JS. The phase retained grouping, layout, certificate and existing booking interaction. Thirteen records have carefully scoped outcome categories. Leave the other eleven accessible under All.
- `lib/mentoring/evidence.ts` keeps the historical letter, six pending impact candidates, source-backed featured story and separately unknown booking eligibility. The accepted Phase 2 uses the authorised text-led hero and the pack’s text-led recording row. Add approved future artwork via the route media map. Featured-story artwork and the exact quote remain pending.
- Q02, Q03 (data), Q06 (Phase 1 evidence) and focused Q09 passed. Six native tests cover all rows, reordering, mutations, duplicates, privacy and assets. TypeScript, scoped ESLint and the real local Next no-JS check passed. Review was same-context. No full build or baseline recapture. [Phase 1 report](../../docs/audits/2026-12-03-mentor-profile-phase-1.md) · [Frozen evidence](/private/tmp/mentor-phase1-2026-12-03.0TFBhS/freeze-sha256.txt)

## Preserve and reconcile

- `app/mentor-profile/` has 24 legacy records (8 ADPList, 16 Mentoring Club). All 24 match the exported cards. Preserve 22 written reviews, two rating-only records, one English/Spanish review, dates, historic roles, source tags, and distinct repeat sessions. Five display-name labels recur. No same-name, same-normalised-prose duplicate or individual review ID/permalink was found.
- All 24 avatar references are remote (17 unique URLs), with no matching local public filenames. Keep the already published Mentoring Excellence Letter reachable. Obtain and record permissions privately before new copies of reviews and photos. Use initials for missing or unapproved photos.
- The legacy archive shows six cards initially. The Phase 1 CSS reveal also exposes direct anchor targets with JS off. Add keyboard disclosure, filter reset and native booking links in Phase 2.
- Keep Home’s Mentor card, About’s mentoring link, the global footer entry and /mentor-profile in the sitemap. The legacy title and description are present. Canonical and OG/Twitter output belong in Phase 3.

## Owner composition for Phase 2

**Hero → Mentoring impact → Featured mentoring story → How can I help you grow? → My approach to mentorship → Mentoring beyond the session → What mentees say → Booking.** Reopen both owner-selected PNGs and the full concept. The selected compositions and CONTENT.md govern acceptance. The concept shows hierarchy. Real site styling supplies type, colour, spacing and responsive behaviour.

- **Hero.** Retain the eyebrow, H1, both exact paragraphs and both CTAs to `#booking` and `#testimonials`. Stack text then photo on small screens. The mentor card is illustrated. The local graduation portrait is historical and the Alicante photograph is an event image. Use the authorised text-led hero until a contemporary portrait and crop are approved for reuse. Include the language detail only when currently verified.
- **Impact.** None of the six proposed KPI values qualifies as stated. Preserve the planned second position and get owner review for the pack’s conditional zero-metric treatment if needed. The existing 20 July 2025 Mentoring Club letter documents 35 historical sessions, Certified Mentor and Outstanding Mentor badges, and an average of 5.0/5.0 with unknown response denominator. Preserve the letter and omit unsupported current or aggregate claims.
- **Featured story.** Keep it separate. `/speaker/can-ai-take-this#recording` supports the first-guest relationship and August 2026. Its local 1280×720 publisher thumbnail shows both people. Confirm permission for this reuse or an authentic preferred still. No authorised Vishakha quote or individual source was located. Use the sourced story and recording link with the pack’s permission fallback.
- **Resources.** Dedicated Mentorship at Scale media/text recording row, then exactly two equal Article cards on desktop. Stack in the same order on mobile. The export verifies `/speaker/mentorship-at-scale#recording` and both canonical titles/paths in CONTENT.md. No permitted poster was found. Use the accepted text-led recording row, with a 16:9 image slot when approved art becomes available. Keep both cards, full text and order. No idle player.
- **Booking.** ADPList’s public profile and 45-minute listing were reachable. Live slots and eligibility were unverified. Mentoring Club’s saved profile timed out. Keep the Club attribution and omit its booking CTA until verified. Use the pack’s contact fallback if there is no confirmed booking destination.

Use the Speaking hero’s measure, featured media-left layout, and archive and invitation spacing. Reuse the responsive image pipeline, theme tokens and `styles/utilities/_editorial.scss` primitives. Keep mentor curation and archive behaviour local to the route. Protect Speaking archive, filtered archive and invitation if shared styling changes.

## Phase 2 acceptance and next dispatch

Q02, Q03, amended Q04, Q05, Q06 and focused Q09 passed on the frozen local candidate. Six responsive theme checks, three negative controls and exact fidelity for 24 archive records passed in same-context review. No images were added. Factory commit `22b22bd` records the dark-theme contrast correction validated against the original axe result. [Phase 2 accepted report](../../docs/audits/2026-12-03-mentor-profile-phase-2.md) · [Frozen evidence](/private/tmp/mentor-phase2-accept-2026-12-03.on7WJJ/freeze-sha256.txt)

## Phase 3 acceptance and next dispatch

Q07, Q08 and focused Q09 passed. Article commits `e03d9f2`, robots ownership `fdc7b0d`, metadata and consent actions `4c91aaf`. Factory commit `c438658` records the reproduced duplicate route failure. Existing Speaking and About source stayed intact. The 11 observed local commands used only consented action, bounded category/reveal/resource/platform values, and stable surface. No click counts were reported as booking outcomes. [Phase 3 report](../../docs/audits/2026-12-03-mentor-profile-phase-3.md) · [Frozen evidence](/private/tmp/mentor-phase3-2026-12-03/freeze-sha256.txt)

## Phase 4 release checkpoint

Q01–Q10 PASS in same-context integrated review. Q11 NOT RUN and Q12 DEFERRED. The final native export passed image validation after explicit dimensions reached the image render points. The export has all 24 exact testimonial records, all six reviewed viewport/theme combinations, consent-gated events and 24 byte-identical protected Speaking screenshots. The historical crawler policy is byte-identical. The font guard and factory guidance commit is `a0e422f`; earlier factory changes `22b22bd` and `c438658` remain valid. Full export and runtime inputs are unchanged by those final guidance/test files.

Release evidence includes the scoped 90/100 UX assessment (37/100 baseline), corrections and exact gate matrix. Contact, initials and text-led hero, recording and story are accepted fallbacks pending evidence for the optional alternatives. [Release report](../../docs/audits/2026-12-03-mentor-profile-release-readiness.md) · [Frozen evidence](/private/tmp/mentor-phase4-2026-12-03.lWak4d/freeze-sha256.txt) · [Export manifest](/private/tmp/mentor-phase4-2026-12-03.lWak4d/export-sha256.txt)

**Historical Phase 4 exit.** Q11 is the post-deployment evidence gate. Use the [current route and publication handoff](#experiment-001--mentoring-route-and-publication-boundary) for its active URLs, native checks and outstanding verification. Q12 external synchronisation still requires separate authorisation.

**Phase 0 replay reference. Q01 PASS.** Raw evidence is stored outside the checkout. The ignored [Phase 0 report](../../docs/audits/2026-12-03-mentor-profile-phase-0.md) and [evidence manifest](/private/tmp/mentor-phase0-2026-12-03.8395Av/evidence-sha256.txt) record precise sources, runtime, usage and capture settings. Manifest SHA-256 `1db156f06c117eab599ec0443ca0efa9c786f7d2c615a5248a5042959ad30295`. The source arrays, baseline SHA and checks above remain available for replay if temporary files expire.

Measured primary usage through `2026-12-03T17:59:57.281Z` was 5,580,033 provider tokens at `gpt-6.2-sol` / `xhigh`, including cached input. The report records the full split and cutoff. Review was same-context.

Phase 1 measured primary usage was 6,282,751 provider tokens at `gpt-6.2-sol` / `xhigh` through `2026-12-03T18:14:58.233Z`. See the phase report for the split and limitations.

## Primary usage ledger

Windows are separate local provider deltas. Cached input is included in totals. Closeout, gaps between windows and separate approval review are excluded. See the phase reports for category splits and precise cutoffs.

| Window | Total |
|---|---:|
| Phase 0 | 5,580,033 |
| Phase 1 | 6,282,751 |
| Phase 2 initial implementation and audit | 7,393,599 |
| Phase 2 orchestration recheck | 3,185,062 |
| Phase 2 amendment, acceptance and learning | 3,696,757 |
| Phase 3 implementation, correction, acceptance and learning | 8,440,387 |
| Phase 4 correction, integrated acceptance and learning | 8,226,456 |
| **Measured total** | **42,805,045** |

[Category splits and measurement windows](/private/tmp/mentor-phase4-2026-12-03.lWak4d/cumulative-usage.json) include cached input, uncached input, output and reasoning. They exclude handoff commits and separate approval accounting.

Phase 4 used `gpt-6.2-sol` / `xhigh` through `2026-12-03T19:31:50.389Z`, with 21 primary tool invocations over 339.485 seconds. Cumulative input was 42,682,885, including 42,348,800 cached and 334,085 uncached. Output was 122,160, including 47,193 reasoning.

## Visual enrichment Phase A

Asset and dated-evidence checkpoint `bf42f72` passed focused Q02, Q03, Q06 and asset checks. Factory learning `9e0ff46` distinguishes dated snapshots and source access. Existing testimonial, Speaking and About runtime files stayed intact. The reviewed July 20, 2025 Mentoring Club PDF supports 35 sessions, 5.0/5.0 with an unknown denominator, mentor since October 4, 2023, and both Certified Mentor and Outstanding Mentor badges. The owner's April 20 transcription records 30 sessions and the same score, start date and badges. Keep the April record separate and cite the July letter for displayed KPIs. Current combined totals, reach and availability remain unverified.

Four original local editorial illustrations are cleared for the hero, featured story, Mentorship at Scale and final booking. Both article covers already belong to the site. All six assets have generated responsive variants. No contemporary portrait, individual testimonial avatar or publisher episode still has verified reuse rights for this page. Use original artwork for the hero and recordings, and initials per testimonial pending clearance. The public ADPList profile is a discovery destination. Live eligibility and slots are unverified, and the historical Mentoring Club attribution is independent of booking.

[Asset checks and frozen evidence](/private/tmp/mentor-enrichment-2026-12-03.GbVtwN/) · [Phase A usage](/private/tmp/mentor-enrichment-2026-12-03.GbVtwN/usage-a.json). Primary `gpt-6.2-sol` / `xhigh`, 4,975,440 total tokens (4,962,361 input, 4,898,560 cached, 63,801 uncached, 13,079 output including 5,975 reasoning), 15 tool calls, 401.342 seconds, 1 candidate and 0 corrective iterations. Cutoff 19:56:44 UTC, excluding closeout and separate approval review. Continue with Phase B of the owner’s visual enrichment brief and its frozen contract.

## Visual enrichment Phase B

Implementation `7c1d11d` passed the Phase B design, copy, credibility and focused engineering checks. The isolated export shows six local visuals, a dated KPI panel with separate recognition, two linked recording previews, two article cards in approved order, and an illustrated booking panel with the verified ADPList profile and contact. Original reviewed copy, eight-section hierarchy and the archive remain intact. A shorter desktop headline measure corrected a short third line. Existing Sentry egress matched the accepted export and was blocked in verification. The first visual verifier used the obsolete pre-redesign quote selector. Its semantic replacement verified both accepted and candidate HTML with 22 exact written reviews.

Factory commit `4f7b6ba` verifies each required slot independently from copy and native links. A stripped hero or recording poster now fails even when the corresponding text remains intact. Photographic clearance remains per asset. Continue with Phase C integrated verification of the same frozen runtime and the updated harness.

[Phase B capture and checks](/private/tmp/mentor-enrichment-2026-12-03.GbVtwN/phase-b/) · [Phase B usage](/private/tmp/mentor-enrichment-2026-12-03.GbVtwN/usage-b.json). Primary `gpt-6.2-sol` / `xhigh`, 3,452,221 total tokens (3,435,057 input, 3,395,072 cached, 39,985 uncached, 17,164 output including 2,629 reasoning), 45 tool calls, 422.896 seconds, two runtime candidates and one design correction. Cutoff 20:04:25 UTC, excluding closeout and separate approval review.

## V3 Phase A · evidence checkpoint

The owner adopted the V3 asset, copy, visual and evaluation contracts after the earlier enrichment. Baseline `b124480` and the intervening accepted work remain in the branch. Asset checkpoint `be1ed61` localises the three authorised supplied illustrations. The booking source has alpha and is WebP despite its original extension. The two 16:9 posters are original editorial covers. The existing article covers are cleared site assets. Source facts and identifiers are unchanged. `8a1b58e` reviewed the April image directly and supersedes the transcription status above. The April and July letters report 30 and 35 cumulative Mentoring Club sessions respectively, each with 5.0/5.0, the same recognition and the same historical start. The public July letter supports the latest historical KPI set. No original aggregate targets are verified. The host confirms the podcast’s 58-minute duration and the approved summary, and ADPList confirms the 45-minute listing with live slots unverified.

All 24 legacy rows map to 17 original URLs. Eight ADPList associations match the V3 register. The supplied Diego Colina asset maps to a mentee, and the separate owner-profile image is permission-pending. Reuse rights for both genuine recording images, the personal portrait and archived avatars remain unverified. Keep individual initials, the authorised text-led hero and supplied editorial covers without authentic-media credit. The exact Vishakha quote remains unavailable. Focused Q02/Q03/Q06 and V02/V08/V09/V12 preflight passed. The wrong-subject negative control rejected the Diego URL in the owner slot, informing tracked factory commit `586fe06`.

[Phase A evidence](/private/tmp/mentor-v3-2026-12-03.igqdLy/) · [Usage](/private/tmp/mentor-v3-2026-12-03.igqdLy/usage-a.json). Primary `gpt-6.2-sol` / `xhigh`, 1,853,231 total tokens (1,848,601 input, 1,722,496 cached, 126,105 uncached, 4,630 output including 1,128 reasoning), 14 tools, 125.804 sec, one asset candidate and no correction. Cutoff 23:23:08 UTC. Read V3 `LAUNCH-PROMPTS.md` B and `phases/B-enrichment.md` next.

## V3 Phase B · scoped presentation checkpoint

`a8fc72d` serves the original hero copy and both actions, three scoped icons and KPIs, two supplied local editorial posters, four help icons, 01–04 steps and captions, the exact podcast and article copy, recognition below the articles, and the supplied transparent booking illustration with the verified ADPList CTA. The native export and Chrome desktop light/mobile dark probes verified copy and local images, title/font, contrast, native recording navigation and archive focus/disclosure. V04/V05/V07/V08/V10 passed. V01/V02/V03/V06/V09 remain partial for uncleared authentic media, the unavailable quote and unverified original KPIs. Continue with V3 `LAUNCH-PROMPTS.md` C and `phases/C-acceptance.md` to verify all gates against the same frozen runtime. `ed108b0` demonstrates that a generic CTA label is rejected even when its destination stays valid.

[Phase B capture and logs](/private/tmp/mentor-v3-2026-12-03.igqdLy/phase-b/) · [Usage](/private/tmp/mentor-v3-2026-12-03.igqdLy/usage-b.json). Primary `gpt-6.2-sol` / `xhigh`, 3,116,359 total tokens (3,102,885 input, 3,087,232 cached, 15,653 uncached, 13,474 output including 3,918 reasoning), 20 tools, 323.130 sec, one implementation candidate, no corrective iterations, one native build and two full captures. Cutoff 23:28:59 UTC. Separate approval and closeout excluded.

## V3 Phase C · final handoff

**Implementation PASS. Visual fulfilment PARTIAL. Editorial completeness PARTIAL.** The frozen product is `a8fc72d`. Same-context review reproduced Q01–Q10 for the permitted local scope. Q11 NOT RUN and Q12 DEFERRED. V04, V05, V07, V08, V10, V11 and V12 pass. V01, V02, V03, V06 and V09 remain partial for authentic-media rights, original KPI evidence or the unavailable exact quote. On the V3 original-intent rubric the earlier candidate scored 62/100 and the final candidate 73/100. The 95 target remains unmet. The earlier V2 score uses a different rubric.

Six full Chromium renders, all 24 exact records and anchors, five decoded local images per render, no-JS and failed-image paths, consent, 24 byte-identical protected Speaking regions and two About tests passed. The verified local preview is `http://127.0.0.1:43124/mentor-profile`. No runtime correction was needed after Phase B. The C replay fixed a stale degraded-mode locator and sharpened a missing-copy fixture. A supplemental Speaking capture identified lazy media readiness as the cause of its older missing illustration. `12b728a` adds the readiness wait and the approval-based avatar negative control, and captures the reusable guidance in tracked skills and project context. Eight disposable HTML mutations were rejected. [Acceptance report and PR copy](../../docs/audits/2026-12-03-mentor-profile-v3.md) · [Full evidence and captures](/private/tmp/mentor-v3-2026-12-03.igqdLy/phase-c/) · [Frozen artefact hashes](/private/tmp/mentor-v3-2026-12-03.igqdLy/phase-c/final-freeze-sha256.txt)

Original coverage remains portrait 0/1, genuine recording images 0/2, authorised legacy avatars 0/17 unique assets and 0/24 records, exact featured quote 0/1, current KPI targets 0/6. The intended booking illustration, two supplied editorial covers, both article covers and three dated historical metrics are present. Keep separate clearances for portrait, producer artwork and individual photos. Provider evidence is needed for the original KPI definitions. Release recommendation is owner review of the authorised local fallback scope. Phase 5 follows a separately approved deployment and Phase 6 requires external integration approval.

| V3 window | Input | Cached | Uncached | Output | Reasoning within output | Provider total | Tools | Seconds |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| A | 1,848,601 | 1,722,496 | 126,105 | 4,630 | 1,128 | 1,853,231 | 14 | 125.804 |
| B | 3,102,885 | 3,087,232 | 15,653 | 13,474 | 3,918 | 3,116,359 | 20 | 323.130 |
| C | 4,909,827 | 4,893,440 | 16,387 | 13,219 | 3,272 | 4,923,046 | 28 | 308.695 |
| **Measured V3** | **9,861,313** | **9,703,168** | **158,145** | **31,323** | **8,318** | **9,892,636** | **62** | **757.629** |

Observed model/effort `gpt-6.2-sol` / `xhigh`. C cutoff 23:34:40 UTC, after the scoped learning and frozen product recheck. The ledger excludes closeout, separate approval accounting and gaps between windows. [Actual provider deltas and UTC boundaries](/private/tmp/mentor-v3-2026-12-03.igqdLy/v3-usage.json)

## 4 December · original testimonial avatars

`ec7640e` restores direct references to the existing website’s historical profile photos for the Mentor archive only. All 24 records and anchors retain their original associations. 21 cards have 16 distinct photo URLs. Three records use initials because their Mentoring Club source is the shared provider default. Original photos load lazily with no referrer. Approved local portraits take precedence if present, and failed sources leave visible initials even without JavaScript. The default testimonial projection keeps historical photo references out of other surfaces.

The live check decoded all eight ADPList images. All eight distinct Mentoring Club photo URLs returned HTTP 404. The isolated export, 21 focused tests, image validation and native Speaking export verification passed. A no-JavaScript crop comparison detected the browser’s broken-image decoration before correction and verified that the final failed-image crop matches the text-only fallback. [Live probe and validation logs](/private/tmp/mentor-avatar-2026-12-04.JxD0bx/) · [Local preview](http://127.0.0.1:43126/mentor-profile)

## 4 December · testimonial type scale

`833f4ac` sets every testimonial quote to `1rem` on desktop and mobile, including both language spans. Roles keep their 14.4 px size with tighter line spacing. Tag text uses 13 px and the source, date and permalink use 14 px. The shared site typography stays in its own stylesheet. The regression test rejected the earlier 24 px quote on the old export and passed across both viewport and theme pairs for the corrected export. All 22 focused tests passed. A browser replay of all 24 cards at 320, 375, 768 and 1440 px found no horizontal overflow in either theme. [Local preview](http://127.0.0.1:43128/mentor-profile#testimonials) · [Before-and-after evidence](/private/tmp/mentor-type-fix-2026-12-04.K2CNcH/)

## 4 December · V3 booking illustration replacement

`c0ba126` makes the owner-approved `eduardo-mentoring-welcome-432.webp` and `eduardo-mentoring-welcome-864.webp` authoritative for the Mentor booking invitation. Both files were served byte-identical to the supplied originals. The site image manifest registers the prepared 1× and 2× files at their measured dimensions. The retired original and its generated variants were removed from the active export. The illustration stays square at a maximum display width of 432 px, with the mobile heading placement and tablet/desktop right column adapted from Speaking.

The first candidate’s tablet and desktop crops exposed overlapping heading and copy. The desktop grid now resets the child placements, and the new test failed on the overlapping export and passed after the correction. Local V10 was reaccepted on 12 viewport/theme/density cases, six booking captures, 18 focused checks and six byte-identical Speaking invitation comparisons. Booking, Back to top, and consent-gated events passed. [Local preview](http://127.0.0.1:43130/mentor-profile#booking) · [Six updated screenshots](/private/tmp/mentor-booking-welcome-2026-12-04.RYszd0/screenshots/) · [Measurement window](/private/tmp/mentor-booking-welcome-2026-12-04.RYszd0/usage.json)

## 4 December · authentic featured-story preview

`690c599` replaces the editorial art in the Vishakha mentoring story with the owner-approved still already published for *Can AI Take This?* on Speaking. Its matching 400 / 640 / 960 / 1280 px local responsive variants keep their approved source bytes. The play control occupies the same lower-right position as the Speaking previews and the story opens `/speaker/can-ai-take-this#recording`. The previous Mentor cover was retired from the active asset inventory. This fulfils the featured-story media slot. The pending testimonial quotation and the artwork for Mentorship at Scale were outside this change.

Seventeen focused tests passed. The old generic preview failed the new acceptance assertion. The new story decoded in four desktop/mobile and light/dark cases, and the Speaking recording section matched the preceding export pixel for pixel in all four. The four shared variants were byte-identical and 53 unrelated image-manifest entries matched. [Local featured story](http://127.0.0.1:43132/mentor-profile#featured-story) · [Captures and variant evidence](/private/tmp/mentor-real-story-2026-12-04.s5w6jR/) · [Prompt measurement](/private/tmp/mentor-real-story-2026-12-04.s5w6jR/usage.json)

The follow-up sets the story play control to `inset: auto 0.55rem 0.55rem auto`, matching the Speaking preview's lower-right anchor and 8.8px offsets at a 16px root size. The rendered Speaking page confirmed that reference geometry. A new local browser capture was unavailable because the development server could not bind its port in the sandbox. [Prompt measurement](/private/tmp/mentor-play-icon-2026-12-04/usage.json)

## 4 December · Speaking colour and component alignment

The Mentor surfaces now reuse Speaking's resolved theme tokens and shared editorial variants. `editorial.control` and `editorial.primary-control` back both routes' compact and primary actions; `editorial.archive-panel` backs Mentor story, recording, article, help, recognition, testimonial and booking cards; `editorial.active-tag` backed the selected archive filter until 28 December 2026, when the owner moved the testimonial filters off the blue accent: each filter is now a grayscale tray matching the My Experience Full/Short switch, with the chosen option in `surface-inverse` (near-black on light, near-white on dark) and empty options dimmed. The year selects share the tray's height, gray surface and border. KPI and icon foregrounds, play-control surface, dimensions and lower-right inset now match their Speaking roles. Ratings and testimonial pills retain neutral theme tokens because Speaking has no equivalent components.

The computed-style harness compares normal, hover, focus and active states across both themes and includes five negative controls. Its first hover comparison caught a generic-link cascade overriding the primary action surface; the shared variant now reapplies its hover surface. The reusable web-experience-design skill now requires resolved-theme and state comparisons before adding page-specific styling. The Speaking route markup and behavior were not changed.

[Design alignment report](../../docs/audits/2026-12-04-mentor-speaking-design-system-alignment.md) · [Before-change matrix](/private/tmp/mentor-colour-alignment-2026-12-04/replacement-matrix.md) · [12 full-page renders and 12 paired crops](/private/tmp/mentor-colour-alignment-2026-12-04/captures/) · [usage and telemetry limitations](/private/tmp/mentor-colour-alignment-2026-12-04/usage.json)

Node 24.14.0 was used. The final focused run passed 26/26 tests, including responsive invitation width, both device-pixel densities, consent/privacy checks and the new style harness. ESLint passed. Captures report no horizontal overflow or broken local images. Provider token counters, reasoning effort, tool-call aggregate and full task elapsed time were unavailable; measured command durations are recorded in `usage.json` without estimates. Product implementation is frozen at `308bbf9cd1cf266ec09e33cfe551b640b4a5e03d`. The design alignment report and separately committed learning change are recorded in the closeout commit following this implementation commit.

## 4 December · recording/editorial acceptance

The scoped editorial iteration retains both recordings in their accepted positions. The featured story uses the owner-approved *Can AI Take This?* still and the verified first-person account of Eduardo and Vishakha’s mentoring relationship. LinkedIn verifies the candidate testimonial’s exact wording and attribution, but no republication permission was found; the quote and unverified role are omitted and the original public statement is linked discreetly. The Scale preview now uses the publisher’s original 1920×1080 image, registered in the Speaking catalogue and reused through the local responsive pipeline. Preserve the publisher artwork as supplied, including its historical employer wording.

Mentor copy uses the requested `Recording · 58 min` label, exact Scale description, four neutral topics and canonical `Watch the conversation` destination. The Speaking detail preserves its original title/date/ID/recording/player/reflection/related articles; it adds six publisher-notes-based takeaways and a contextual `Explore mentoring` path. YouTube chapter candidates could not be verified against a published chapter list, so none are published.

The 16 focused Mentor content/presentation tests, 9 Mentor browser/consent tests, 110 protected Speaker tests, 10 focused Speaker export checks and 2 design-system checks passed. The production export and image/speaker validators passed. Fifteen new local screenshots plus two reused before crops are in `/private/tmp/mentor-editorial-2026-12-04/`; the tracked [acceptance record](../../docs/mentor-recordings-editorial-acceptance-2026-12-04.md) includes the source decisions, E01–E10 matrix, visuals and pre-publication carry-forward. Whole-page V01/V02/V09 remain their previously accepted fallback states; the new recording V03/V06 media gaps are resolved.

**Scoped E01–E09 PASS; E10 PARTIAL** because provider token counters, model/effort, tool-call total and prompt start time are not exposed. Do not estimate these values. Actual task elapsed and provider totals are unavailable. The tracked updates to `editorial-identity` and `speaker-content` separate public quotation attribution from reuse permission, and publisher-notes takeaways from transcripts and verified chapters. This is a 95/100 scoped editorial assessment, not a whole-page score. The full page retains the earlier original-intent visual gaps and no production release is claimed.

Product commits: `847461e` (`feat(speaker): enrich mentorship at scale recording and takeaways`) and `f8654e7` (`feat(mentor): differentiate impact and educational expertise`). The tracked acceptance report and learning/handoff commit follow these product commits. Node 24.14.0 was used for build/type validation; `git diff --check` passed. Q11 remains NOT RUN and Q12 DEFERRED; no deploy, push or merge.

## 4 December · recognition and invitation

`df51b37` places Mentoring recognition between testimonials and booking as a compact editorial aside with a separate evidence link. The booking invitation uses balanced illustration insets and gives the wider copy column to the heading, paragraphs and actions. The design reviewer detected a solitary Contact action at 688px in the first candidate. The corrected version follows Speaking’s primary and supporting action hierarchy, with Contact before Back to top and 44px touch targets. Preserve this latest owner-approved recognition placement when applying the earlier composition contract.

Independent design review approved the final candidate after one correction. Chromium checked 320, 375, 688, 768 and 1440px in both themes with Inter loaded. The three booking actions fit on one row from the two-column breakpoint in the sampled cases, the artwork is centered at those widths and no horizontal overflow was detected. Sixteen content/presentation checks passed against served HTML, as did five browser checks for theme parity, artwork and consent. [Captures and measurements](/private/tmp/mentor-close-evidence/).

Node 24.14.0 ran the checks. The isolated production export attempt failed on Google Fonts DNS, and the developer preview supplied the rendered evidence. Parent model was `gpt-6.2-sol` with effort unavailable. The reviewer role used `gpt-6.2-sol` / Medium. The focused browser command took 42.269 seconds and the content/presentation command took 0.195 seconds. Provider counters, total tool calls and a complete elapsed window spanning the interruption are unavailable. Production acceptance remains pending.

## Experiment 001 · Mentoring route and publication boundary

The canonical page is now `/mentoring`. Cloudflare Pages owns the permanent redirects from `/mentor-profile`, its slash form and its HTML form. Historic testimonial fragments retain their IDs on the target.

`MENTOR_TESTIMONIAL_PREVIEW=1` now only previews the pending featured quote, with noindex. Never publish that preview export.

ADPList offers an official single-review or all-reviews embed. Obtain the owner’s generated code before rating its markup, keyboard access, mobile and dark appearance, network behaviour and size. Keep the native outbound link until that evaluation and publication decision are complete. The 45-minute listing exists. Check availability on the platform. The April and July Mentoring Club documents remain separate evidence snapshots.

Run `tests/mentor-release.test.mjs` against the default build. Set `MENTOR_PAGES_URL` to the pinned Wrangler Pages loopback origin for ordinary warm requests, redirects, browser fragments and byte parity. The release check covers the eight known referring pages on the export and on both ordinary HTTP rounds. Check contextual links inside the relevant page content so a current shared footer cannot conceal stale body links. Choose a compatibility date supported by the installed workerd. The existing mentor ecosystem and design checks use the separate preview export. The release guard runs before upload.

After separate authorisation, verify custom hostname routing and cache precedence. Publish the default export and redirects together. Review configured cache rules for the destination, legacy variants and sitemap. Invalidate only affected keys after activation and recheck ordinary repeated responses. CDN delivery, field performance and indexing remain production checks.

Experiment 001 accepted product commit `38e8ec4` with all ten mandatory local gates passed and four independent approvals. Current scores: SEO 96, UX 95, visual 95, editorial 95, engineering 95 and sampled accessibility 98. The final public HTML SHA-256 is `7e58ea2c76cbab9626607b40faaa5f9d1e688860faade2638300f8528ae93d24`. Protected Speaking archive, filtered archive and invitation matched all 24 captures. Production checks and the owner’s choice of public testimonial treatment remain deferred.

### Production recheck after the 4 December 2026 cache purge

Two ordinary response rounds at Cloudflare LHR returned a direct 301 for all three legacy paths, the current featured story at `/mentoring`, and current mentoring links on eight referring pages. A live no-JavaScript browser retained a legacy testimonial fragment through the redirect and refresh. This verifies the sampled edge only. The sitemap follow-up omits `lastmod` for mentoring until a significant content-change date is tracked, and the native release check rejects any build-time date on that entry. Recheck the served sitemap after the follow-up deploys.

## 28 December · public testimonial archive

The owner approved republishing the archive on `/mentoring`. All 24 records render publicly with their permanent anchors, referencing each record's original platform photo lazily with no referrer. Filters are a Platform tray, each option showing the count it would give within the chosen years, and a Years range of two inclusive From/To selects, with Clear filters, a live count, and Show more / Show all in batches of six. They share one row on desktop with the count at the right edge; on phones the tray, the range and the count take a line each, and the Platform label is visually hidden because the options name the platforms. A permalink resets the filters and reveals its card. Analytics replaces the category filter event with bounded `mentor_testimonial_platform_filter` and `mentor_testimonial_year_filter`; extend the year list when a newer testimonial arrives. On that date all eight ADPList photos loaded, and all eight Mentoring Club photo URLs returned 404 with no Wayback copy, so those cards show initials until an approved local portrait is added through `approvedPortraits`.

On the same date the archive took the 13 ADPList reviews newer than it from the public reviews widget (`adplist.org/widgets/reviews?src=eduardo-dev`), as `adplist-09` to `adplist-21`, making 37 records. Restyle them natively rather than embedding the widget. Copy the widget's text verbatim: ADPList itself stores three reviews cut mid-sentence (Krishna Maurya, Khushboo Goyal, Vishakha Motwani), and Khushboo Goyal's wording contains an em dash, kept as a quotation for owner review. The widget no longer lists Diego Colina's 14 July 2025 review; the archive keeps it as a dated record. ADPList now also serves photos from `adplist-bucket.s3.us-east-2.amazonaws.com`, and its `via.placeholder.com` default shows initials. To refresh later, read the widget, add only reviews missing from `adplist-reviews.json` and fingerprint them in the catalogue.

The owner asked to keep the testimonials independent of third-party platforms after The Mentoring Club history was lost. All 20 ADPList reviewer photos are now local 160 px WebP copies in `public/images/mentoring/testimonials/adplist/`, registered in `approvedPortraits`, so `/mentoring` requests nothing from ADPList. `ATTRIBUTION.md` there credits each reviewer and ADPList.org, disclaims ownership and endorsement, and offers removal through `/contact`; `sources.json` records each original URL, size and SHA-256. The section ends with a visible credit to ADPList.org and The Mentoring Club. When adding ADPList reviews, copy each new photo the same way and extend both files.

## 28 December · ranking and achievements

The owner added ADPList's quarterly Front-end ranking to Mentoring impact as a fourth figure, "Top 10" (January to March 2026), with a small credential link beneath its label. The footnote now gives only the last update date and says the number is updated as mentoring cycles complete; leave the per-platform breakdown in `lib/mentoring/evidence.ts`. The recognition aside, in its approved place between testimonials and booking, became "Mentoring achievements": the most relevant titles without platform names, sessions, ratings or dates, then a disclosure listing every credential. Do not reuse the 2026 Wrapped cards or their wording, or the unscoped "Top 6%" figure. The five ranking certificates are unmodified copies in `public/assets/mentoring-credentials/`, recorded in `mentoringRankings` with their certificate IDs and periods, so each stays verifiable if the platform page changes. Link credentials to the local copies.

## 28 December · achievement badges

The owner found the text-only achievements lost value: the excellence letter PDF was hidden inside the disclosure, and the list did not invite a booking. The aside is now a badge shelf, modelled on ADPList's Community Recognition: one column per achievement with its badge art, title and a direct link to the credential that proves it. The owner asked for ADPList's medal art, so `public/assets/mentoring-credentials/badges/` holds unmodified copies of `adplist.org/illustrations/achievements/top_10.svg` and `top_50.svg`, plus the Certified and Outstanding tiles extracted from the excellence letter PDF itself (not redrawn). "Top 50, twice" shows a second, faded medal behind the first. Ranking links read as short periods ("Jan to Mar 2026"), with the full period in their accessible names. Both letter badges link to the PDF as "Excellence letter (PDF)". Badge images are decorative (`alt=""`) because each title follows. Platform names stay out of the aside text, and the "See every credential" disclosure stays below the shelf. The review source note under the testimonials runs the full width of the section; the 66ch limit still applies to the other section paragraphs.
