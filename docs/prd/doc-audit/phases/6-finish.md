# Finish

> Load this when you change how a doc audit ends: its definition of done, the changed-files check, the report or the closing message.

## Purpose

End every audit the same way, whether it fixed items or only reported. The shared finish is [finish-and-exits](../../_shared/finish-and-exits.md); this page holds the audit's own items.

## How it runs

```flow
start: Recheck passed, or a stop
step: Changed files against the answers | only answered files changed
step: Report, then definition of done | DOD-1 to DOD-5, then hygiene
step: Lessons | at most 3, plus playbook feedback
end: Close the run | the message offers the commit while fixes are uncommitted
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| DOC-FIN-01 | DoD-1: G1.1 passed over the whole scope. | The mechanical pass is the audit's floor. | `SKILL.md` step 13 |
| DOC-FIN-02 | DoD-2: G2.1 passed, or the documents not reached are under Not checked. | Coverage is stated, not implied. | `SKILL.md` step 13 |
| DOC-FIN-03 | DoD-3: no file changed without an item answered A, B or D, shown by a check of the files changed since the recorded HEAD (minus those already dirty) against `approved-files.txt`; in a shared tree, a path another session changed is named as such, with the log or status line that shows it. | Every change traces to an answer, even when other sessions work in the same tree. | `SKILL.md` step 13 |
| DOC-FIN-04 | DoD-4: G5.1 passed for every fixed item. | Every fix was proven. | `SKILL.md` step 13 |
| DOC-FIN-05 | DoD-5: no registered term, project ID from the term check, or machine-path text in the sheet or the report. | The audit must not leak what it checks for (DOC-MECH-05). | `SKILL.md` step 13 |
| DOC-FIN-06 | The report holds counts by check before and after, items fixed, left open, answered C and allowlisted, the No-fix rows, the per-document scores, what was not checked, time and spend. | The next audit starts from this one's numbers. | `SKILL.md` step 13 |
| DOC-FIN-07 | The closing message labels every count, finding, fix and the recheck result, a reading staying probable unless its quoted line was checked; it ends on numbered choices, with a commit choice while fixes are uncommitted. | The owner can still commit, or leave the fixes for review. | `SKILL.md` step 13 (Closing message) |
