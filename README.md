# Eduardo Aparicio Cardenes Interactive CV

Hi readers, my name is Eduardo Aparicio Cardenes.

This repository powers [eduardoac.dev](https://eduardoac.dev/), my personal website and interactive CV. I originally built it because a normal CV never felt like enough space to explain how I work, what I build, and why certain projects mattered. Over time it became something broader: a place where profile, projects, writing, experience, and mentoring can live together in one maintainable frontend application.

Today the site is built with Next.js, TypeScript, and a static deployment pipeline, but it still serves the same purpose it had at the beginning: to present the work behind the job titles, not only the job titles themselves.

## Live Site

Production URL: [https://eduardoac.dev/](https://eduardoac.dev/)

## Why This Project Exists

I built this project to go beyond a standard CV.

I wanted one place where I could show my professional profile, explain the thinking behind my work, document projects properly, publish technical writing, and make it easier for people to understand the wider story behind my career. That is why this repository is not just a portfolio site and not just a blog either. It is a personal platform that brings together profile, writing, project storytelling, experience, and discoverability in one product.

The technical side matters as much as the content. I also use the site as a real piece of frontend engineering: something that should stay maintainable, perform well, scale with more content, and reflect the standards I care about in production work.

## How This Project Evolved

The history below comes from the repository itself, not from reconstructed memory.

1. **1 August 2015**: the repository starts, followed immediately by the commit titled `Installation of Yii2 framework for frontend website`. This is the beginning of the PHP and Yii2 version captured in this repo.
2. **August to October 2015**: the site was built section by section. The homepage, profile areas, projects, blog and forum entry points, jobs timeline, footer, menu, metadata, about page, and contact experience all arrived incrementally rather than as one finished launch.
3. **January 2016**: the next wave added the projects page, the first `how do I build it` page, role-specific profile pages, work experience, Google Analytics, sitemap support, and coming soon placeholders for the blog and forum.
4. **29 June 2025**: the major migration commit moved the project from the old PHP and Yii2 implementation into Next.js and reframed it as a modern frontend application, with static export, styling cleanup, performance work, maintainability improvements, and visual regression tooling.
5. **July 2025 onward**: the project kept evolving. Blog implementation, sitemap work, theming, service worker versioning, Medium article import, the mentor profile, and ongoing clean-up turned the site into the richer platform it is now.

One detail is worth stating carefully. A later migration label refers to `PHP/Yii2 (2014) -> Next.js 14 (2024)`, which reflects the broader story behind the platform. The current repository history itself starts on **1 August 2015**, so that is the stricter date used throughout this README.

## Core Areas Of The Site

- **Profile and interactive CV**: the homepage, about page, and role-specific profile routes present my background from different angles.
- **Blog**: the site includes a statically generated blog with archive pagination, topic archives, related posts, and newsletter subscription.
- **Projects**: `/projects` curates flagship work, developer tooling, hackathons, and earlier ventures into a browsable archive.
- **Experience**: `/my-experience` turns work history into a timeline rather than a short bullet list.
- **Mentoring and discoverability**: `/mentor-profile`, contact routes, metadata, sitemap, robots rules, and internal linking make it easier for people to find the right part of the site.

## Tech Stack

| Area | Implementation |
| --- | --- |
| Runtime | Node.js `26.15.0` (LTS) with npm `11.21` |
| Framework | Next.js `16` with the App Router |
| UI | React `19` |
| Language | TypeScript |
| Styling | Sass, CSS Modules, and shared `styles/snap-components` styles |
| Content | Markdown posts parsed with `gray-matter` and `marked`, with syntax highlighting via `PrismJS` |
| Blog image pipeline | `sharp` generates build-time responsive WebP variants for local blog images |
| Monitoring | Sentry and Google Analytics |
| Quality tooling | ESLint, Next.js type generation, Lost Pixel, Playwright |
| Deployment | Cloudflare Pages for the static site, plus a Cloudflare Worker for newsletter subscriptions |
| Email integration | Resend, through the subscription worker |

## Local Development

### Prerequisites

- Node.js `26.15.0`, as defined in [`.nvmrc`](./.nvmrc)
- `npm` 11.10 or later (Node 26.15.0 bundles 11.21.3)

[`.npmrc`](./.npmrc) sets `min-release-age=30`, so npm only resolves versions published more than 30 days ago. Locked versions still install. When a security fix is newer than that, install it once with `--before=<date>` and record the reason in the pull request. The `allowScripts` field in `package.json` denies dependency install scripts that the build does not need. Review any new entry that npm reports before approving it.

### Install And Run

```bash
nvm use 26.15.0
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

`npm run dev` regenerates the blog manifest and rendered article artefacts before the dev server starts.

### Useful Commands

```bash
# Build and preview the static export
npm run build
npm run serve

# Quality checks
npm run lint
npm run typecheck
npm run blog:validate
```

If you want to run visual regression tests on a new machine, install Playwright browsers first:

```bash
npx playwright install
```

Lost Pixel is opt-in. Run `npm run test:visual` against an existing export. It skips in AI agent sessions (Claude Code, Codex) unless `FACTORY_ALLOW_LOST_PIXEL=1` is set. No validation profile or CI workflow runs it until two known issues are fixed and the baseline is re-approved:

- The baseline is stale. Main reports 56 differences, and 4 `projects` references are missing because the shots still use the old `my-projects` name.
- Captures are not deterministic. Shooting the same export twice changed 19 of 60 screenshots. Make the captures stable before you regenerate or approve any baseline.

### Optional Environment Variables

- `NEXT_PUBLIC_BASE_URL`: overrides the canonical host used for metadata, sitemap, and robots output. If omitted, the production domain is used.
- `NEXT_PUBLIC_SUBSCRIPTION_ENDPOINT`: preferred browser-side endpoint for the newsletter form.
- `NEXT_PUBLIC_EMAIL_WORKER_URL`: legacy fallback for the newsletter form.
- `NEXT_PUBLIC_CONTACT_ENDPOINT`: browser-side endpoint for the contact form. If omitted, the production contact Worker is used.

## Project Structure

| Path | Purpose |
| --- | --- |
| `app/` | App Router pages, metadata, sitemap, robots, manifest, and route-specific page logic |
| `components/` | Shared UI, blog rendering, layout, profile sections, navigation, and content blocks |
| `content/posts/` | Markdown source for blog articles |
| `generated/` | Build-time blog manifest and rendered article artefacts |
| `lib/` | Shared blog, SEO, theme, and profile data utilities |
| `public/` | Static assets, legacy redirects, icons, and generated blog image variants |
| `scripts/` | Blog generation, validation, export verification, service worker generation, CSP helpers, and reporting utilities |
| `workers/subscription-handler/` | Cloudflare Worker used by the newsletter flow |
| `workers/legacy-site-redirect/` | Historical Cloudflare Worker route for retiring service workers installed by the legacy domain |
| `docs/` | Deeper notes on performance, rollout, and blog architecture |

## Content, SEO, And Performance

- Blog posts live in `content/posts/*.md`, and the file name becomes the route slug.
- `predev` and `prebuild` run `scripts/generate-blog-manifest.js`, which produces `generated/blog-manifest.json`, `generated/blog-posts.json`, and responsive local blog image variants under `public/generated/blog-images/`.
- For a transparent illustration with light and dark artwork, add `image-themed` to the markdown alt text and link the `*-light.<ext>` file. The build pairs it with the `*-dark.<ext>` sibling and fails if either is missing. CSS shows the variant for the explicit theme, or the system preference in automatic mode, so the browser downloads only that variant.
- For a wide figure that is unreadable on phones, add `image-narrow` to the markdown alt text and add a phone layout as its `*-narrow.<ext>` sibling. The build fails if the sibling is missing. CSS shows the phone layout below 640px, the browser downloads only the variant it shows, and RSS keeps the wide one. On wider screens the wide layout is capped at 960px, so draw its labels to stay readable at that width; an expand icon in the figure's top-right corner, shown on hover or focus with a mouse and always on touch screens, opens the full source in a dialog titled with the figure's `Figure N:` caption. Tapping the figure itself does nothing, so it never interrupts scrolling.
- Articles are rendered to HTML at build time rather than parsed in the browser for primary content. Client-side enhancement is limited to progressive behaviour such as table-of-contents highlighting, anchor scrolling, and gist embeds.
- Archive and tag routes are generated from shared logic in `lib/blog/archive.ts`. The current rules are `8` posts per archive page and a minimum of `2` posts before a tag gets its own archive.
- Blog pages emit canonical URLs, Open Graph and Twitter metadata, JSON-LD, reading time, table-of-contents data, and related post links.
- `app/sitemap.ts`, `app/robots.ts`, and `app/manifest.ts` keep discoverability assets inside the application build.
- `postbuild` generates the service worker and speaking redirects, then verifies the exported blog and speaking routes. It also fails when a local image over 20 KB is served at every `srcset` width, which means its source is missing from `scripts/lib/site-image-config.js` and phones would download the desktop file. See the [speaking publishing contract](docs/speaker-quality-contract.md) for checks and the dry-run migration workflow.
- Sentry and Google Analytics are already wired into the application shell.

## Deployment

The site is built as a static export. [`next.config.js`](./next.config.js) sets `output: 'export'` and writes the production artefact to `dist/`.

Deployment is currently handled through [`.github/workflows/deploy-cloudflare.yml`](./.github/workflows/deploy-cloudflare.yml). The workflow:

1. installs dependencies with `npm ci`, then starts installing headless Chromium in the background
2. runs the formatting check, type-aware Oxlint, Knip, `npm run worker:typecheck`, the service worker migration tests and the UI integration tests
3. restores the Next.js build cache and runs `npm run build`, while the ESLint compatibility rules and the Software Factory tests run alongside it
4. checks the generated application types with `npm run typecheck:app`
5. runs the browser test group while the export test group runs alongside it, then the SEO checks
6. runs `npm run generate-csp-hashes`
7. deploys `./dist` to Cloudflare Pages
8. deploys the subscription and contact workers with Wrangler

Pull requests run the same checks in three parallel jobs: the static checks and unit tests, the export built with a configured contact Worker, and the pull request export with its browser, export and SEO checks. [`scripts/factory/ci-gate.mjs`](./scripts/factory/ci-gate.mjs) runs a check in the background and reports it in its own named step.

Environment details that matter:

- `NEXT_PUBLIC_BASE_URL` should match the deployed host so canonical URLs, Open Graph URLs, and `sitemap.xml` stay correct.
- The frontend newsletter flow prefers `NEXT_PUBLIC_SUBSCRIPTION_ENDPOINT`, with `NEXT_PUBLIC_EMAIL_WORKER_URL` still supported as a fallback.
- The subscription worker (newsletter) expects `RESEND_API_KEY`, `FROM_EMAIL`, `ALLOWED_ORIGIN`, `EMAIL_KV`, and `AUDIENCE_ID`.
- The contact worker expects the `CONTACT_EMAIL` binding, `EMAIL_KV`, and the `CONTACT_FROM_EMAIL` and `TO_EMAIL` secrets, set in the Cloudflare dashboard. See `workers/contact-handler/README.md`.

Because production is a static export, caching is mainly a Cloudflare concern rather than a Next.js server concern. Hashed assets under `/_next/static/` and generated blog images are suitable for aggressive caching, while HTML routes, `sitemap.xml`, `robots.txt`, and `manifest.webmanifest` need normal revalidation. `service-worker.js` is a cache-retirement script and must use `no-store` so browser or edge TTL settings cannot delay its installation. Pages no longer register it: a browser checks an existing registration for updates when it navigates, which installs the retirement script for visitors who still have an old worker, and new visitors skip the registration request.

The legacy hostname now redirects to `https://eduardoac.dev` and is no longer deployed from the normal CI workflow. If the old-domain service worker retirement route is needed again, `workers/legacy-site-redirect/` contains the preserved Worker source and deployment notes.

## Scripts Reference

| Script | Purpose |
| --- | --- |
| `npm run dev` | Starts the Next.js dev server after regenerating blog artefacts |
| `npm run build` | Validates source, builds the site and verifies the exported blog and speaking routes |
| `npm run speaker:check` | Builds the static export and runs speaking acceptance and Chromium checks |
| `npm run speaker:verify` | Rechecks the current speaking export without rebuilding. Use `-- --json` for findings or `-- --plan <file>` for a dry-run route move |
| `npm run serve` | Serves the static `dist/` export locally |
| `npm run format:check` | Checks the managed configuration, Vitest config and UI integration tests. `npm run format` writes the same scope |
| `npm run lint` | Runs type-aware Oxlint over app, scripts, tests and Workers, then the remaining ESLint compatibility rules. `npm run lint:fix` applies safe fixes |
| `npm run knip` | Fails on unused files, exports and dependencies. It runs in the pre-commit hook, which `npm install` enables, and as its own Knip check on pull requests. `knip.jsonc` lists the entry points its plugins cannot see |
| `npm run typecheck` | Prepares generated inputs and checks app and Worker projects with native TypeScript |
| `npm test` | Runs the required behavioral groups against an existing export. Lost Pixel is opt-in through `test:visual` |
| `npm run test:factory` | Discovers Factory suites through their directory or filename prefix |
| `npm run test:integration` | Runs Node export contracts and Vitest UI integration. Use `test:integration:node` or `test:integration:ui` for a focused run |
| `npm run test:browser` | Runs browser and release suites against the export |
| `npm run test:review` | Runs historical review suites separately. Some Mentoring assertions describe the older archive. Set `MENTOR_DESIGN_BASE_URL` for the served design comparison |
| `npm run test:visual` | Runs Lost Pixel against an owned preview of the export |
| `npm run validate:fast` | Checks formatting, native lint and Knip. Append `-- tests/file.test.mjs` for focused Node tests. Validation prints one line per gate, writes logs and prints the path of the run's JSON summary; set `FACTORY_VALIDATION_VERBOSE=1` to stream output |
| `npm run validate:impacted` | Adds affected suites from the working tree and the merge base with `origin/main`. Use `-- --base <ref>` to compare another base |
| `npm run validate:full` | Runs the pull-request quality gates, including both speaking enquiry configurations. Lost Pixel is not part of it |
| `npm run validate:visual` | Opt-in. Starts an owned preview of the existing export, runs Lost Pixel and closes the preview |
| `npm run blog:validate` | Regenerates blog artefacts and validates markdown, images, and manifest integrity |
| `npm run blog:verify` | Verifies the built blog output in `dist/` |
| `npm run blog:report` | Prints benchmark and size information for the blog export |
| `npm run analyze` | Builds with bundle analysis enabled |
| `npm run lighthouse` | Runs a Lighthouse JSON report against `http://localhost:3000`. Install the CLI globally first with `npm install -g lighthouse` |
| `npm run lighthouse:html` | Runs a Lighthouse HTML report against `http://localhost:3000` |
| `npm run lost-pixel` | Runs visual regression tests against a local preview |
| `npm run lost-pixel:update` | Updates Lost Pixel baselines |
| `npm run test:service-worker` | Tests cache cleanup, legacy navigation, and the legacy-domain worker response |
| `npm run worker:typecheck` | Type checks the Cloudflare subscription worker |
| `npm run worker:deploy` | Deploys the subscription worker with Wrangler |
| `npm run generate-csp-hashes` | Generates suggested CSP hashes for deployment |

Full local validation needs Playwright Chromium and a free local port 3000. Use `validate:full -- --deploy` to run the deployment checks locally. GitHub Actions runs the equivalent gates as named steps so each check has its own duration, log and result.

## Maintenance Notes

- Treat blog file names as public URLs. Renaming a file in `content/posts/` changes the route.
- Do not hand edit `generated/` or `public/generated/blog-images/`. Regenerate them through the scripts.
- Keep [`public/_redirects`](./public/_redirects) in sync when route names change or legacy URLs need preserving.
- The contact page exists, but the worker-backed integration currently applies to the newsletter flow. Future documentation should keep that distinction clear.

## Roadmap

- Publish the full build journal behind `/projects/how-do-i-build-it`
- Launch the brainstorming forum at `/forum`
- Continue tightening blog asset budgets where export verification still raises warnings

## Licence

MIT. See [LICENSE](./LICENSE).
