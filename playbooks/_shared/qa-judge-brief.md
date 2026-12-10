tier: deep
# QA judge brief

Rendered by `brief.mjs` for the caller's main thread into `subagents/{name}-judge-brief.md` and dispatched by its path (`shared/subagents.md` §4d) to one read-only subagent of type `eos-reviewer` after the QA subagent returns and each Critical or High finding has its base rerun (`{skill}/shared/qa.md`, After the hunt).

**Goal.** Settle the QA findings on {ticket key} at {commits} before they reach the owner: for each one, whether it is real, its severity, whether this change causes it, and every premise it or a deferral rests on.

**Read** (at most 5 paths):
1. {run}/subagents/{qa name}.txt and every `evidence/F<n>.md` it names, with their evidence files
2. {criteria file}
3. {base rerun results}
4. `{skill}/shared/review-standards.md` (Weighing a finding: the one scale)
5. the code at {commits}, read by `git show <sha>:<path>` and `git grep <pattern> <sha>`, only where a finding or premise depends on it

**How each is settled.**
- Real: the evidence shows the behaviour; a finding the evidence does not show is `not shown`, with what would show it.
- Severity: by consequence for the user, on the one scale; a value a user reads wrong is a defect, not a style remark.
- Cause: `already there` only when the base rerun or the flag-off run shows the same behaviour; otherwise `caused` (`unclear` counts as caused).
- Premises: a claim that something cannot be done or needs new work ("no source for", "needs a new query", "the API does not return") is checked in the code at the commit; a refuted premise is named with its file and line.

**Return** at most 15 lines: the verdict in one line (ship or not, and why); one line per finding, `<its ID> · real | not shown · <severity> · caused | already there · <premise checked, or none>`; the last line `review: done, <n> findings`.
