# Merged or done subject

Read when: intake finds the ticket done, resolved or released, or the PR merged, declined (GitHub: `CLOSED`) or superseded. A request about a finished item is common (a reopened bug, an old link, a story already shipped by someone else), and planning or fixing it as if it were open wastes the run.

## 1. Check before you route

- **PR state**: from the host (`shared/host-<pr_host>.md` Reads): state, merge commit, destination, and, for a merged PR, whether the host deleted the source branch.
- **Ticket state**: from the tracker; "done" or "released" is a claim to check, not a fact.
- **On the base?** For each commit or merge the ticket or PR names: after a fetch, `git merge-base --is-ancestor <sha> origin/<pr_base>`. A ticket that says released with no commit on the base is a fact for the sheet.
- Record each check as an `evidence` line (`kind: read`) and the subject's head SHA in `repos.<key>.anchor`.
- Make no branch and no worktree for edits before the owner chooses a route (run-contract §2a). A detached worktree for a read-only verification is allowed.

## 2. Route per playbook

The route is a go-ahead (or review) sheet whose first item is the route choice. Each option says what it does and what it costs (`shared/estimating.md`); the recommended one is marked.

| Playbook | Subject found | Choices on the sheet |
|---|---|---|
| bug-resolution | Ticket done or released, bug still reported | 1. **Verify only**: reproduce at `origin/<pr_base>` head, read-only; reproduced continues as a new delivery that cites the earlier fix; not reproduced ends with the evidence. 2. **Fix again** directly (when the reproduction is already in hand). 3. **Stop**: report the facts. |
| feature-development | Story merged or done | 1. **Verify only**: one slice with no file changes, AC-V (`shared/ac-verify.md`) at `origin/<pr_base>` head, no branch, no PR. 2. **Follow-up delivery** for the gaps verification found, from `origin/<pr_base>`. 3. **Stop**. |
| pr-review | PR merged | A **post-merge review**: the same passes over merge base to merge commit, with no verdict item (the host takes none after a merge); findings become follow-up items (a summary comment, a ticket, or a new delivery), each its own outward item. Choices: 1. post-merge review, 2. stop. |
| pr-review | PR declined or superseded | 1. Review the superseding PR instead, when the host names one. 2. Stop. |
| pr-feedback | PR merged | 1. **Replies only**: answer the open threads, no push and no code; a "fixed in" reply only for a fix already on the base. 2. **Follow-up delivery**: findings still present on `origin/<pr_base>` become a new bug-resolution or feature-development run from `origin/<pr_base>` (a new branch and PR, never a push to the merged branch). 3. **Stop**. |
| pr-feedback | PR declined or superseded | 1. Move the open threads to the superseding PR, when the host names one. 2. Stop. |
| ticket-tester | PR merged, or ticket done | No route sheet: the test runs at the merge (or squash) commit on the fetched base, with that commit's first parent as the base, listed under Defaults taken, because testing what shipped is the ask. |

## 3. The sheet

Written to `<run>/sheets/route.md` (kind `route`, run-contract §4), or into the playbook's own go-ahead or review sheet when it says so. Facts first: the state as read, the merge commit or release with its date, on the base yes or no (with evidence IDs), the open threads or acceptance items still unproven, and the defaults taken. Then the numbered choices above, a recommendation, and the estimate of each. Every outward item of the chosen route still needs its own answer (`shared/outward.md`).
