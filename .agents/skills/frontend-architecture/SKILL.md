---
name: frontend-architecture
description: Design or change component reuse, state ownership, server and client boundaries or rendering architecture when multiple callers or runtime constraints are affected.
---

# Frontend architecture

Trace entry points, data and runtime boundaries. Reuse existing primitives and keep curation, composition and feature orchestration with the owning page. Share a component when its callers need the same content and behaviour. Keep genuine differences in explicit data, slots or events. Prefer the existing static or server rendering path.

Apply the [visual authority rule](../web-experience-design/SKILL.md#visual-authority) when selecting shared semantic design tokens and components. Inspect protected callers before changing a primitive. Prefer a compatible local variant when shared changes would alter their behaviour or approved appearance.

Keep editorial picks in configuration. Derive recent or available items from canonical dates and status at build time. Keep eligibility separate from optional preview artwork.

Use the generated files as the SEO verification boundary. Reuse the [exported HTML reader](../../../scripts/lib/exported-html.js) for shared inspection. Keep appearance and compatibility rules with the speaking gate so editorial policy stays outside the general reader.

Keep logical IDs, analytics scope and fragments stable across public naming changes. Resolve relationships by ID to canonical routes. Use the existing generator to derive media paths and redirect earlier aliases directly to final destinations. Verify migration plans against the actual previous export. Include slide assets, rendered `srcset` variants and approved originals.

Give shared sections purpose-based fragment IDs and separate heading labels. Keep legacy anchors outside heading text to preserve its type styles. Verify affected entry points and failure paths. Keep validators outside the runtime graph.

Before refactoring shared metadata, inspect field responsibilities, every writer and consumer, inheritance, tests and generated output. Reuse the existing caller and builder capabilities. Prefer one source where fields serve the same purpose and keep legitimate exceptions where their responsibilities differ. Separate editorial data from presentation and branding when the existing architecture supports it. Assess blast radius before removing a field, and choose the smallest backward-compatible change that meets the approved outcome. Distinguish a local editorial correction from an architectural refactor.

Keep cross-format destinations as ordinary anchors in static HTML. Resolve curated relationships from canonical records and attach topic resources only to their owning hub. Preserve meaningful query and fragment semantics in the verification graph, and identify rules-based redirects separately from framework fallbacks.

When another editorial route adopts the Blog article pipeline, keep its route inventory and metadata context separate from the Blog manifest. Use the same build renderer and responsive media, with allowlisted evidence bindings for measured values and explicit compatibility for existing fragments. Verify a source-only change reaches the generated prose and TOC while the reference Blog output stays stable.

Load an opt-in heavy experience, such as a WebGL scene, only on the visitor's action: call named `import()`s (`webpackChunkName`) from the click handler, with no hover preload, and render nothing for it in the export. Prove it in the browser: no chunk request on load, hover or focus, and every chunk after the click. Then compare the route's startup bytes against a `main` build. Render its overlays into `<body>` when the experience hides `<main>`. Keep Escape and any focus trap on `document`, because a replaced control or a canvas click drops focus to `<body>`. Give each WebGL scene its own canvas: `dispose()` ends the context, and development mounts effects twice. CI runners have no GPU and Chromium no longer falls back to software WebGL, so launch Playwright with `--use-angle=swiftshader --enable-unsafe-swiftshader` and rehearse with `--disable-gpu`. When the Browser pane is hidden it throttles animation frames, so capture motion with headless Playwright.

Share styles through `components/content` modules split by consumer, such as the editorial and topic cards and breadcrumbs. A feature folder never imports another feature's stylesheet. `experimental.cssChunking` stays `false`, because Next pads CSS chunks to 30 KB with other routes' modules and sends them as render-blocking CSS. With per-route CSS, import order settles ties of equal specificity: import shared card styles after a section reset. Compare each template's CSS bytes and run a full-page visual diff of every route group that the moved modules reach.

Render site images with the server `components/SiteImage`. Importing `next/image` in any server module creates a client reference, so the page ships the image component, the site loader and the image manifest. SiteImage imports `getImageProps` from the internal module and passes the site loader, because the server build does not apply `loaderFile`. The RSC renderer adds a preload hint to the route payload for every eager `<img>` or `<link rel="preload">` in a server component, and a `<Link>` prefetch then downloads that image on the current page. Render every eager image in a server component, SiteImage and the blog heroes and first cards included, through the client `EagerImage`, which the HTML renderer preloads in that page's head only. The export should carry no image hints in its RSC payloads. Client component props are hydration data on every page, so a client image receives only the attributes its `<img>` renders. Splitting a shared client module also reorders per-route CSS. Diff computed styles on every route it reached, and state in CSS any tie the old order settled.
