# Finish

> Load this when you change how a feature run ends: its definition of done, what is cleaned up, or what the report adds.

## Purpose

End every feature run the same way, whether it shipped, stopped at the go-ahead or verified a shipped story. The shared finish is [finish-and-exits](../../_shared/finish-and-exits.md); this page holds the feature playbook's own items.

## How it runs

```flow
start: Ship answered, or a stop
step: Stop processes; remove detached trees | ticket worktrees stay
step: Report and definition of done | DOD-1 to DOD-5, then hygiene
step: Lessons | at most 3, plus playbook feedback
end: Close the run | done · partial · abandoned
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FEAT-FIN-01 | DoD-1: no repository edit before the G1.9 answer. | The read-only promise of the plan is proven, not asserted. | `SKILL.md` step 20 |
| FEAT-FIN-02 | DoD-2: each slice's new tests and specs failed first at the start commit for the missing behaviour and pass at the final HEAD, e2e N of N headless. | Test-first is checked per slice. | `SKILL.md` step 20 |
| FEAT-FIN-03 | DoD-3: related checks green, and full-suite failures in the baseline at the final HEAD. | No regression ships unnoticed. | `SKILL.md` step 20 |
| FEAT-FIN-04 | DoD-4: the review has no open Critical or High, and G3.4 passed after it (per slice under plan B). | Review and verification describe the same HEAD. | `SKILL.md` step 20 |
| FEAT-FIN-05 | DoD-5: each push, PR and ticket comment ran after its G4.4 answer, or is in Next. | Nothing left the machine without its answer. | `SKILL.md` step 20 |
| FEAT-FIN-06 | The verify-only route records DoD-2 and DoD-3 as "n/a: no diff", citing the go-ahead. | A verification of shipped work is a complete outcome. | `SKILL.md` step 20 |
| FEAT-FIN-07 | Ticket worktrees stay at the end; only detached trees this run made are removed. | pr-feedback works in the ticket worktree when review comments arrive. | `SKILL.md` step 20 |
| FEAT-FIN-08 | The report adds slices with minutes planned and spent, AC n of n with the e2e count, design parity, flags and deploy order. | The owner and the estimating table learn from each delivery. | `SKILL.md` step 20 |
| FEAT-FIN-09 | The final message labels every fact, each sub-bullet on its own, repeats the Defaults and deviations line, copies counts and times from their records, and ends with the numbered choices. | The message stands alone and matches the sheet (RUN-GATE-09, RUN-GATE-17). | `SKILL.md` step 20 (Final message) |
