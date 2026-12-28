---
name: web-experience-design
description: Design branded responsive web pages and interfaces using existing typography, tokens and assets. Use for composition, hierarchy and interaction changes.
---

# Web experience design

Read the [project profile](../../context/project.md) and current render. Compare the relevant reviewed revision and identify the imagery, hierarchy and actions that help visitors. Start with actual material and define what they should see and do first. Use [shared editorial styles](../../../styles/utilities/_editorial.scss) for related controls, panels and states.

Every text button and button-styled link uses `editorial.control`, adding `editorial.primary-control` for a group's main action (owner decision, 26 December 2026). Keep its shape, size, colours and states rather than overriding them locally. UI colour is neutral (owner decision, 28 December 2026): selected and current states such as the current page, an active filter or the current role use `--color-selected-surface` and `--color-selected-text`, which invert with the theme like the mentoring filters and the Resume Full/Short switch. Hover strengthens the gray (`--color-text-heading`, `--color-border-strong`) and focus uses `--color-focus-ring`. Hue belongs to chart series through `--color-data-*` tokens; never use `--color-accent` or a blue literal, which `tests/theme-colour.test.mjs` rejects. Page titles use `--color-text-heading` in both themes. The exception is a title set over a photograph, which keeps its overlay colour.

## Visual authority

Use the latest explicit owner direction, then confirmed recent approved visual conventions, then shared semantic primitives, then older local patterns. Select section archetypes by visitor purpose. A URL parent alone supplies no design authority. Check the project profile for site-specific references and visual signatures.

Before material page changes, record a compact matrix of reference route, accepted revision or owner approval, observed light/dark rendering, source token or component, and target section. Explain justified protected legacy exceptions. Treat a fallback as provisional and report unavailable reference evidence. Use decorative signatures sparingly on bounded or surrounding surfaces. Keep dense reading and controls on readable surfaces and verify placement, contrast and reflow at the affected breakpoints.

Preserve the visual entry points. Check for approved artwork from the original source before settling on a text-led preview. Remove redundant chrome before reducing imagery, copy width or heading weight. Use available column space before shrinking a title. Size page and section titles from the fluid heading tokens. Cap a breakpoint-specific title size at the token so the title never shrinks as the viewport grows, and measure it on both sides of the breakpoint. Review text measure, image scale and action placement at small and wide widths. When matching a reference component, compare control placement as well as styling, including the anchored corner and inset. Keep related content close and give major sections a consistent rhythm. For editorial invitation panels with adjacent artwork, preserve a generous text-to-media gutter, use the content column for readable copy, and keep related actions in one responsive group so they scan as a single next step.

For editorial charts and articles, check computed heading hierarchy and reading size at the narrowest viewport. Keep a visual encoding tied to its measure across nearby charts. When a chart table is required, check its caption, row and column headers, keyboard focus and local overflow at the same viewport.

When extending an established site, inspect its shared Sass/CSS tokens and the rendered reference in every theme before adding page colours or component variants. Use the whole-page schematic for structure, the owner-selected section references for composition and approved text for copy. The existing design system determines resolved colours. Reuse the complete shared variant and compare computed normal, hover, active and keyboard-focus styles, since a generic pseudo-state can override a variant's surface unless the variant reapplies its resolved colour.

Check invitation actions at the first width where the illustration moves beside the copy. The narrower text column can strand a secondary action even when wider tablet captures pass. Follow the reference’s action hierarchy and give supporting links a clear keyboard focus and touch target. Measure the illustration’s top and bottom clearances when vertical balance is part of the request.

For a composition that depends on media, name its required visual slots in the acceptance contract. Verify that each slot paints its intended asset, and test native actions separately with failed image requests. Text and links that still work during an outage establish resilience. Treat a text-led final composition as a separate editorial decision that requires approval. Existing publication of a photograph or a publisher still on another route gives no automatic reuse permission. Record asset clearances individually, and use permitted local editorial artwork where it serves the same design purpose.

Keep metadata order predictable and action labels readable when controls reflow. Match the style of adjacent controls, distinguish the primary action and preserve touch targets. For a task-specific call to action, compare both the visible label and its destination in the exported page. An intact link can still lose the intended journey when the label becomes generic. Use native links for destinations and buttons for actions. Verify rendered heading weight and body typography, keyboard focus, wrapping and reduced motion in both themes. Use visual-regression for evidence. Seek owner review of substantial composition changes.

For primary actions and selected filters, pair foreground and background tokens for each theme. Check contrast in the rendered normal and selected states. A passing light-theme state does not establish dark-theme contrast, because the selected pair inverts. Validate a new data colour with the dataviz palette validator in both themes.

For discovery reviews, connect the visible reason to watch or read with the [SEO discovery method](../web-quality/references/discovery.md), keeping engagement measurements consent-aware.

For strategic navigation changes, verify the first desktop breakpoint and mobile menu open, close, focus return and current-page states. Compare what readers can see and reach from the home introduction in both themes. Preserve the established route, typography, CTA hierarchy and adjacent content.
