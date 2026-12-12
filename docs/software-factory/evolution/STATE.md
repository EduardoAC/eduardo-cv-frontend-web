# Software Factory evolution delivery state

| Field | Current record |
| --- | --- |
| Seed | 2.0 |
| Slice | D01b |
| Status | In progress through D01b.4 |
| Base | `37f707cd6433d6e202607c56e89345f64db62032` from fetched `origin/main` |
| Branch | `feature/factory-evolution-d01b` |
| Latest product | Analytics alignment in this commit |
| Verified remote checkpoint entering this increment | `c573f22` |
| Pull request | Pending. GitHub API returned HTTP 401 and the browser required sign-in. |

## D01a handoff

D01a merged in [PR #180](https://github.com/EduardoAC/eduardo-cv-frontend-web/pull/180). The D01a version of this file remains in the merged baseline. Its independent product assessment was 100/100 and its existing-checks gate failed on the canonical dashboard fixture.

D01a is a provisional accounting reference. Observed root tokens were 20,899,886, including 20,854,479 input (20,634,880 cached and 219,599 uncached) and 45,407 output (9,267 reasoning). Reviewer overlap and trailing usage were unverified. The scopes differ, so these figures establish no efficiency savings.

## Increment checkpoints

- **D01b.1 complete.** Main reproduced 41/42 Factory tests with the canonicalBreakdown TypeError. The fixture now supplies distinct stream and breakdown nodes joined by their stream key, rejects unexpected selectors, and checks both filtered rows and details. The original assertions and production script were preserved. Both implementer and independent engineering review verified 42/42 and zero skips. Pushed as `9f7167c`.
- **D01b.2 complete.** The overview uses the approved experiment lead and four-step narrative, with shared Factory navigation, the four source-derived headline metrics and existing evidence. The static build and three existing Factory editorial browser tests passed.
- **D01b.3 complete.** Overview uses the Blog archive and article typography, Mentoring metric hierarchy and Speaking featured evidence treatment. All six viewport and theme renders passed reflow and asset checks. The Node ICU build emitted lowercase compact token labels while Chromium emitted uppercase. Display casing is now explicit. The chart hydrates without errors and retains its exact values and period controls.
- **D01b.4 complete.** Analytics uses the shared editorial header, prose and navigation. It retains the execution filters, chart and grouped results, prompt JSON and historical tables. Original Evolution root counters and reviewer windows are explicitly separate. Reasoning is shown as part of output. The production export and four Factory editorial browser tests passed.
- **D01b.5 in progress.** Independent release acceptance and protected browser evidence reconciliation. GitHub authentication remains unavailable for PR creation.

## Evidence and usage

The three authorised design sources are the current Blog, Mentoring and Speaking implementations, supplemented by the merged D01a editorial components. Reused D01a role evidence was checked against main's production-equivalent export. The supplied prototype was opened at desktop and mobile in light and dark modes. It establishes composition, while source components establish the production styles and data.

Native fallback collection was started before discovery. Independent reviewer windows and tool failures are recorded privately. The active feature worktree does not have a separately verified trusted hook session. Global remaining allocation is unavailable.

Do not start D01c until D01b is merged and the owner separately authorises it.
