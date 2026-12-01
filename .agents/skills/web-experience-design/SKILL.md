---
name: web-experience-design
description: Design branded responsive web pages and interfaces using existing typography, tokens and assets. Use for composition, hierarchy and interaction changes.
---

# Web experience design

Read the relevant project profile, current render and neighbouring components. Compare relevant revisions and name the visuals and interactions that already help visitors. Define the hierarchy and reading order as observable outcomes. Use rendered references and [shared editorial styles](../../../styles/utilities/_editorial.scss) for matching controls, panels and states.

Choose image scale and placement from what the asset shows. On narrow screens, simplify typography, captions and spacing first. Keep meaningful images and actions reachable, and verify when they appear. Distinguish primary actions from passive labels in both themes. Check text wrapping, focus, keyboard operation and reduced motion.

Use native links for destinations and native buttons for actions such as copying a link. Give adjacent controls one visual family and reserve the filled treatment for the primary action. Reduce visual weight with type and padding while retaining usable touch targets.

Use purpose-based fragment IDs for reusable sections and a separate ID for the heading that labels the region. Keep previously shared fragments working when a section gets a new ID. Keep legacy anchors separate from the heading text to preserve its type styles.

Give a long editorial title the available column width before adjusting its type scale. Check the computed size of links and list items against the surrounding body copy so global typography rules cannot override the intended hierarchy. Separate major page sections with one layout gap and use a smaller gap for related items. In repeated rows, give metadata a predictable order and avoid separators that can wrap onto their own line. Keep short action labels on one line and let the controls reflow when space runs out. When restoring an approved panel, compare its copy, layout and primary action against the reviewed revision.

Review small and large widths and where the layout changes mode. Use visual-regression to record scope and evidence. Ask the owner to judge distinctive voice and composition in substantial redesigns.
