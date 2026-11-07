# Artifacts

> Load this when you want to know what the owner sees at each stop of a bug run, or which files a run leaves behind and where.

## What the owner sees

| Message or sheet | When | The owner decides | Template |
|---|---|---|---|
| Scope line | after intake | nothing; corrects defaults if wrong | `SKILL.md` step 6 |
| Reproduction sheet | G1 failed | unblock, accept a static diagnosis, or stop | `assets/repro-sheet.md` |
| Handoff sheet | another team owns the cause | hand over, post the ticket comment, reproduce first, or stop | `assets/handoff-sheet.md` |
| Go-ahead sheet | after the diagnosis | goal, fix option per fix, estimate, criteria, and the conditional items | `assets/go-ahead.md`; example `references/example-go-ahead.md` |
| Progress line | scope line, every gate, every phase end | nothing | `_shared/run-contract.md` §6 |
| Ship sheet | after final verification | each manual check, push, PR, ticket comment, upload | `assets/ship.md` |
| Final message | Finish | the next step, from the report's Next | `_shared/final-message.md` |

Every sheet follows [gates-and-sheets](../_shared/gates-and-sheets.md): labelled facts, then numbered choices with a recommendation.

## The run folder

`<Vault>/runs/<project>/<ticket>/<date>-bug-resolution-<ticket>-r<N>/`

| File | Holds | Written at |
|---|---|---|
| `state.yaml`, `ledger.jsonl` | current status; every step, gate, answer, side effect and evidence line | throughout |
| `intake.md` | the redacted ticket and its gaps with defaults | S0 |
| `context-map.md` | the symptom's path, component by component | P1 |
| `evidence/E-S<n>.md` | bindings, checkout state, estimate, environment probe | S0, P1 |
| `evidence/G1.md`, `evidence/repro/` | the reproduction record; the test and its runner output | P1 |
| `repro-sheet.md` | the reproduction sheet, when G1 failed | P1 |
| `diagnosis/hypotheses.md` | candidates, rounds, outcome | P2 |
| `diagnosis/handoff.md`, `handoff-sheet.md` | the note for the owning team and its sheet | P2, handoff only |
| `diagnosis/options.md`, `plan.md` | the options weighed; the go-ahead sheet and its answers | P3 |
| `approved-files.txt` | the files the fix may change | after G2 |
| `evidence/E-S17.md` | the regression test red at the base and green at HEAD | P4 |
| `subagents/review-r<n>-brief.md`, `review-r<n>.txt` | each review round's brief and findings | P5 |
| `evidence/final.md`, `verification/ac-matrix.md` | the final verification and the AC matrix | P6 |
| `ship/sheet.md`, `ship/pr-<repo>.md`, `ship/ticket-comment.md` | the ship sheet and every rendered body | P7 |
| `report.md`, `final-message.md` | the closing report and the final message | Finish |

## In the repositories

- **Before G2**: nothing tracked. The reproduction is an untracked or ignored file of a detached tree, removed at Finish once copied.
- **After G2**: a fix branch per repository, cut from `origin/<pr_base>`, holding the promoted regression test and the fix commits. It stays after Finish; pushed and PR'd only on G5 answers.
