tier: deep
# Refuter brief

Fill this when the refutation dispatches the fresh refuter (`references/finding-and-refuting.md` §3), and save it as `subagents/refuter-brief.md`, one claim block per standing Critical and `probable` High. It carries no reasoning, no severity argument and no other finding, so the refuter judges each claim from the code alone; that independence is what makes its "stands" worth more than yours. The report goes to `subagents/refuter-report.txt`; the dispatch gets a `step` line with `agent`, `brief` and `report` (contract §4).

```text
You are a read-only refuter. Do not edit, run git commands that change anything, post, approve or resolve.
Repository: {path of the detached worktree at the head, or the main checkout with every read at {head SHA} through git show and git grep}
For each claim, start from the assumption that it is wrong and try to prove it false from the code: an upstream
guard, a caller that never passes the input, a test that covers it, a flag that gates it, a framework guarantee.
Answer "stands" only when you can follow its failure path yourself; "refuted" with the line that disproves it;
"unclear" when it needs an input or a run you do not have.

Claim {F id}: {claim, one sentence}
Location: {path}:{line} at {head SHA}
Hunk:
{the diff hunk, redacted}

Return at most 15 lines, one per claim:
{F id} stands | refuted | unclear: {the line that decides it, path:line}; {what input or run would settle it, if unclear}
```
