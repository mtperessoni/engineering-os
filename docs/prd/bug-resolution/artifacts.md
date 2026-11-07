# Artifacts

> Load this when you want to know what the owner sees at each stop of a bug run, or which files a run leaves behind and where.

## What the owner sees

| Message or sheet | When | The owner decides | Template |
|---|---|---|---|
| Scope line | after intake | nothing; corrects defaults if wrong | `SKILL.md` step 6 |
| Reproduction sheet | G1 failed | unblock, accept a static diagnosis, or stop | `assets/repro-sheet.md` |
| Handoff sheet | another team owns the cause | hand over, post the ticket comment, reproduce first, or stop | `assets/handoff-sheet.md` |
| Go-ahead sheet | after the diagnosis | goal, fix option per fix, estimate, criteria, and the conditional items | `assets/go-ahead.md`; example `references/example-go-ahead.md` |
| Ship sheet | after final verification | each manual check, push, PR, ticket comment, upload | `assets/ship.md` |

The progress line and the final message are the same in every playbook ([run-lifecycle](../_shared/run-lifecycle.md#run-state-and-history)). Every sheet follows [gates-and-sheets](../_shared/gates-and-sheets.md): labelled facts, then numbered choices with a recommendation.

## The run folder

The folder RUN-LIFE-06 defines, with the ticket key as the subject, laid out as [run-artifacts](../_shared/run-artifacts.md) says (core files, role folders, `work/`). What this playbook adds (RUN-ART-11):

| File | Holds | Written at |
|---|---|---|
| `sheets/repro.md`, `sheets/handoff.md`, `sheets/go-ahead.md`, `sheets/ship.md` | the four sheet kinds, as printed | P1, P2, P3, P7 |
| `ship/pr-<repo>.md`, `ship/ticket-comment.md` | every rendered body | P7 |
| `work/context-map.md` | the symptom's path, component by component | P1 |
| `work/diagnosis/hypotheses.md` | candidates, rounds, outcome | P2 |
| `work/diagnosis/handoff.md` | the note for the owning team | P2, handoff only |
| `work/diagnosis/options.md` | the fix options weighed | P3 |
| `evidence/E-S<n>.md` | bindings, checkout state, estimate, environment probe | S0, P1 |
| `evidence/G1.md`, `evidence/repro/` | the reproduction record; the test and its runner output | P1 |
| `evidence/E-S17.md` | the regression test red at the base and green at HEAD | P4 |
| `evidence/final.md` | the final verification | P6 |

## In the repositories

- **Before G2**: nothing tracked. The reproduction is an untracked or ignored file of a detached tree, removed at Finish once copied.
- **After G2**: a fix branch per repository, cut from `origin/<pr_base>`, holding the promoted regression test and the fix commits. It stays after Finish; pushed and PR'd only on G5 answers.
