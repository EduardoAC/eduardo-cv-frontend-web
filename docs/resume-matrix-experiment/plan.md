# Resume "Enter the matrix" experiment (three.js)

Approved by Eduardo on 1 January 2027. This file is the plan to follow phase by phase; token and cost figures stay in the private Factory ledger and never enter this repository.

## Progress

| Phase | Status | Commit |
|---|---|---|
| 0 Set-up | Done | a6a876c9 |
| 1 Scaffolding | Done | 62c80e05, 91a352e3 |
| 2 Model and commands | Done | d8acdb6b |
| 3 Sandfall | Done | 8407c048 |
| 4 City and terminal | Done | 2a0f4739 |
| 5 Hardening | Done | d498adbe, 96333f7a, a6331655 |
| 6 Independent review | Done | 22b38c64, 6bfe5c91, 48b5fe41 |
| 7 Learning and closeout | Done | a45dc4eb |

Phase 7 note: the profile and the frontend architecture skill record the decisions and lessons. The closeout registered every phase and agent, but it matches only native rollouts, so its Claude runs carry no token figures; the per-phase cost came from the Stop hook summaries and the telemetry engine, and stays private. The code-review skill launched its own helper agent, which the first closeout missed and which the immutable observation then kept out. One validation pass timed out on the double-press browser test; reruns passed and the cause is open.

Phase 6 note: a fresh reviewer agent (`code-review`, medium) found three important defects (Escape lost after focus fell to `<body>`, a double press adding two history entries, Forward showing the waiting screen over the fall) and three nits, all fixed with regression tests. The targeted re-review found two defects introduced by the fixes: a lost WebGL context under development's double-mounted effects, fixed and checked under `next dev`, and phone keyboards raised on every chip tap, fixed. Open: confirm chip taps on a real phone.

Phase 5 note: against an `origin/main` build, `/resume` startup grows by 1.0 KB of JavaScript, 0.18 KB of CSS and 42 B of HTML (Brotli). The city CSS ships in its own lazy stylesheet. axe found the scrolling terminal log unreachable by keyboard, now fixed; the light theme showed the navbar through the fall, now covered.

Phase 4 note: clicks on a tower reach the terminal through an imperative `run` handle rather than an effect, which the React hooks lint forbids. The colour gate's `allowed` map lists `Matrix.module.scss` with the owner decision as its reason. The city chunk is about 13 KB gzipped, plus three.js at about 138 KB.

Phase 3 note: the sandfall sets its styles through the CSSOM, so it needs no `Sandfall.module.scss`; its chunk is about 6.6 KB. Overlays render into `<body>` through a portal because the fall hides `<main>`.

Phase 1 note: the three.js stub already weighs about 135 KB gzipped across two vendor chunks; Phase 5 compares it against the finished scene and the `/resume` baseline.

## Context

Eduardo wants to try three.js on `/resume` as an opt-in experiment: a button plays an "entering the matrix" animation and opens a neon wireframe city, in the spirit of mid-90s hacker films. Each employer and each school is one building. A terminal at the bottom takes commands: typing a company name or a year flies the camera to that building, and a typewriter effect prints the role. The URL reads `?explore=thematrix` while the mode is open. The Full/Short Resume stays the default, the exported HTML and the SEO surface. three.js downloads only when a visitor asks for the mode.

Owner decisions from planning (1 January 2027):
- Entry: a dedicated button, with the URL state `?explore=thematrix`.
- Building height follows tenure (months in the role). This is a deliberate, experiment-only exception to the Resume rule against visuals that encode time. Buildings stay on an evenly spaced grid, never along a time axis.
- Employers and education both get buildings, in two districts.

Homage, not recreation: everything is procedural geometry and original copy. No film footage, logos, music, quotes or names from the films.

## Delivery: phased, with cost measured per phase

Goal: build the feature and learn what it cost in tokens, broken down by phase, agent, workflow, prompt and skill.

**Phase 0: set-up (the first turn after approval)**
- `git fetch origin`, then `git switch -c feature/resume-matrix-experiment origin/main`, with no upstream, so nothing is pushed to `main` by accident.
- Write this plan to the tracked file `docs/resume-matrix-experiment/plan.md`. It holds the phases, the acceptance criteria per phase and the decisions, and no telemetry figures.
- Private measurement set-up, outside every worktree and never in Git:
  - `umask 077`;
  - an exchange directory and a manifest under `~/.software-factory/tasks/resume-matrix-experiment/`;
  - a pinned `FACTORY_START` UTC boundary at the start of the planning session, so planning counts too;
  - Claude usage comes from the Stop and SubagentStop hooks; `npm run factory:usage` reads Codex rollouts only, so it does not apply here.
- The manifest follows the shape in `content/factory/README.md#close-a-task`:
  - `task_id` is `resume-matrix-experiment` and `task_class` is "Scoped delivery";
  - each phase becomes one segment, with its UTC `after`/`through` window, `phase` name and status;
  - every participant is registered (primary, plus any subagent or reviewer).
- Commit the plan doc: `docs(resume): plan the matrix experiment`.

**One phase per owner prompt.** After each phase I commit, record the phase window in the private manifest and stop with a short report. The Stop hook then writes that prompt's ledger totals, so each phase maps to its own prompt summary in `prompt-summaries.jsonl`. The owner starts the next phase with "next phase".

| Phase | Scope (see Approach below) | Done when |
|---|---|---|
| 1 Scaffolding | Helper split (§2), `three` dependency, the button and URL store (§3), empty lazy chunk stubs (§3b) | The chunk isolation test passes: no chunk before the click, both after it |
| 2 Model and commands | `cityModel.ts`, `commands.ts` and their vitest tests (§4) | Unit tests green |
| 3 Sandfall | The hourglass flip and gravity transition, with reduced motion and clean-up (§3c) | Browser test: clones removed, `<main>` restored |
| 4 City and terminal | `scene.ts`, `Terminal.tsx`, `MatrixExperience.tsx` and styles (§4) | Manual check in the built-in browser, plus the terminal browser test |
| 5 Hardening | Accessibility, WebGL fallback, mobile chips, themes, bundle check (Verification 2 to 5) | All listed checks green |
| 6 Independent review | A fresh Claude reviewer subagent (`/code-review` at medium), registered as a participant; fixes, then targeted re-review | Accepted, or a bounded blocker |
| 7 Learning and closeout | Update `project.md` (§6). `npm run factory:closeout -- "$FACTORY_EXCHANGE" "$FACTORY_MANIFEST"`. Report tokens and API-equivalent USD per phase, per agent, and by skills and tools from the private ledger | Closeout dashboard produced privately, with a figures-only summary in chat |

Rules throughout:
- The hooks capture usage and I never hand-count tokens.
- No Codex runs from Claude.
- Skills load only when needed: `software-factory`, `frontend-architecture`, `web-experience-design` and `visual-regression` for phases 3 to 5, and `web-quality` for the bundle check.
- Commits are grouped per phase and nothing is pushed.

## Approach

### 1. Dependency
Add `three` and `@types/three`. Import three.js only inside the lazy chunk, never from `page.tsx` or anything in the initial `/resume` graph.

### 2. Shared helpers split out (small refactor)
`roleId` and `firstStatement` live in `app/resume/ExperienceBlock.tsx`, which imports the server `SiteImage`, so a client chunk can't import them. Move both to a new `app/resume/roleText.ts` and re-export them from `ExperienceBlock.tsx` so current callers (`page.tsx`) stay unchanged.

### 3. Entry button: `app/resume/ExploreMatrixButton.tsx` (client)
- Follow the `ViewSwitch.tsx` pattern: a `useSyncExternalStore` URL store reading `?explore=thematrix`, with a server snapshot of "not mounted". That way the static export has no dead button for visitors without JS.
- Label "Enter the matrix", styled with the shared `control` mixin. Place it beside the `ViewSwitch` above the Experience heading in `page.tsx`.
- This file contains only the button and the URL store. It imports nothing from `matrix/` statically and has no hover or focus preload, so `/resume` ships exactly as it does today, plus the button.

### 3b. Independent chunks, fetched only on click
- The click handler starts two `import()` calls in parallel, each with a `webpackChunkName` (the build uses `next build --webpack`):
  - `resume-sandfall`: the DOM transition. It is tiny and has no three.js.
  - `resume-matrix`: `MatrixExperience`, with three.js, the scene, the terminal and the data.
- `history.pushState` adds `?explore=thematrix`, so browser Back exits the mode.
- The matrix component mounts through `dynamic(..., { ssr: false })` only once the open state is set, so nothing renders or downloads before then.
- A direct visit with `?explore=thematrix` is an explicit request for the mode. It opens after hydration and fetches both chunks then.

### 3c. Transition: the Resume falls like sand in a turned hourglass
The transition runs while the three.js chunk downloads, so the download hides inside the animation.
1. **Flip**: the viewport turns 180° around its centre over about 600 ms (a CSS transform on a fixed wrapper). The turn reads as an hourglass being inverted.
2. **Break into grains**:
   - Collect what is visible in the viewport: headings, role text split into word spans, logos, the switch and the Complementary work boxes. Cap it at about 600 pieces.
   - Clone each piece into a fixed overlay at its measured `getBoundingClientRect` and hide the real `<main>` with `visibility: hidden`, so the page keeps its layout and scroll.
3. **Gravity**:
   - A small in-house simulation in `requestAnimationFrame` moves the pieces with only transforms, so it needs no physics library.
   - Pieces come loose with a small random delay, top rows first, like sand starting to run.
   - They accelerate downward and drift toward a virtual hourglass neck at the bottom centre.
   - They gain some spin, then drain through the neck and off the screen.
   - The neck shows faintly as two thin converging CSS lines.
4. **Arrive**:
   - When the grains have drained and the matrix chunk has resolved, the screen is black and "ENTERING THE MATRIX…" types in.
   - Then the three.js intro starts: the city's buildings rise from the grid floor as the last grains settle, so the sand appears to become the city.
   - If the chunk is still loading, the blinking line waits. If it fails, a terminal-only error message offers a retry, and `exit` restores the page.
5. **Exit in reverse**: the hourglass flips back and the page fades in from the top, with `<main>` revealed again and focus returned to the button. A full reverse simulation is optional polish, not v1.
- Under `prefers-reduced-motion`, skip the flip and the gravity and use a short cross-fade to black.
- Clean-up removes every clone and restores `<main>`, including when the visitor presses Back mid-transition.

### 4. Lazy chunk: `app/resume/matrix/`
- **`cityModel.ts`** (pure, no three): turns `experienceList` (imported from `../data`, so the data isn't duplicated into page hydration props) into buildings: `{ id: roleId, company, position, startDate, endDate, months, height, district: 'work' | 'education', gridSlot, aliases, summaryLines }`. It parses dates such as "March 2025", with "Present" meaning the current runtime date. Height is a clamped `months` scale. `summaryLines` come from `highlights`, falling back to `firstStatement(description)`, then technologies. Mentoring (`alongside`) sits in the work district as a lower annex. Grid slots follow data order with even spacing and no gaps.
- **`commands.ts`** (pure): `help`, `ls`, `whoami`, `education`, `clear` and `exit`, plus matching a company name or alias with the same normalisation as `roleId`, fuzzy prefix included (for example "zal" matches Zalando). A four-digit year returns every role active that year: it lists them, highlights all of them and flies to the most recent. Unknown input returns an "access denied" style hint that points to `help`. Tab completion comes from the same alias list.
- **`scene.ts`** (three.js, imperative, no React):
  - Renderer with DPR capped at 2, black fog and a neon grid floor. Each building is a box with emissive edges (`EdgesGeometry` plus `LineBasicMaterial`) and a procedural `CanvasTexture` of lit windows. A floating label sprite shows the company name. The education district sits across an empty band of the grid.
  - Intro: the camera dives from high above down into the grid, then settles into a slow orbit.
  - `focus(id | ids[])`: an eased camera flight (small in-house tween, no extra library) and a pulse on the selected tower.
  - Raycast clicks on a building act like typing its name.
  - Pause the render loop when `document.hidden`. `dispose()` releases geometries, materials, textures and the renderer.
  - If WebGL is unavailable, skip the city and keep a terminal-only mode.
- **`Terminal.tsx`**:
  - Bottom panel in system monospace, green on black, prompt `guest@resume:~$`.
  - A real labelled `<input>` with ↑/↓ history and Tab completion.
  - The typewriter runs in `requestAnimationFrame`, about 15 ms per character, and any key skips it.
  - A visually hidden `aria-live="polite"` region gets each full response at once, never character by character.
  - Tappable command chips (the `ls` results and `help`) support touch and mobile.
- **`MatrixExperience.tsx`**:
  - Full-screen fixed overlay, `role="dialog"`, `aria-modal`, labelled "Resume city".
  - Traps focus in the terminal and locks body scroll.
  - `Escape` or `exit` runs `history.back()`, or `replaceState` when the visitor arrived directly. Focus then returns to the button.
  - Under `prefers-reduced-motion`, the intro and flights become cuts, the typewriter prints instantly and the orbit is off.
- **`Matrix.module.scss`**:
  - Uses the radius tokens, the `control` mixin and the named breakpoints.
  - The neon palette is scoped to this module. The experiment deliberately sets aside the "hue only for charts" rule, and section 6 records that exception.
  - Scanline and flicker are CSS overlays rather than three.js post-processing, which keeps bytes down.

### 5. Guardrails
- The canonical stays `/resume`. The exported HTML changes only by the button script, and the query parameter adds no new indexable URL.
- Keep client Sentry untouched.
- No em dashes in any copy or code.
- The Full/Short switch and the timeline motion keep working under the overlay, and closing the overlay restores scroll position.

### 6. Project learning
Update the Resume rules paragraph in `.agents/context/project.md` with the 1 January 2027 decisions:
- the opt-in `?explore=thematrix` experiment;
- tenure-based height limited to it;
- the scoped neon palette exception;
- the original, procedural homage with no film assets.

## Critical files
- New: `app/resume/ExploreMatrixButton.tsx`, `app/resume/roleText.ts`, `app/resume/sandfall/{sandfall.ts,Sandfall.module.scss}`, `app/resume/matrix/{MatrixExperience.tsx,Terminal.tsx,scene.ts,cityModel.ts,commands.ts,Matrix.module.scss}`
- Edited: `app/resume/page.tsx` (place the button), `app/resume/ExperienceBlock.tsx` (re-export helpers), `app/resume/MyExperience.module.scss` (button placement), `package.json` / `package-lock.json`, `.agents/context/project.md`
- Reused: `experienceList` (`app/resume/data.ts`), the `ViewSwitch.tsx` URL-store pattern, the `control` mixin (`styles/utilities/_editorial.scss` area) and `_breakpoints.scss`

## Verification
Use Node from `.nvmrc`, on a new `feature/resume-matrix-experiment` branch cut from `origin/main`.
1. Unit tests (vitest, `tests/integration`):
   - `cityModel`: date parsing, Present, heights clamped and in tenure order, two districts, every record is a building.
   - `commands`: company match, fuzzy prefix, year 2016 returns Dream Maker Factory, Ocado and Zalando, unknown input, completion.
   - `Terminal`: input history, the live region gets full text, reduced motion prints instantly.
2. Browser test (Playwright, beside `tests/site-accessibility-browser.test.mjs`):
   - On `/resume`, the button appears. Clicking it sets `?explore=thematrix` and a canvas renders.
   - Typing `zalando` prints Zalando. `Escape` closes the mode and clears the URL parameter.
   - Back closes the mode too. axe passes with the overlay open.
   - A direct visit to `/resume?explore=thematrix` opens the mode.
3. Chunk isolation check:
   - After `npm run build`, confirm that `dist/resume.html` and its startup chunks reference neither `resume-matrix` nor `resume-sandfall` and contain no three.js code. Grep for a three.js marker such as `WebGLRenderer`.
   - Compare the `/resume` JS bytes before and after; only the button may add to them.
   - With `npm run serve` in the built-in browser, the network log shows neither chunk on load or hover, and both only after the click.
   - Add the same assertion to the Playwright test: no chunk request before the click, then both after it.
   - Browser test for the transition: clones appear and are all removed afterwards, `<main>` is visible again after exit, and reduced motion takes the fade path.
4. Manual look in the built-in browser at desktop and mobile sizes, in light and dark themes, with reduced motion on and off, plus the WebGL-off fallback.
5. `npm run validate:impacted`, `npm run lint`, `npm run typecheck`, `npm run knip`, `npm run test:integration:ui`, `npm run test:browser` and `npm run build`.
6. Commit in logical groups per phase, following the Conventional Commits in `.codex/factory/COMMITS.md`, with no push.

## Follow-up: readable facades (1 January 2027)

Owner request after the merge: show each role's record on its building as glowing monospace text, and slow the camera so a visitor can read it from the side of the building.

- Each tower's front and right side carry its record, the same lines the terminal prints, with the data repeating dimly down the tower. The back keeps lit windows.
- Naming one building flies the camera slowly to its front face, close enough to read, then drifts down the record at about 0.7 lines a second and holds. Towers in front of the face step aside, and the rest dim further.
- The view centres on the space above the terminal at its tallest, so the picture does not slide while a reply types, and it keeps the header clear.
- With reduced motion, one still view holds the whole record.
- A year or a list still frames several buildings from above, as before.
