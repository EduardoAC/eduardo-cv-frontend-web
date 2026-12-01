---
name: web-quality
description: Diagnose technical SEO or performance regressions using served responses, reproducible local measurements and project-specific budgets.
---

# Web quality

- Indexing, canonical URLs or route metadata → [SEO](references/seo.md).
- Resource weight, rendering or responsiveness budgets → [performance](references/performance.md).

Identify the route, metric and comparison conditions first. Use actual responses or browser output and repository-native validators. Keep user-facing content and accessible behaviour intact. Record observed results, expected limits and any measurement gaps.

For visual changes, verify meaningful content and links in the static HTML and check media loading, accessible names and keyboard access in the browser. Prioritise the first meaningful image and use smaller or deferred assets for later previews. Compare equivalent exports and report transfer changes separately from rendered usability.

Keep meaningful media descriptions in semantic, server-rendered HTML. Verify text and direct links in the production export and exercise fragment targets without JavaScript. Keep structured collections aligned with what the page lists.
