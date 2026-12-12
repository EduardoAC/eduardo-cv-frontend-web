---
title: "A Squash Merge Can Hide a Finished Branch"
description: "How I checked branch content against main and its merged pull requests before pruning local work."
summary: "How I checked branch content against main and its merged pull requests before pruning local work."
date: "2026-12-12"
author: "Eduardo Aparicio Cardenes"
tags: ["Git", "Software Factory"]
image: "/images/blog/software-factory/factory-cycle.webp"
imageAlt: "A cycle of discovering, implementing, verifying, measuring and reusing learning around accepted outcomes."
---

I was tidying old local branches after the homepage redesign reached `main`. My first check, `git branch --merged origin/main`, did not list the branch that had delivered it. The graph showed 15 commits ahead and one behind, so the work looked unfinished.

## Ancestry did not tell the whole story

The homepage change had arrived as a squash merge. Git recorded one new commit on `main`, rather than the original sequence of commits. The branch tip was not an ancestor of the new `main` commit, even though both trees were identical.

`git cherry` was not enough either. It compares individual patches. It marked the original commits as unique because the squash commit combined them. That result described commit history; it did not show whether the combined change was present.

## Check the source tree and the merged change

For this branch, the tip tree matched the current `main` tree exactly. For older project branches, I checked their changed files against the corresponding merged snapshots. The project image matched its main commit, and the project alignment files matched their pull request snapshot.

One projects metadata branch still differed from `main` in `app/projects/page.tsx`, so I kept it. Its name and age did not prove that its work had landed.

An exact match with an older `main` tree is useful evidence, but it is not the final check. The target may have changed or reverted that content since. I compare the current target too, and preserve a branch when the remaining difference is unclear.

## What I changed in the cleanup rule

I now separate four operations: deleting a local branch, deleting a live remote branch, pruning stale remote-tracking refs and pruning worktree metadata. `git remote prune` only removes local tracking refs whose remote branches are already gone. It does not delete live branches on the server.

Before removing a worktree, I check its status and files. A missing `.git` pointer does not establish that the directory has no owner changes. If I cannot account for its contents, I leave them in place.

I removed the local branches whose changes I could account for. I retained the branch with the unmatched projects metadata change. I left the remote branches untouched.

## The check I reuse

- Refresh the target and inspect its branch ancestry.
- Compare the candidate tree with the current target; if they differ, locate the merge and compare the affected paths with that snapshot and current `main`.
- Check for later reversions and preserve any uncertain change.
- Confirm no worktree is using the branch and inspect its contents before removal.
- Treat local refs, remote branches, tracking refs and worktree metadata separately.

[Explore the Software Factory learning directory](/projects/software-factory/learning)

[Review the Software Factory engineering evidence](/projects/software-factory#evidence-title)

## Related lesson

[Turning a prototype into a maintainable page](/projects/software-factory/learning/turning-a-prototype-into-a-maintainable-page)
