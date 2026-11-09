# Finish

> Load this when you change how a bug run ends: its definition of done, what is cleaned up, the closing report, or the final message.

## Purpose

End every bug run the same way, whether it shipped, handed over or stopped: nothing left behind, a report with the problem, cause, fix and proof, and the definition of done checked item by item. The shared finish is [finish-and-exits](../../_shared/finish-and-exits.md); this page holds the bug playbook's own items.

## How it runs

```flow
start: Ship answered, or a stop
step: Stop processes, remove the run's trees | the fix tree stays
step: Report and definition of done | DOD-1 to DOD-11, then hygiene
step: Lessons | at most 3, plus playbook feedback
end: Close the run | done · partial · abandoned
```

## Definition of done

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-FIN-01 | DoD-1: a reproduction test was written before any diagnosis and ran red at the base for the reported reason, or it is recorded not run or not reproduced with the reason and the owner's answer on the reproduction sheet. | The defining habit of this playbook: reproduce first. | `assets/closing.md` |
| BUG-FIN-02 | DoD-2: root cause and attribution are stated, each labelled, and approved at G2 or G-HANDOFF. | The owner approved the explanation, not only the change. | `assets/closing.md` |
| BUG-FIN-03 | DoD-3: the reproduction, promoted to a tracked regression test, fails at the base for the reported reason and passes after the fix. | The defect cannot come back unnoticed. | `assets/closing.md` |
| BUG-FIN-04 | DoD-4 and DoD-5: the review has no open Critical or High and read the HEAD final verification checked, or a commit before it with only changes G4 lets go unreviewed; that verification has regression N of N, related checks, e2e of touched flows and full-suite failures all in the baseline, or the suite not run for a small fix. | Review and verification describe the same HEAD, or the difference is named. | `assets/closing.md` |
| BUG-FIN-05 | DoD-6: the AC matrix is 100 % confirmed at HEAD, counted apart by checks and by the owner's manual checks; a row still pending leaves the item unmet and goes to Next. | "100 % green on all ACs" is the owner's bar; a pending manual check is not green. | `assets/closing.md` |
| BUG-FIN-06 | DoD-7 and DoD-8: each PR opened after G5 on its repository's base, and the ticket comment posted after G5, or each listed in Next. | Nothing left the machine without its answer. | `assets/closing.md` |
| BUG-FIN-07 | DoD-9: every out-of-scope finding is listed with an estimate. | Findings are never lost and never folded into the fix. | `assets/closing.md` |
| BUG-FIN-08 | DoD-10: no commit and no tracked-file change in any repository before G2, shown by the start record of the main checkouts and its recheck at Finish. | The read-only promise of the investigation is proven, not asserted. | `assets/closing.md`; `SKILL.md` step 23 |
| BUG-FIN-09 | DoD-11: the report carries the problem, expected vs actual, affected components and risks, every fact line labelled. | The report is the durable record of the defect. | `assets/closing.md` |
| BUG-FIN-10 | A run that ends at the reproduction sheet, the handoff sheet or with go-ahead item 1 C marks DoD-3 to DoD-8 "not applicable: no fix in this run", citing the gate that ended the fix path. | An analysis or a handoff is a complete outcome, not a failed fix. | `assets/closing.md` |

## Cleanup and message

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-FIN-11 | At Finish the fix tree stays; detached trees this run made are removed; an untracked reproduction test is deleted once its copy is in the run folder. | The fix branch may still need a push or review fixes; the rest is the run's own scaffolding. | `SKILL.md` step 23 |
| BUG-FIN-12 | Every gate failure, exit and deviation of the run becomes a playbook-feedback line. | That is how the next version of the playbook gets written (RUN-DONE-04). | `SKILL.md` step 23 |
| BUG-FIN-13 | The final message leads with the answer to the owner's question (reproduced or not, the layer, the cause, each labelled), then its evidence, per layer when the question was "UI, BFF or service?"; it repeats the Defaults and deviations line itself and ends with the numbered choices. | The owner's question is answered first, and the message stands alone. | `SKILL.md` Owner messages |
