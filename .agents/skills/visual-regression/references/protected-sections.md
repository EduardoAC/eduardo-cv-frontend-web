# Protected sections

Record the approved revision and name each protected section by a stable landmark or semantic selector. Use matching browser versions, OS, viewport, themes, fonts and ready states. Capture the initial state and any selected, expanded or filtered states that change the section. Keep the evidence outside runtime assets.

Compare the original and candidate section renders. When earlier sections alter the vertical origin, align the protected region for capture and inspect the complete page separately. Capture isolation may hide neighbouring sections while preserving the section’s ancestor styles, width and interaction state. Use independent behaviour checks for links, controls, focus and restored state. Check an intentional change to a visual property or interaction in a disposable fixture to confirm the guard fails.

For an executable example, see the [Speaking browser suite](../../../../tests/speaker-browser.test.mjs) and [section capture helper](../../../../tests/lib/visual-section.mjs). Capture with `SPEAKER_SCREENSHOT_DIR=/absolute/output npm run test:speaker` from the approved static export. On the candidate, set `SPEAKER_BASELINE_DIR` to the approved output and use a different screenshot directory. Compare both sections by default. Set `SPEAKER_PROTECTED_REGIONS=archive` or `SPEAKER_PROTECTED_REGIONS=invitation` when the other section is intentionally changing. Archive includes its unfiltered and filtered states. A protected capture must match dimensions and pixels. Keep the baseline tied to the reviewed revision and capture conditions.

The current [Lost Pixel configuration](../../../../lostpixel.config.ts) generates full-page review captures. Record a pixel comparison only when a matching baseline was actually applied.
