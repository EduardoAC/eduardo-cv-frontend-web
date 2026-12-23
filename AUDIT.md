# SSG performance audit

Audited on 2026-12-21 against `main` at `5d662a8`. This audit changes no code. Measurement tooling lives on the throwaway branch `feature/perf-audit-tooling`.

## 1. Summary

1. **Sentry is the biggest single cost, not unshaken shared code.** It adds 69 KB gzip, 31% of the JavaScript on all 149 pages. Removing it in the lab took mobile TBT from about 65 ms to about 10 ms, raised the score by 4–8 points and cut simulated LCP by 0.5–1.2 s on every template.
2. **Tree-shaking works, but shared code still leaks into other templates in 3 places.** Factory CSS blocks rendering on blog and speaker pages, where 89% of that chunk is unused on an article. Factory pages ship 35 KB of static JSON as client code. Every `next/image` client page ships the whole image manifest.
3. **2 posts render Mermaid in the browser**, which adds 223 KB transfer and about 60–90 ms TBT. **5 posts load Gist scripts that never render.**
4. **Contact and speaker pages lazy-load their LCP image.** Hashed `/_next/static/*` files are served with `max-age=0`, so every repeat view revalidates about 14 files.
5. **Expected gain** from the S and M items: 70–80 KB gzip less JavaScript per page, about 10 KB gzip less render-blocking CSS on about 92 routes, a Lighthouse score of 95+ on most templates, and almost no revalidation on repeat views.

## 2. Baseline

### Build

- **Framework:** Next.js 16.5.3 App Router with `output: 'export'` and the **webpack** builder (`next build --webpack`). React 19.3. Sass with CSS Modules. Node 24.24.0.
- **Rendering:** every route is pure static HTML plus full App Router hydration. There are no islands, ISR or client-only routes. The export has 161 entries, including 149 HTML pages, plus `.txt` RSC payloads for client navigation.
- **Clean build:** 23.9 s wall clock (`rm -rf dist .next node_modules/.cache && npm run build`).
  - Webpack compile: 12.4 s
  - TypeScript check inside `next build`: 3.6 s
  - Static generation of 161 pages: 1.1 s
  - Prebuild and postbuild scripts: about 5 s
- **Build target:** no `browserslist`, so Next.js uses its modern defaults. Polyfills load only as a `noModule` script (110 KB), so modern browsers never download them. `tsconfig` target `ES2015` does not affect SWC output.
- **Package metadata:** `package.json` declares no `"type"` (the app is CommonJS by default) and no `"sideEffects"`. The one workspace package, `packages/ai-execution-telemetry`, is ESM and runs only in tooling.
- **Dependencies that reach the client:** all ESM. They are `next`, `react`, `react-dom`, `@sentry/*`, `web-vitals` (pulled in by Sentry) and `mermaid` (lazy).

### Per template, clean production export

These are the scripts and stylesheets that each page's HTML references. `noModule` polyfills are excluded. The JavaScript is all initial, because nothing lazy loads on these pages except Mermaid on 2 posts. The RSC payload is the inline `self.__next_f` hydration data, which is part of the HTML.

| Template (representative URL) | HTML raw / br | of which RSC payload raw | JS files | JS raw / gzip / br | CSS files | CSS raw / br |
|---|---|---|---|---|---|---|
| Home `/` | 64.5 / 9.1 KB | 32.8 KB | 14 | 719 / 222 / 188 KB | 2 | 80.6 / 11.7 KB |
| Content `/about` | 58.4 / 9.5 | 30.8 | 14 | 717 / 222 / 187 | 2 | 59.6 / 10.6 |
| Experience `/my-experience` | 112.1 / 12.8 | 58.9 | 14 | 716 / 221 / 187 | 2 | 56.7 / 9.6 |
| Contact `/contact` | 25.4 / 4.6 | 12.8 | 15 | 723 / 224 / 189 | 2 | 54.7 / 9.3 |
| Mentoring `/mentoring` | 69.7 / 9.9 | 36.4 | 15 | 728 / 226 / 191 | 2 | 70.0 / 12.0 |
| Blog listing `/blog` | 121.1 / 11.2 | 69.7 | 12 | 674 / 215 / 181 | 4 | 155.1 / 22.4 |
| Blog article `/blog/the-initialisation-trap-in-typescript` | 176.3 / 19.0 | 100.4 | 12 (+ Mermaid lazy) | 677 / 216 / 182 | 2 | 149.5 / 20.8 |
| Speaker detail `/speaker/optimising-payment-…-under-3s` | 105.5 / 13.9 | 67.8 | 14 | 732 / 227 / 192 | 3 | 170.2 / 24.8 |
| Projects `/projects` | 155.8 / 14.9 | 88.8 | 14 | 718 / 222 / 188 | 2 | 64.0 / 11.0 |
| Factory hub `/projects/software-factory` | 95.2 / 13.0 | 56.6 | 13 | 762 / 238 / 201 | 3 | 152.1 / 21.6 |
| Factory analytics `/projects/software-factory/analytics` | 194.2 / 21.5 | 126.1 | 14 | 768 / 240 / 203 | 3 | 152.1 / 21.6 |
| Factory execution `/projects/software-factory/executions/seo-branch-verification` | 46.1 / 7.1 | 27.2 | 13 | 756 / 236 / 199 | 3 | 152.1 / 21.6 |

Across all 149 HTML pages:

- HTML: minimum, median and maximum of 12.4, 65.8 and 239.2 KB.
- RSC payload: median of 38.6 KB, which is about 59% of the HTML.
- Initial JavaScript gzip: minimum, median and maximum of 200, 216 and 240 KB.

### Total output and largest chunks

The output totals 362 MB. Slides take 195 MB, images 103 MB, `generated` 28 MB, blog HTML 16 MB and `_next` 6.3 MB. All the chunks together come to 4,977 KB of JavaScript and 270 KB of CSS.

| Chunk | Raw / gzip | Pages that load it | Contents (from source maps) |
|---|---|---|---|
| `3a7aa434` | 635 / 137 KB | 0 initially (lazy, 2 posts) | `@mermaid-js/parser` |
| `90542734` | 420 / 131 | lazy | `cytoscape` (Mermaid) |
| `3308` | 408 / 131 | lazy | `mermaid` core, plus the copies of `marked` and `dompurify` that Mermaid bundles |
| **`7081`** | **347 / 106** | **149 of 149** | Next.js app router (about 190 KB) and **Sentry browser, core and nextjs plus `web-vitals` (about 102 KB)** |
| `d3ac728e` | 258 / 75 | lazy | `katex` (Mermaid) |
| **`4bd1b696`** | **200 / 63** | **149 of 149** | `react-dom` |
| `9884` | 145 / 41 | lazy | `cytoscape-fcose` (Mermaid) |
| `e413bedd`, `52733464`, `ea233666` | 114, 111 and 104 KB | lazy | `mermaid` diagram types |
| **`1418`** | **85 / 21.5** | **36** (all factory pages) | factory client views and 35 KB of JSON data |
| **`1db728b9`** | **61 / 21** | **149 of 149** | `@sentry/core` |

The 7 chunks on every page are `7081`, `4bd1b696`, `1db728b9`, `7ac451c9` (Sentry, 10 KB), `5d015edf` (Sentry semantic attributes, 5 KB), `app/layout` (16 KB) and `app/global-error` (7.5 KB). The webpack runtime and `main-app` add 10 KB.

### Lighthouse, mobile, simulated throttling, median of 3 runs

Measured on `npx serve dist`, which serves gzip. Requests to `*sentry.io*` and `*googletagmanager.com*` were blocked so lab runs would not send production telemetry. Google Analytics only loads after opt-in, so default visitors never request it. Sentry still runs its JavaScript, but its ingest request is excluded from the timings.

| Template | Score | FCP | LCP | TBT | CLS | Transfer | Requests | Unused JS | Unused CSS | JS boot-up | LCP element |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Home | 92 | 909 ms | 3,296 ms | 65 ms | 0 | 397 KB | 25 | 77 KB | 0 | 304 ms | hero `<img>`, preloaded |
| About | 94 | 909 | 3,074 | 73 | 0 | 331 | 23 | 77 | 0 | 293 | first `<img>` |
| Contact | 89 | 906 | 3,717 | 62 | 0 | 318 | 24 | 74 | 0 | 245 | decorative map `<img loading="lazy">` (F13) |
| Mentoring | 93 | 906 | 3,208 | 69 | 0 | 397 | 25 | 77 | 0 | 312 | `<p>` |
| Blog listing | 89 | 1,355 | 3,731 | 41 | 0 | 524 | 32 | 67 | 14 | 306 | `<h1>` |
| Blog article (Mermaid) | 90 | 1,205 | 3,429 | 134 | 0 | 698 | 55 | 167 | 14 | 596 | `<h1>` |
| Speaker detail | 91 | 1,359 | 3,458 | 45 | 0.020 | 405 | 35 | 65 | 15 | 314 | recording cover `<img loading="lazy">` (F13) |
| Factory hub | 88 | 1,806 | 3,731 | 37 | 0 | 569 | 67 | 64 | 12 | 379 | `<p>` |
| Factory analytics | 92 | 1,355 | 3,281 | 72 | 0 | 474 | 65 | 64 | 12 | 396 | `<p>` |

**The same build without the Sentry client** (`AUDIT_NO_SENTRY=1`, everything else identical), median of 3 runs:

| Template | Score | LCP | TBT | Transfer | JS boot-up |
|---|---|---|---|---|---|
| Home | 97 (+5) | 2,628 ms (−668) | 10 ms (−55) | 328 KB (−69) | 132 ms |
| About | 98 (+4) | 2,413 (−661) | 12 (−61) | 263 | 139 |
| Contact | 97 (+8) | 2,546 (−1,171) | 11 (−51) | 250 | 140 |
| Mentoring | 97 (+4) | 2,557 (−651) | 13 (−56) | 329 | 149 |
| Blog listing | 94 (+5) | 3,010 (−721) | 13 (−28) | 455 | 165 |
| Blog article | 95 (+5) | 2,929 (−500) | 74 (−60) | 629 | 434 |
| Speaker detail | 95 (+4) | 2,857 (−601) | 12 (−33) | 337 | 174 |
| Factory hub | 92 (+4) | 3,156 (−575) | 27 (−10) | 491 | 232 |
| Factory analytics | 96 (+4) | 2,790 (−491) | 32 (−40) | 404 | 263 |

FCP is unchanged, because Sentry doesn't block rendering. The LCP gains come from Lantern's simulated main-thread and network contention, so field LCP gains will probably be smaller. The TBT and transfer differences are direct.

### DevTools coverage, Chromium, 412 px viewport, load then 1.5 s idle, no interaction

These figures are bytes of code executed out of bytes downloaded. They are function-level and uncompressed. The CSS figure is the share of rules that matched.

| Template | JS used | CSS used |
|---|---|---|
| Home | 340 / 752 KB (45%) | 35 / 81 KB (43%) |
| Blog listing | 365 / 748 KB (49%) | 26 / 155 KB (17%) |
| Blog article (with Mermaid) | 687 / 1,614 KB (43%) | 34 / 150 KB (23%) |
| Speaker detail | 420 / 813 KB (52%) | 25 / 170 KB (15%) |
| Factory hub | 468 / 928 KB (50%) | 39 / 152 KB (25%) |
| Factory execution | 425 / 884 KB (48%) | 23 / 152 KB (15%) |
| Contact | 325 / 736 KB (44%) | 16 / 55 KB (29%) |

JS coverage of 43–52% is normal for App Router. Much of the router, the error paths and the Sentry integrations only run on navigation, on errors or on interaction. The CSS numbers are the clearer signal: blog, speaker and factory pages use 15–25% of the CSS they block on, which is F3.

## 3. Verdict on the tree-shaking hypothesis

**Tree-shaking is a contributing problem, not the main one.**

- **Tree-shaking works in the shared layer.** The root layout's own client code is 16 KB raw and 6 KB gzip:
  - `Navbar`, `ThemeToggle`, `GoogleAnalytics`, `AnalyticsPreference`, `ServiceWorkerRegistration`, `lib/theme` and `lib/analytics`.
  - No barrel is in the client graph. The only barrels, `components/layout/index.ts` and `navbar/index.ts`, have no importers or one export.
  - No CommonJS dependency reaches the client.
  - Build-only libraries stay out of the browser: `gray-matter`, `marked` and `prismjs`. Prism highlighting runs at build time in `scripts/generate-blog-manifest.js`.
  - Webpack even prunes unused JSON keys. The registry keys are mangled to `rE` and `O5`.
- **The largest shared cost is intentional, not unshaken code.** Sentry plus `web-vitals` is 69 KB gzip of the 222 KB gzip on every page. That is 31%, and it is used by no template's content. The rest of the initial JavaScript is the App Router floor: React DOM at 63 KB gzip plus the Next.js router runtime at about 85 KB gzip. Every App Router page pays that floor, whatever it renders.
- **Shared code really does reach pages that don't use it in 3 places:**
  - **CSS chunk `576b90ac`** (97 KB raw, 14 KB gzip, render-blocking) loads on 128 routes. 72 KB of it is factory CSS that 60 blog pages and 16 speaker pages never use. On an article, Lighthouse reports 89% of it unused.
  - **Factory JS chunk `1418`** (85 KB raw, 21.5 KB gzip) loads on 36 routes. Each route uses 1 or 2 of the 8 exports in `AnalyticsDatasetViews`, and 35 KB of the chunk is static JSON.
  - **The site image manifest** (36 KB raw, 3.4 KB gzip) loads on every page that renders a client-side `next/image`.

  Together these come to about 25–30 KB gzip on the affected routes. That is worth fixing, but it is less than half of Sentry's cost.

## 4. Findings

The table is sorted by estimated gain divided by effort. Sizes are minified, with gzip in brackets unless stated otherwise.

| ID | Area | Evidence | Cost | Routes: ship it / use it | Fix | Effort | Risk | Est. gain |
|---|---|---|---|---|---|---|---|---|
| F2 | Shared JS, third party | `instrumentation-client.ts:7-11` calls `Sentry.init` with `tracesSampleRate: 1`. `next.config.js:36` has `withSentryConfig`. `app/global-error.tsx:3` imports Sentry. | 190 KB raw, 69 KB gzip, 59 KB br. TBT 60 ms → 10 ms on home. A tracing transaction for every page view. | 149 / 0 (no content uses it) | Owner decision. **(a)** Keep error capture only: set `bundleSizeOptimizations: { excludeTracing: true, excludeDebugStatements: true }` in `withSentryConfig`, drop `tracesSampleRate`, and measure. **(b)** Lazy-init Sentry after `requestIdleCallback` with a dynamic `import('@sentry/browser')` and a small `window.onerror` buffer. **(c)** Remove the client SDK from this static site. | S for (a), M for (b), S for (c) | Medium. Less telemetry. Needs an owner call on what Sentry is for. | Up to 69 KB gzip (31%) on every page. Lab: score +4 to +8, LCP −490 to −1,170 ms, TBT −10 to −60 ms, JS boot-up time about halved (home 304 → 132 ms) |
| F1 | Caching | `public/_headers:25-29` serves `/_next/static/css/*` and `/_next/static/chunks/*` with `max-age=0, must-revalidate`. It came from commit `42f15fc`, "fix(force): cache purge". | About 14 conditional requests per repeat view, each one RTT, plus re-downloads after any eviction | 149 / — | Serve hashed `/_next/static/*` (and `/_next/static/media/*`) with `public, max-age=31536000, immutable`. Keep HTML, `.txt`, `theme-init.js` and `service-worker.js` at `max-age=0`. The filenames are content-hashed, so a stale chunk can never be served for new HTML. | S | Low. The 2026-03 purge was for unhashed content, and the cache-retirement service worker still clears legacy caches. | Repeat view: about 14 fewer requests on the critical path |
| F13 | LCP image lazy-loaded | `app/contact/page.tsx:28` renders the decorative map `<Image>`, the LCP element, without `preload`, so it gets `loading="lazy"`. `app/speaker/RecordingPanel.tsx:43` renders the recording cover `<Image>`, the LCP element on speaker pages that have a recording, also lazy. Only decks without a video get `prioritiseOpening` (`app/speaker/[slug]/page.tsx:111`). | Contact has the worst LCP of the content templates (3,717 ms). The speaker cover is discovered late. | Contact and about 10 speaker pages with recordings | Add `preload` (the Next.js 16 replacement for `priority`) to the contact map and to the first recording cover. For the decorative map, consider a CSS background or a smaller image. | S | Low | LCP on 2 templates. Measure it; I expect a few hundred ms in the lab. |
| F3 | CSS chunking | `app/projects/software-factory/FactoryEditorial.tsx:4-5` imports `Blog.module.scss` and `BlogList.module.scss`. `app/speaker/[slug]/page.tsx:7` imports the blog `Breadcrumbs`. Next.js merges these into `576b90ac.css`, which holds 72 KB of factory CSS and 25 KB of blog CSS. | 97 KB raw, 14 KB gzip, render-blocking. Lighthouse: 89% unused on an article, about 450 ms estimated blocking. | 128 / blog CSS used by about 76, factory CSS by 36 | Try `experimental.cssChunking: 'strict'` first. If that doesn't split the factory styles out, move the blog styles that factory and speaker reuse (card, list, breadcrumb) into a small shared module. Then stop importing the full `Blog.module.scss` and `BlogList.module.scss` from factory, and the blog `Breadcrumbs` from speaker. | S to M | Low to medium. CSS order changes, so a visual regression check is needed. | About 10 KB gzip of render-blocking CSS on about 92 routes. Lighthouse estimates 450 ms (article) and 600 ms (listing) of render-blocking time for this file. Not yet measured as a change. |
| F6 | Render-blocking script | `app/layout.tsx:58` adds an explicit preload and `:61` a synchronous `<script src="/theme-init.js">`. The HTML has the preload twice. `_headers` serves the file with `max-age=0`. | 1.4 KB, but it blocks the parser and is revalidated on every page view | 149 / 149 | Inline the script in `<head>`. The project already has `generate-csp-hashes`, so add its hash to the CSP. At minimum, drop the duplicate preload and cache the file for a short time. | S | Low | One blocking round trip off every page |
| F7 | Service worker | `components/layout/ServiceWorkerRegistration.tsx:13-16` registers `/service-worker.js` (served `no-store`) and calls `registration.update()` on every load. The worker only retires the legacy origin. | 2 extra requests and a service-worker install on every page view | 149 / legacy-origin visitors only | Register only when `location.origin` is the legacy origin, or after `requestIdleCallback`, and drop the explicit `update()`. Keep the worker file deployed so old clients still retire. | S | Low | 2 requests per page view and less idle main-thread work |
| F12 | Third party, and broken | `components/blog/BlogPostEnhancer.tsx:174-191` injects `https://gist.github.com/<id>.js` with `async`. The Gist script uses `document.write`, which Chrome ignores for async scripts. The console shows "Failed to execute 'write' on 'Document'…" twice, and 0 gists render on `/blog/managing-concurrency-in-chrome-extensions`. | 1 third-party script per gist and a connection to `gist.github.com`, for nothing rendered | 5 posts / 0 (nothing renders) | Fetch each gist at build time in `generate-blog-manifest.js` and highlight it with the existing Prism pipeline. Keep the "View code example on GitHub Gist" link as the fallback. | S to M | Low | Fixes a visible defect and removes a third-party request on 5 posts |
| F4 | Build-time code in the client | `components/blog/BlogPostEnhancer.tsx:41` calls `import('mermaid')` on mount for every `.snap-mermaid` block | 10 lazy scripts: 223 KB transferred, 837 KB uncompressed. The article has TBT of 134 ms against 37–73 ms elsewhere, JS boot-up of 596 ms against 245–396 ms, and main-thread work of 1,131 ms against 518–930 ms. The bundle pulls in `@mermaid-js/parser`, `cytoscape`, `katex` and `dayjs`. | 2 posts / 2 posts, rendering static diagrams | Render the 8 diagrams to inline SVG at build time in `scripts/generate-blog-manifest.js`, which already runs `marked` and `prismjs`. Use separate SVGs for light and dark themes, or CSS variables. Keep the source as a `<details>` fallback. Interim option: import Mermaid only when the diagram nears the viewport (`IntersectionObserver`). | M | Low. Matching the theme needs care. | 223 KB transfer and about 60–90 ms of TBT on 2 posts |
| F5 | Hydration data, shared client module | `app/projects/software-factory/AnalyticsDatasetViews.tsx:1-8` is a `'use client'` module with 8 exports. It imports `FactoryEditorial`, which pulls in `FactorySections`, `ActiveFactoryTab`, `lib/factory/evolution.ts:1-3` and 3 JSON imports. `lib/factory/analytics-datasets.ts:4` imports the registry JSON. | Chunk `1418`: 85 KB raw (21.5 KB gzip), of which 35 KB raw (8 KB gzip) is static JSON | 36 / each route uses 1 or 2 of 8 exports | Move `EvidenceSection` and `EditorialProse` into a client-safe file with no `evolution` import. Split `AnalyticsDatasetViews` into one file per view. Pass the data each view needs as props from the server page, instead of importing inventory and evolution JSON on the client. | M | Low. Covered by factory tests and the visual baseline. | About 10–15 KB gzip on 36 factory routes |
| F8 | Image loader data in the client | `next.config.js:21` `loaderFile` points to `lib/images/siteLoader.ts:1`, which imports all of `generated/site-image-manifest.json` (55 images). It is bundled wherever a client component renders `next/image`, such as `FactoryImage` and `ReviewerAvatar`. | Chunk `3316`: 36 KB raw, 3.4 KB gzip, plus parse time | Every page that renders `next/image` / 1 image per component | Resolve `src` and `srcSet` on the server and pass them to client components as props, or use a plain `<img>` there. Alternatively, emit a per-image loader map at build time. | S to M | Low | 3.4 KB gzip and about 36 KB less parsing on those pages |
| F10 | Build | `next build` type-checks (3.6 s of 23.9 s), and CI runs `npm run typecheck:app` again (`.github/workflows/deploy-cloudflare.yml:71`) | 3.6 s per build | Build only | Optional: set `typescript.ignoreBuildErrors` only if CI keeps `typecheck:app` as a gate before deploy | S | Medium, because a local build could pass with type errors | 15% of build time. Build time is not a problem. |
| F9 | HTML weight | `components/blog/MarkdownRenderer.tsx:87` renders the article with `dangerouslySetInnerHTML`. The same HTML is also serialised into the RSC payload as text row `37:T` (43.9 KB on the TypeScript post). | The article body is shipped twice. HTML 176 KB raw, 19 KB br. | 30 articles | Accept it for now: it is the App Router's cost for server content. The structural fix is to not hydrate article bodies. Revisit only after F2–F5. | L | Medium | About 5–8 KB br per article |
| F11 | Dead code | `app/lib/about-me.ts`, `app/lib/travel-map.ts` and `app/lib/country-codes.ts` have no importers. `components/layout/index.ts` (barrel) has no importers. `next.config.js:28` sets `optimizePackageImports` for `react-icons` and `framer-motion`, which are not installed. | 0 bytes shipped: unreachable code never enters a bundle | — | Delete them as hygiene, in a separate commit | S | None | None at runtime |

### Checked and fine (no finding)

- **Fonts:** one Inter latin variable `woff2` (48 KB) is preloaded through `next/font`, with `font-display: swap`. The other subsets load only when their `unicode-range` is used.
- **Images:**
  - WebP with `srcset` and `sizes` everywhere sampled.
  - Explicit `width` and `height` on every sampled `<img>`. CLS is 0.000 on every template.
  - Below-the-fold images use `loading="lazy"`.
  - The home hero is preloaded. The article hero uses `fetchPriority="high"`.
- **Blog listing:** Lighthouse picks the `<h1>` as LCP, so the lazy card images do not delay it.
- **Third parties:** Google Analytics only loads after opt-in (`lib/analytics.ts:16`, with Global Privacy Control and Do Not Track respected) and uses `afterInteractive`. The only other third-party scripts are the Gist embeds on 5 posts (F12).
- **Polyfills:** `noModule` only.
- **Dynamic registries:** no `import * as X; X[name]` patterns and no component maps over every block type. Blog content is pre-rendered HTML, not a client block registry.
- **Build:** 24 s for 161 pages. Data reads come from generated JSON, and prebuild validators take about 5 s. Nothing is fetched per page.

## 5. Quick wins (under an hour each)

1. **F13:** add `preload` to the contact map and the first speaker recording cover.
2. **F1:** immutable cache headers for `/_next/static/*`.
3. **F2 (a):** add Sentry `bundleSizeOptimizations` and drop tracing, then measure. If the gain is small, raise options (b) or (c) with the owner.
4. **F3, first attempt:** set `experimental.cssChunking: 'strict'` and check that `576b90ac` splits.
5. **F6:** drop the duplicate `theme-init.js` preload. Inlining it also needs the CSP hash.
6. **F7:** gate service worker registration to the legacy origin.
7. **F11:** delete the dead files and the stale `optimizePackageImports` entry.

## 6. Order of work and how each change is checked

Make one change per commit. After each one:

1. Run a clean build: `rm -rf dist .next node_modules/.cache && npm run build`.
2. Re-run the per-route asset table for the 12 representative URLs.
3. Re-run Lighthouse 3 times on the 9 Lighthouse URLs and compare medians with the baseline above.
4. Re-run coverage.

The tooling is on `feature/perf-audit-tooling` in `audit-tooling/`.

| Step | Change | Templates to compare | Pass condition | Regression checks |
|---|---|---|---|---|
| 1 | F1 cache headers | All (header check only) | `curl -I` on a chunk shows `immutable`. Repeat-view request count drops. | Deploy preview. HTML still `max-age=0`. |
| 2 | F2 Sentry (owner picks a, b or c) | All 9 Lighthouse URLs | Initial JS gzip down ≥ 40 KB for (a) or ≥ 65 KB for (b) and (c). TBT not worse. | Trigger a test error and confirm it reaches Sentry under (a) or (b). Check `global-error` still renders. |
| 3 | F3 CSS chunking | Blog article, blog listing, speaker detail, factory hub, factory analytics | No factory CSS on blog or speaker pages. Unused CSS on the article falls below 30%. FCP not worse. | `npm run test:visual` (Lost Pixel). Check the speaker breadcrumb and the factory cards, which use blog styles, in both themes. |
| 4 | F5 factory client split | Factory hub, analytics, execution, directory entry | Chunk `1418` shrinks or splits. Factory route JS gzip down ≥ 8 KB. | `npm run test:factory`. Dataset views still load, and the active tab still scrolls into view. |
| 5 | F4 Mermaid at build time | Both Mermaid posts, plus one plain post as a control | No Mermaid chunks requested. TBT down. Diagrams identical in light and dark. | `npm run blog:verify`, visual check of the 8 diagrams, theme toggle. |
| 6 | F13, F6, F7, F8 small items | Contact, speaker detail, home, mentoring, factory hub | Contact and speaker LCP improved, and LCP image not lazy. One fewer blocking request. 2 fewer service worker requests. `3316` gone from pages that don't need it. | Theme has no flash on load (test with an explicit light preference under a dark OS setting). Legacy-origin redirect still works. |
| 7 | F12 Gists at build time | The 5 Gist posts | No `gist.github.com` requests, and the code examples are visible | `npm run blog:verify`, visual check of one post in both themes |
| 8 | F11 hygiene | None | Build passes | `npm run validate:fast` |

If a change gives no measurable gain, revert it and record the result here.

## 7. Results of the approved changes

Approved scope: item 4 (CSS split by consumer), item 6 (Mermaid at build time), item 8 (Gists at build time) and item 9 (stale `optimizePackageImports`). Everything else in section 4 is still open. Branch `feature/perf-css-boundaries-build-time-embeds`, from `main` 5d662a8. Nothing is pushed.

Each change was measured from a clean build. Lighthouse runs are mobile with simulated throttling, median of 3, with the "before" build made just before the "after" build. Visual checks are full-page screenshots in light and dark at 412 and 1280 px, with Sentry, GTM and Gist blocked. Screenshots were reproducible pixel for pixel between two baseline runs.

### Commits

| Commit | Change | Finding |
|---|---|---|
| 2250b93 | Drop `optimizePackageImports` for `react-icons` and `framer-motion`, which the site doesn't import. The dead files listed in F11 stay: nothing imports them, so they're never bundled. | F11 (part) |
| 575ff96 | Move the editorial card, topic card and breadcrumbs into `components/content` modules split by consumer. Feature folders no longer import each other's styles. Set `experimental.cssChunking: false`. | F3 |
| 935e75e | Render Mermaid to SVG at authoring time (`npm run blog:diagrams`), inline it at build, and remove the runtime import. | F4 |
| 4076164 | Snapshot Gists (`npm run blog:gists`), inline them as Prism-highlighted code blocks with the Gist link kept, and remove the script injection. | F12 |
| 41de6f1 | Record the CSS boundary rule in the frontend-architecture skill. The web-quality performance reference records the diagram and Gist flow (in 935e75e and 4076164). | Learning |

### Per template, all exported routes, main vs branch (averages per page)

| Template | Pages | CSS raw | CSS gzip | CSS br | CSS files | JS gzip |
|---|---|---|---|---|---|---|
| Home | 1 | 80.6 → 80.8 KB | 13.4 → 13.4 | 11.7 → 11.7 | 2 → 2 | 222.1 → 220.8 |
| Blog article | 30 | 149.5 → 65.3 KB | 24.0 → 12.7 | 20.8 → 11.1 | 2 → 2 | 216.2 → 214.2 |
| Blog archive | 35 | 154.5 → 69.1 KB | 25.7 → 13.4 | 22.2 → 11.8 | 3.8 → 2 | 214.8 → 213.5 |
| Speaker detail | 15 | 170.2 → 75.1 KB | 28.5 → 15.1 | 24.8 → 13.1 | 3 → 3 | 227.3 → 226.0 |
| Speaker index | 1 | 73.1 → 73.3 KB | 14.4 → 14.4 | 12.6 → 12.6 | 2 → 2 | 224.3 → 223.0 |
| Factory | 48 | 152.1 → 115.7 KB | 24.9 → 20.4 | 21.6 → 17.9 | 3 → 3.6 | 233.0 → 230.9 |
| Other | 19 | 52.6 → 50.5 KB | 10.1 → 9.7 | 8.8 → 8.5 | 1.5 → 1.5 | 217.6 → 216.3 |

The static JS column excludes the Mermaid chunks, which loaded on demand. Lighthouse transfer below includes them.

### Item 4, CSS (575ff96)

| Page | Score | FCP | LCP | TBT | Transfer | Unused CSS |
|---|---|---|---|---|---|---|
| /blog | 89 → 90 | 1,355 → 1,053 ms | 3,731 → 3,585 ms | 41 → 37 ms | 524 → 513 KB | 14 → 0 KB |
| Blog article (initialisation trap) | 90 → 90 | 1,205 → 1,054 ms | 3,429 → 3,420 ms | 134 → 134 ms | 698 → 693 KB | 14 → 0 KB |
| Speaker detail (payment critical path) | 91 → 93 | 1,359 → 1,053 ms | 3,458 → 3,272 ms | 45 → 42 ms | 405 → 391 KB | 15 → 0 KB |
| Factory hub | 88 → 88 | 1,806 → 1,805 ms | 3,726 → 3,725 ms | 37 → 73 ms | 569 → 567 KB | 12 → 0 KB |
| Factory analytics | 92 → 92 | 1,355 → 1,204 ms | 3,283 → 3,279 ms | 73 → 72 ms | 474 → 469 KB | not measured |

- **Kept.** It removes render-blocking CSS from 80 blog and speaker pages, with a 150–300 ms FCP gain.
- **Factory hub TBT doubled (37 → 73 ms).** It was reproduced in back-to-back runs. FCP, LCP and JS bootup barely moved (373 → 384 ms). The cause isn't confirmed. In the first run's trace, the longest task in chunk `7081` grew from 150 to 296 ms. The hub also now fetches three small CSS files for linked routes after first paint. The other two runs show no such growth in main-thread totals, yet TBT was 69–71 ms in all three. Owner decision: accept it, or investigate it with F5, which splits the factory client chunk.
- **Visual check.** 112 screenshots across 28 routes are pixel-identical to main, after one fix. Per-route CSS changed the load order, so the factory section's `font: inherit` reset began to beat the topic card's link weight. Importing the shared card styles after the factory section stylesheet restored it.

### Item 6, Mermaid (935e75e)

| Page | Score | TBT | JS bootup | Transfer | Requests | Unused JS | HTML gzip |
|---|---|---|---|---|---|---|---|
| Frontend infrastructure (5 diagrams) | 88 → 92 | 227 → 65 ms | 909 → 319 ms | 701 → 499 KB | 56 → 49 | 165 → 67 KB | 36.1 → 64.3 KB |
| Initialisation trap (1 diagram) | 90 → 93 | 139 → 36 ms | 588 → 312 ms | 693 → 480 KB | 56 → 49 | 167 → 67 KB | 31.9 → 41.2 KB |

- **Diagram count.** There are 6 diagrams, not the 8 the audit estimated.
- **Geometry.** The SVG geometry is byte-identical to the client render.
- **Colours.** Light and dark colours that differ became CSS variables set by the site's theme selectors, so a theme toggle now recolours diagrams too.
- **Style pruning.** Unused Mermaid style rules were removed, which cut each SVG by about 5 KB.
- **HTML weight.** HTML grows because the SVG appears twice, in the markup and the RSC payload (F9).
- **Default profile.** 24 element screenshots (6 diagrams, 2 themes, 2 widths) are pixel-identical to the previous build.
- **Height difference.** Pages are 6 px shorter, because Mermaid no longer appends its `mermaidTooltip` div to `<body>`.
- **Reduced-motion harness.** The client render drew two diagrams offset and clipped. Half of the "old model" diagram was missing. The static SVG is complete.

### Item 8, Gists (4076164)

- **Before.** No Gist example reached readers. 22 references loaded a script whose `document.write` the browser ignores. 6 references in the React HOC post had no owner and rendered as literal `gist:<id>` text.
- **After.** 28 examples across 6 articles render as highlighted code, and the copy button works. Each keeps its "View code example on GitHub Gist" link.
- **No live API call at build.** Snapshots live in `content/gists/`, so the deploy build makes no network request and needs no GitHub API quota.
- **Language sync article.** Requests drop 55 → 47 and transfer drops 489 → 436 KB, with LCP and TBT unchanged (within noise). HTML gzip grows 19.4 → 25.2 KB.
- **Size warning.** The Chrome extension testing article passes the 220 KB article HTML warning threshold (233 KB). It's a warning, not an error.
- **Visual check.** In the 20-route screenshot set, only the one Gist article changed, as expected. The other two Gist articles checked also changed only where code now appears.

### Authoring flow added

- **Diagrams.** After a diagram or the diagram palette changes, run `npm run build && npm run blog:diagrams`, then build again.
- **Gists.** After adding a Gist, run `npm run blog:gists`. Add `--refresh` to re-fetch existing Gists.
- **Safety net.** `postbuild` fails when a diagram has no SVG or a Gist has no snapshot.
- **Token.** The shell's `GITHUB_TOKEN` was rejected by the API (401). The script falls back to anonymous requests, which cover the current 27 Gists.
