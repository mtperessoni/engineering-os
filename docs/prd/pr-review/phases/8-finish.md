# Finish

> Load this when you change how a review run ends: its definition of done, what the report adds, or its final choices.

## Purpose

End every review the same way, whether it posted everything, nothing, or stopped at the round limit. The shared finish is [finish-and-exits](../../_shared/finish-and-exits.md); this page holds the review playbook's own items.

## How it runs

```flow
start: Items answered, or a stop
step: Report, then definition of done | DOD-1 to DOD-5, then hygiene
step: Lessons | at most 3, plus playbook feedback
end: Close the run | the final message ends on the next choices
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| REV-FIN-01 | DoD-1: no edit and no checkout in any shared tree. | A review changes nothing [R-GIT-01]. | `SKILL.md` step 21 |
| REV-FIN-02 | DoD-2: G3.1 passed. | The sheet the owner answered was complete and labelled. | `SKILL.md` step 21 |
| REV-FIN-03 | DoD-3: each posted item had its G4.1 answer and a matching read-back. | Nothing was posted that the owner did not read. | `SKILL.md` step 21 |
| REV-FIN-04 | DoD-4: this round's review line is appended and, in a follow-up, every earlier fingerprint has a status. | The next round can trust this one's record. | `SKILL.md` step 21 |
| REV-FIN-05 | DoD-5: every acceptance criterion has a state, or the sheet says why not. | No criterion is silently skipped. | `SKILL.md` step 21 |
| REV-FIN-06 | The report adds `review: N/5` and the round result, the verdict proposed and posted, findings by severity with their status, what was run against what was only read, and what was not reviewed. | The next round and the owner see the review's coverage. | `SKILL.md` step 21 |
| REV-FIN-07 | The final message ends on the sheet's numbered choices, for example: answer the open items, review again after the author pushes, or close without posting. | A review often continues in a later round. | `SKILL.md` step 21 |
