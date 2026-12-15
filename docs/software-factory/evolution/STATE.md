# Software Factory evolution delivery state

| Field | Current record |
| --- | --- |
| Seed | 2.0 |
| Slice | D06 public execution breakdown and prompt catalogue |
| Product | Merged in [PR #192](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/192) at `d90969a5505ab4b5661ba8bdfae247115a4063e1`. Verified exact tree match with product commit `05098e5efe65ba1ada1cd36b83f294534db2bb12`. |
| Original baseline | `69c6f14fa7c98ad786075fbe2fc5c77e4052f1b1`, including D05 merge [PR #187](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/187) |
| Follow-up baseline | `b084b4537c89428c9c2aa36d8cddbb7fa7228bbc` |
| Follow-up branch | `feature/factory-evolution-d06-checkpoint` |
| Follow-up product push | `2e27c7dcfbb6f22ac9d91da5d68af9ed84f89de2` |
| Latest checkpoint | This evidence commit on the follow-up branch |
| Follow-up status | Scoped D06 acceptance passed. The follow-up awaits owner PR and merge. |
| Follow-up PR | [Owner PR form](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/new/feature/factory-evolution-d06-checkpoint) |

D06 adds an expandable execution breakdown and a searchable catalogue with cutoff, configured-model and outcome filters. Legacy rows retain their published stream boundaries, unknown values and source links. Richer traces require private counter reconciliation and a separately reviewed publication digest. The approved digest list is empty. The million-token fixture runs in tests only.

The follow-up addresses the independent design finding that catalogue fields were hard to see before focus. The scoped theme token preserves the historical chart controls and makes all five catalogue fields visible.

## Acceptance

- **Scoped D06 hard gates passed.** Engineering, editorial, design, SEO and Factory learning independently approved. The inherited browser suite remains a separate open baseline issue.
- Independent engineering and editorial reviewers approved the original product after corrections to publication approval, request coverage, JavaScript-disabled access and usage explanations. They verified privacy, historical evidence boundaries, and the distinction between allocation and a separate charge.
- Independent design approved the follow-up after reproducing the original low-contrast boundary. The corrected minimum was 8.98:1 in light mode and 7.07:1 in dark mode at 320, 375, 768 and 1440 px. The 2 px keyboard focus indicator and computed historical chart controls were preserved.
- The Factory suite passed 68/68. The four D06 Chromium checks cover keyboard disclosure and shares, access to existing evidence with JavaScript disabled, catalogue filters and visible control boundaries. The private fixture reconciles one million tokens, exercises nine disclosure levels and verifies bounded sibling batches.
- Build, static export, lint, type checks, service-worker tests and SEO verification passed across the scoped product and follow-up checks. Independent SEO approved both exports and verified the exact route set, retained evidence links and fragment IDs, stable Factory head metadata and JSON-LD. The follow-up export has 148 HTML files and zero SEO findings. Its three unrelated editorial relationship candidates remain outside the D06 scope.
- The browser matrix covers 66 modified route renders at 375, 768 and 1440 px in both themes, with 66 axe runs. It compares 240 protected renders and 60 identical protected reference screenshots. All eight existing public JSON responses, robots, sitemap, headers and redirects are byte-identical against the original D06 baseline. The follow-up reran this comparison and introduced no new broken destinations.
- Six older D01 browser assertions also fail on untouched original main. Their expectations for chart markup, card and reading dimensions, typography and navigation wording predate owner changes. The assertions remain in place. The exact before-and-after comparison confirms D06 preserved the current protected surfaces. The full legacy browser suite remains red.
- Provider filtering remains unavailable because the published evidence offers no provider distinction. Historical date and period controls remain available. Billing, field performance and production deployment were outside local acceptance.

## Telemetry and reusable learning

Native capture began before discovery. Private closeout records each primary and reviewer window separately. Parent inclusion, trailing usage, approval-service usage and billing remain unverified. D01a remains a provisional historical reference. D06 reused the D01 editorial components, the existing route matrix and the D02 reconciliation library. These removed the need for a new design system, browser runner or accounting engine. The different scopes do not support a token savings estimate.

Validate direct coverage against reconciled counters before publication. Keep immutable source receipts, private reconciliation and approved public projections separate. The privacy and arithmetic tests reject missing or substituted request evidence. For an empty field whose edge identifies it as interactive, include a normal-state contrast check as well as focus and axe. The new browser assertion fails on the original translucent boundary and passes on the corrected theme token.

## Next action

Open the D06 follow-up PR from the checkpoint branch above. Begin D07 only after the required merge and explicit owner authorisation.
