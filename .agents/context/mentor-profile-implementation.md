# Mentor profile implementation handoff

**Phase 0 complete. Owner review pending.** Use the Phase 1 prompt from the owner-supplied `mentor-profile-factory/LAUNCH-PROMPTS.md` in a fresh conversation on this same checkout and branch, `feature/mentor-profile-experience`. Baseline `c78f4bbc08e18f8bf811198376b5c7eda45b9cb5` matched local and GitHub main. Node 24.14.0 satisfied `>=24.12.0 <25`. The owner pack remains local. This phase changed no runtime or data.

## Preserve and reconcile

- `app/mentor-profile/` has 24 legacy records (8 ADPList, 16 Mentoring Club). All 24 match the exported cards. Preserve 22 written reviews, two rating-only records, one English/Spanish review, dates, historic roles, source tags, and distinct repeat sessions. Five display-name labels recur. No same-name, same-normalised-prose duplicate or individual review ID/permalink was found.
- All 24 avatar references are remote (17 unique URLs), with no matching local public filenames. Keep the already published Mentoring Excellence Letter reachable. Obtain and record permissions privately before new copies of reviews and photos. Use initials for missing or unapproved photos.
- Current archive shows six cards initially. Its CSS checkbox reveal works by pointer with JS off and is outside the tab order. Booking requires JS. Preserve initial HTML coverage, then add keyboard disclosure, stable per-review anchors, and native booking links in the relevant phases.
- Keep Home’s Mentor card, About’s mentoring link, the global footer entry and /mentor-profile in the sitemap. The legacy title and description are present. Canonical and OG/Twitter output belong in Phase 3.

## Owner composition for Phase 2

**Hero → Mentoring impact → Featured mentoring story → How can I help you grow? → My approach to mentorship → Mentoring beyond the session → What mentees say → Booking.** Reopen both owner-selected PNGs and the full concept. The selected compositions and CONTENT.md govern acceptance. The concept shows hierarchy. Real site styling supplies type, colour, spacing and responsive behaviour.

- **Hero.** Retain the eyebrow, H1, both exact paragraphs, a real personal portrait alongside the desktop copy, and both CTAs to `#booking` and `#testimonials`. Stack text then photo on small screens. The mentor card is illustrated. The local graduation portrait is historical and the Alicante photograph is an event image. Confirm an approved contemporary portrait and crop. Include the language detail only when currently verified.
- **Impact.** None of the six proposed KPI values qualifies as stated. Preserve the planned second position and get owner review for the pack’s conditional zero-metric treatment if needed. The existing 20 July 2025 Mentoring Club letter documents 35 historical sessions, Certified Mentor and Outstanding Mentor badges, and an average of 5.0/5.0 with unknown response denominator. Preserve the letter and omit unsupported current or aggregate claims.
- **Featured story.** Keep it separate. `/speaker/can-ai-take-this#recording` supports the first-guest relationship and August 2026. Its local 1280×720 publisher thumbnail shows both people. Confirm permission for this reuse or an authentic preferred still. No authorised Vishakha quote or individual source was located. Use the sourced story and recording link with the pack’s permission fallback.
- **Resources.** Dedicated Mentorship at Scale media/text recording row, then exactly two equal Article cards on desktop. Stack in the same order on mobile. The export verifies `/speaker/mentorship-at-scale#recording` and both canonical titles/paths in CONTENT.md. Obtain an approved 16:9 thumbnail. No local poster was found. Bring the pack’s text-led row fallback to Eduardo if artwork cannot be cleared. Keep both cards, full text and order. No idle player.
- **Booking.** ADPList’s public profile and 45-minute listing were reachable. Live slots and eligibility were unverified. Mentoring Club’s saved profile timed out. Keep the Club attribution and omit its booking CTA until verified. Use the pack’s contact fallback if there is no confirmed booking destination.

Use the Speaking hero’s measure, featured media-left layout, and archive and invitation spacing. Reuse the responsive image pipeline, theme tokens and `styles/utilities/_editorial.scss` primitives. Keep mentor curation and archive behaviour local to the route. Protect Speaking archive, filtered archive and invitation if shared styling changes.

## Next approval and checks

1. **Phase 1.** Read the Phase 1 brief and source/data contracts. Preserve the source arrays and layout while reconciling an approved local model. Assign immutable IDs by source-record identity. Verify public-field projection, verbatim quotes, repeats, blank/bilingual records, withdrawn records and image fallbacks with synthetic tests. Keep approval evidence private.
2. **Phase 2.** Test exact hero and resource composition, separate story, hierarchy, filter and reveal keyboard behaviour, no-JS reading and deep links. Use both themes at 375, 768 and 1440 CSS px plus 320px reflow and 200% zoom. Shortened hero copy and link-list resources should fail Q04.
3. **Phases 3–4.** Verify scoped metadata, internal links and consent-aware dispatch, then freeze integrated release evidence. Phase 4 updates existing tracked guidance in a separate learning commit. Candidate lessons are to verify local text, local media and usage rights separately, and to test exact owner copy and section composition against simplified wireframes. The migration and visual negative controls provide evidence before changing reusable skills.

**Q01 PASS. Q06 preliminary. Q02–Q05 and Q07–Q12 NOT RUN.** Raw evidence is stored outside the checkout. The ignored [Phase 0 report](../../docs/audits/2026-12-03-mentor-profile-phase-0.md) and [evidence manifest](/private/tmp/mentor-phase0-2026-12-03.8395Av/evidence-sha256.txt) record precise sources, runtime, usage and capture settings. Manifest SHA-256 `1db156f06c117eab599ec0443ca0efa9c786f7d2c615a5248a5042959ad30295`. The source arrays, baseline SHA and checks above remain available for replay if temporary files expire.

Measured primary usage through `2026-12-03T17:59:57.281Z` was 5,580,033 provider tokens at `gpt-6.2-sol` / `xhigh`, including cached input. The report records the full split and cutoff. Review was same-context.
