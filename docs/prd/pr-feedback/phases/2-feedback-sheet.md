# S1 Feedback sheet

> Load this when you change the PR-feedback playbook's first sheet: what it states, its thread table, its choices, or how unanswered items are treated.

## Purpose

One sheet, answered in one line, before any edit: the PR's facts, every open thread with its proposed category and reply, the fixes with their proofs, and only the decisions that are really the owner's.

## How it runs

```flow
start: Triage done
step: Fill the sheet | facts, thread table, fixes, choices
step: Label check | every fact line and thread row
owner: The owner answers | G1.1 | 1A 2A 3.nA …
  B on 1 or 2 -> loop: Reprint with the changes marked
  1C -> end: Finish with the triage report
check: Any fix approved? | | yes
  no -> note: Straight to the replies | no worktree, baseline or review
end: On to the fix
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FB-SHEET-01 | Facts: the PR (state, head, destination, verdicts, author check), the bindings, the workspace, the ticket, the comment counts (open threads by resolution reads, from people, bot claims, bot status posts, new since the previous round), the triage counts, redactions, the thread table, the fixes, the e2e specs, unpushed commits, a moved destination, Outside the project, planned outward actions, time, defaults. | The owner decides from the sheet alone, and every count comes from the capture file. | `assets/feedback-sheet.md` |
| FB-SHEET-02 | Each thread row reads: thread, file and line, gist, category, basis (a code reference or a local commit), the proposed reply in one clause, and its one label at the end; a probable row says what would confirm it. | The owner approves the triage and the reply in the same glance. | `assets/feedback-sheet.md`; `SKILL.md` S1.3 |
| FB-SHEET-03 | Choices keep fixed numbers: 1 goal, 2 estimate, 3.n triage per thread, 4.n decisions inside a fix and loosened tests, 5.n owner questions, 6 unpushed commits, 7 e2e rerun; a recommended full answer line closes the sheet. | One line answers the whole sheet; an answer by number means the same thing every run. | `assets/feedback-sheet.md` |
| FB-SHEET-04 | Items 1 and 2 must be A to proceed; a B reprints the sheet with the changes marked; a C ends the run with the triage report. | Goal and budget are the scope yes. | `SKILL.md` G1.1; `assets/feedback-sheet.md` |
| FB-SHEET-05 | An unanswered 3.n or 5.n keeps that thread out of the work; an unanswered 4.n keeps its fix out; an unanswered 6 stops before the first commit; an unanswered 7 means no e2e claim in any reply. | An open item blocks only what depends on it (RUN-GATE-04). | `assets/feedback-sheet.md` |
| FB-SHEET-06 | When no fix is approved, the run goes straight to the replies: no worktree, no baseline, no review. | Answers need no code. | `SKILL.md` S1.3 |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G1.1 | human | items 1 and 2 answered A; every 3.n, 4.n, 5.n, 6 and 7 answered or left open; the stop point written | B reprints the sheet and waits; C ends with the triage report | 1 goal · 2 estimate · 3.n triage per thread · 4.n decisions and loosened tests · 5.n owner questions · 6 unpushed commits · 7 e2e rerun |
