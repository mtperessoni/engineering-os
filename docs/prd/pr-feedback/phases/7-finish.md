# Finish

> Load this when you change how a PR-feedback run ends: its definition of done, what stays, or what the report adds.

## Purpose

End every run the same way, whether it pushed, answered only, or stopped at triage. The shared finish is [finish-and-exits](../../_shared/finish-and-exits.md); this page holds the PR-feedback playbook's own items.

## How it runs

```flow
start: Replies answered, or a stop
step: Stop processes | the PR's worktree stays
step: Report, then definition of done | DOD-1 to DOD-6, then hygiene
step: Lessons | at most 3; host calls this run proved
end: Close the run | done · partial · abandoned
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FB-FIN-01 | DoD-1: no repository edit before the G1.1 answer. | The read-only triage is proven, not asserted. | `SKILL.md` Finish |
| FB-FIN-02 | DoD-2: each fix-defect and each fixed-local defect has its test red at the PR head, then green. | Every defect fix is proven. | `SKILL.md` Finish |
| FB-FIN-03 | DoD-3: each fix-change has its related checks. | Even a rename is checked. | `SKILL.md` Finish |
| FB-FIN-04 | DoD-4: G2.1 passed at the HEAD that was pushed. | What reached the reviewers is what was verified. | `SKILL.md` Finish |
| FB-FIN-05 | DoD-5: each push, reply, resolve, description update and re-request has its G3.1 answer and a side-effect record, or is in Next. | Nothing left the machine without its answer. | `SKILL.md` Finish |
| FB-FIN-06 | DoD-6: every open thread of the capture has a row on the sheet and ends with a posted reply, a Next entry or the owner's C. | No reviewer is silently left without an answer. | `SKILL.md` Finish |
| FB-FIN-07 | The PR's existing worktree stays; only a worktree this run made is removed. | The owner keeps working on the PR. | `SKILL.md` Finish |
| FB-FIN-08 | The report adds the thread table with triage and final status, the fixes and their tests, the e2e rerun and the review count, and is written before the definition-of-done gate. | A gate never passes citing a file that does not exist (RUN-GATE-02). | `SKILL.md` Finish |
| FB-FIN-09 | The lessons also record each host call marked "verify on the first field run" that this run proved. | Host procedures lose their caution marks only on evidence. | `SKILL.md` Finish; `_shared/host-github.md` |
