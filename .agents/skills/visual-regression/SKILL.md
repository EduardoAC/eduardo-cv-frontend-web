---
name: visual-regression
description: Verify browser output, screenshot differences and protected routes under fixed viewport and theme settings. Use for material rendered changes and visual defects.
---

# Visual regression

Use native captures. Compare against the reviewed revision and name the protected regions or interactions before editing. Pin capture conditions and include meaningful states. Before approving or replacing a baseline, capture the same export twice. Any run-to-run difference makes the comparison diagnostic, not a gate. Lost Pixel is opt-in (`npm run test:visual`) until its baseline is re-approved. Agent sessions skip it and never run or update its baselines unless the owner asks; use the native browser suites and section captures instead. Read [Protected sections](references/protected-sections.md) for scoped baseline comparison.

For material design, verify [current authority](../web-experience-design/SKILL.md#visual-authority) and protected regression separately. Before/after equality can establish stability. Conformance requires an accepted reference and target comparison in the relevant viewport and theme. Record intentional differences and retain historical evidence until baseline approval.

When typography is part of the comparison, verify that the browser loaded the intended primary font. The font readiness promise can resolve with a fallback after a request failure. Treat screenshots captured in that state as diagnostic evidence. Measure computed `font-size` and `line-height` on each rendered text role, including nested tags and inline language spans. Shared element styles can override a component’s intended hierarchy even when its own CSS declares the right size. For cascade defects, replay the computed-style assertion against the earlier affected export and confirm the failure identifies the specific text role. Scroll required lazy media into range and await successful decode before capture. A blank image in an older screenshot can be a capture-timing artefact. For a designed image fallback, force a failed response and inspect the painted crop. A visible text node alone can miss a browser-generated broken-image mark or an overlapping image layer. Confirm the difference in the affected crop and keep protected baseline comparisons intact.

Use stable IDs, landmarks or native elements for cross-revision comparisons. Generated component class names can change during redesigns while the underlying content stays intact. When checking network regressions, intercept outgoing requests locally and compare observed destinations against a verified baseline. Record any retained infrastructure endpoint and investigate new hosts. An intercepted request shows an attempt rather than delivery.

When intercepting requests to a static export, decode URL path segments before resolving local files. Assert successful route-specific script responses separately from the initial HTML, especially for encoded dynamic route chunks.

Compare protected regions for every affected caller. Check semantic roles, computed typography, geometry or interaction state when the intended outcome is measurable. Review whole-page hierarchy, imagery, spacing and reading order in context. When a wrapper changes its grid participation at a breakpoint, verify that the heading and adjacent copy occupy separate rows. Record the baseline digest and any tolerance or missing evidence. Replacement baselines require explicit approval.

When historical fragment targets lead to a replacement section, test both browser navigation and the visible section geometry. Empty compatibility anchors can become grid or flex items and add spacing even when every fragment resolves. Compare the heading, feedback and action positions with the original failing render and corrected output.

When a global navigation change adds a destination, compare the nav at the exact desktop transition and the open mobile menu in both themes. Capture the affected entry points and compare protected content regions independently of the expected shared header change.

For an approved overview with live data, compare the initial chart state to the reference before exercising controls. Verify the featured evidence scope, exact values and bucket count in the rendered output. A screenshot of a selected aggregate can hide a single-record default or an incorrect denominator. Check panel geometry after resolving actual text styles and links because global element rules can expand compact rows without changing the component markup.
