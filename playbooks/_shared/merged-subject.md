# Merged or done subject

Read when: intake finds the ticket done, resolved or released, or the PR merged, declined (a host may call it closed) or superseded. Working on it as if it were open wastes the run.

"Done" or "released" is a claim to check: after a fetch, `git merge-base --is-ancestor <sha> origin/<pr_base>` says whether the fix is on the base, and a released ticket with no commit there is a fact for the owner. No branch and no worktree for edits before the route is chosen; a detached tree for a read-only check is allowed.

The owner chooses the route, on the playbook's first sheet or, with no run folder, in one question; pr-review takes the first choice and lists it as a default. Every outward item of the route still needs its own answer.

| Playbook | Subject found | Choices |
|---|---|---|
| bug-resolution | Ticket done or released, bug still reported | 1. **Verify only**: reproduce at `origin/<pr_base>`, read-only; reproduced continues as a new delivery that cites the earlier fix. 2. **Fix again** (when the reproduction is in hand). 3. **Stop**. |
| pr-review | PR merged | 1. A **post-merge review**, merge base to merge commit, with no verdict item (the host takes none after a merge); findings become follow-up items. 2. Stop. |
| pr-review | PR declined or superseded | 1. Review the superseding PR, when the host names one. 2. Stop. |
| pr-feedback | PR merged | 1. **Replies only**: no push and no code; "fixed in" only for a fix already on the base. 2. **Follow-up delivery** from `origin/<pr_base>` for findings still present there (a new branch and PR, never a push to the merged branch). 3. **Stop**. |
| pr-feedback | PR declined or superseded | 1. Move the open threads to the superseding PR, when the host names one. 2. Stop. |
| ticket-tester | PR merged, or ticket done | No question: test the merge (or squash) commit on the fetched base, its first parent as the base, listed under Defaults taken. |
