# Mentor Profile — Speaking design-system alignment

- **Date:** 4 December 2026
- **Branch:** `feature/mentor-profile-experience`
- **Frozen implementation:** `308bbf9cd1cf266ec09e33cfe551b640b4a5e03d`
**Scope:** Align Mentor colours and equivalent component states to the existing Speaking page. No content, hierarchy, imagery or destinations changed.

## Verdict

**PASS — Mentor now uses the same resolved theme colours and equivalent shared control/card variants as Speaking in light and dark themes.** The page remains overflow-free at 375, 768 and 1440 CSS pixels. The latest booking illustration remains within the 196px mobile / 252px desktop limits.

## Replacement matrix

The [pre-change 22-role matrix](/private/tmp/mentor-colour-alignment-2026-12-04/replacement-matrix.md) records the Mentor state before edits, Speaking source locations, and browser-resolved light/dark values. The final values are:

| Role | Before | After: shared source | Light / dark resolved values |
|---|---|---|---|
| Page background | Already inherited from site theme | `--color-page-background` | `#f3f5f7` / `#303030` |
| Hero surface | Transparent | Speaking introduction stays transparent | Transparent over the page token in both themes |
| Headings and approach numbers | Heading token | `--color-text-heading` | `#0f172a` / `#e5e7eb` |
| Body, eyebrow, caption and source text | Secondary foreground | `--color-text-secondary` | `#334155` / `#b9bec6` |
| Dividers and card borders | Subtle border token | `--color-border-subtle` | `rgba(15,23,42,.08)` / `rgba(255,255,255,.08)` |
| Primary actions | Accent-blue background and local foreground | `editorial.primary-control`, now shared with Speaking | Background/border `#0f172a`, text `#f8fafc` / background `color(srgb 0.330353 0.351843 0.380157)`, border `color(srgb 0.425882 0.446275 0.472941)`, text `#e5e7eb` |
| Secondary actions | Generic pill action, plain back-to-top link | `editorial.control` | Transparent; text `#18202b` / `#ccc`; subtle border above; 8px radius |
| Story, booking, recording, help, article, recognition and testimonial cards | Mixed subtle/elevated/transparent treatments | `editorial.archive-panel` | `#fbfcfe` / `#181a1b`; subtle border; 16px radius; shared soft shadow |
| KPI values and icons | Heading value and accent-blue icons | `--color-text-primary` / `--color-text-secondary` | `#18202b` / `#ccc`; icons `#334155` / `#b9bec6` |
| Play control | Hardcoded navy fill and white border/glyph | Speaking preview surface and link foreground | `#fbfcfe` / `#181a1b`; primary border; inherited link colour; 32px control at 8.8px from lower/right edges |
| Selected testimonial filter | Locally repeated accent declarations | `editorial.active-tag` | `#1d4ed8` with white / `#3b82f6` with `#111827`; hover `#1e40af` / `#60a5fa` |
| Ratings and topic tags | Neutral theme tokens | Kept neutral | No equivalent Speaking rating or pill-tag component exists; these remain on shared neutral foreground/surface tokens |

The source tokens resolve in both themes without Mentor-specific palette overrides. The selected filter originally remained blue because it used the existing selected-state token. Superseded on 28 December 2026: the owner moved UI states off blue site-wide, and selected filters now use the inverse `--color-selected-*` pair. No hexadecimal, `rgb()` or `rgba()` colour literals remain in the Mentor component styles.

## Component reuse and correction

- Extracted `editorial.control` and `editorial.primary-control` from the existing Speaking button declarations and used them on both routes. Speaking keeps the same base treatment and states.
- Applied `editorial.archive-panel` to Mentor's featured story, booking, recording, help, article, recognition and testimonial surfaces.
- Reused `editorial.active-tag` for the selected testimonial filter. Unselected filters, reveal buttons, contact and back-to-top now use the compact Speaking control treatment.
- Kept the play affordance at the Speaking preview's lower-right inset and matched its resolved surface, border, foreground, size and radius.
- The first hover comparison caught a cascade difference: Mentor's generic link hover replaced its primary surface. The shared primary variant now reapplies `background: var(--action-surface)` in its hover state. The check passes in both themes.
- Added a neutral bordered control to Back to top and Contact me; their labels, hrefs and actions are unchanged.

## Verification

- `tests/mentor-design-consistency.test.mjs`: resolved page/heading/body colours, action geometry, panel surfaces, play position and glyph, filter tokens, focus/hover/active states and primary-action contrast compared in light and dark themes. Five negative controls reject an arbitrary primary colour, divergent feature surface, wrong selected-filter colour, Mentor-only card border and insufficient contrast.
- The final focused Mentor run passed **26/26 tests** across design consistency, content fidelity, layout, asset delivery, booking behaviour, SEO, consent and privacy. This includes 375/768/1440 illustration limits in both themes and the existing 1×/2× source selection check.
- `npm run lint` passed with zero warnings.
- **12 full-page screenshots** cover Speaking and Mentor at 375, 768 and 1440 in both themes. **12 paired crops** compare hero, featured content, recording, article cards, archive filters and invitation in both themes. Across all full-page renders: no horizontal overflow and no broken local images.
- No full application build or full Speaking browser suite was run. Speaking appearance was directly compared in Chromium for relevant computed styles and screenshots; its route logic was not changed.

Detailed screenshots, paired comparisons and the computed-test capture summary are in [`/private/tmp/mentor-colour-alignment-2026-12-04/captures/`](/private/tmp/mentor-colour-alignment-2026-12-04/captures/). The reusable check requires a running local preview, for example:

```sh
MENTOR_DESIGN_BASE_URL=http://127.0.0.1:3000 node --test tests/review/mentor-design-consistency.test.mjs
```

## Usage measurement

The execution exposed no provider token counters, reasoning-token counters, tool-call count or reasoning-effort setting. These values are marked unavailable in the [usage record](/private/tmp/mentor-colour-alignment-2026-12-04/usage.json); none are estimated. The reported model identifier is `gpt-6-luna`; Medium reasoning could not be independently confirmed. The final 26-test command took 50.850 seconds; the final standalone computed-style rerun took 15.916 seconds. A full task elapsed time was not recorded at start.

## Remaining notes

Ratings and testimonial tags have no direct Speaking component equivalent, so their neutral shared theme tokens remain. Since 28 December 2026 no UI state uses blue; hue is reserved for chart series. There are no other colour-specific defects in the changed Mentor surfaces.
