# P3 Map the fixes

> Load this when you change the go-ahead sheet of the bug playbook: what it states, which choices it offers, how answers are read, or what the run writes when it passes.

## Purpose

Turn the diagnosis into one page the owner answers in one line: the cause, the fix options with their files and minutes, the regression test the reproduction becomes, the acceptance criteria with their proof methods, the risks and the defaults. "Valide comigo antes de implementar" is honoured here: the run stops, and nothing tracked changes until the answer.

## In and out

- **In**: the G1 record, `work/diagnosis/hypotheses.md`, the attribution, the bindings and defaults.
- **Out**: `work/diagnosis/options.md` (the options weighed), `sheets/go-ahead.md` (the go-ahead sheet); after the answer, the answer lines, the stop point and `approved-files.txt`.

## How it runs

```flow
start: Diagnosis and attribution
step: Weigh the fix options | turns it green? regresses? smaller?
check: Contract or data-model change? | | no
  yes -> stop: Report a size-L delivery | no route L here
step: Write the go-ahead sheet | at most 30 lines: facts, then choices
check: Hyper, and no stop holds? | BUG-P3-12 | no
  yes -> note: Printed as a status | standing answers recorded; the fix starts
owner: The owner answers | G2 | 1A 2A 3A 4A
  B on items 1 to 3 -> loop: Apply, reprint, ask again
  1C -> end: Diagnosis report
end: Stop point and approved files written
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-P3-01 | Each fix option is weighed before the sheet: does it turn the reproduction green, what can it regress, is a smaller change possible. | The recommended option must be the smallest that closes the defect [R-DEL-03]. | `SKILL.md` step 15 |
| BUG-P3-02 | The sheet is at most 30 lines and is a map of fixes: per fix, the cause it removes, the options, the files, the tracked path the reproduction will be promoted to, and the minutes. | The owner approves the files and the regression test, so the fix runs without reopening the sheet. | `SKILL.md` step 15; `assets/go-ahead.md` |
| BUG-P3-03 | The Facts block opens with the reproduction and its expected and actual values, then the diagnosis with its refuted candidates and attribution, the ticket claims checked, repositories and bases, risks, safety nets touched, Outside the project, planned outward actions, defaults and deviations, and other findings, each labelled. | The owner sees the defect proven before reading any cause; the defaults most likely to be wrong (the base) are in plain sight. | `assets/go-ahead.md`; `references/example-go-ahead.md` |
| BUG-P3-04 | Each acceptance criterion carries its proof method: AC-1 is the ticket's expected behaviour proved by the regression test N of N; AC-r rows cover adjacent flows; every UI-observable criterion gets e2e. | The owner judges the proof on the sheet (RUN-VER-01, RUN-VER-02). | `SKILL.md` step 15; `_shared/ac-verify.md` §1a |
| BUG-P3-05 | The choices keep fixed numbers in every run: 0 route (only for a done ticket), 1 goal and out of scope, 2 fix option per fix, 3 estimate and slices, 4 acceptance criteria, 5 safety net (only when touched), 6 who sees the exploit detail (only for a security defect), 7 decide an open candidate first (only when one is open outside the fix's layer). Shown items keep their numbers. | An answer by number means the same thing in every run. | `assets/go-ahead.md`; `references/example-go-ahead.md` |
| BUG-P3-06 | Route M only: a fix that changes a contract between repositories or a data model stops before the choices and is reported as a size-L delivery. | This playbook has no route L; such a change needs its own design review [R-DEL-05]. | `SKILL.md` step 15; Exits |
| BUG-P3-07 | Before printing, every process the run started is stopped; then the sheet is printed and the run stops. | A waiting run leaves nothing running [R-OPS-01]. | `SKILL.md` step 15 |
| BUG-P3-08 | A B answer on items 1 to 3 changes the sheet, which is printed again and waits for a new yes. Item 4 left unanswered is taken as A, and the echo says so. Any other conditional item left unanswered blocks only what depends on it. | The owner can amend without a second round trip for the obvious items. | `assets/go-ahead.md` |
| BUG-P3-09 | A correction inside a free-text answer (for example a different base) becomes its own answer line, and the default line on the sheet changes. | The owner corrects defaults in the same breath as approving. | `references/example-go-ahead.md` |
| BUG-P3-10 | When the gate passes, the run writes the stop point (elapsed at the answer plus 1.5 × the approved estimate) and `approved-files.txt` from the sheet, the promoted test path included. | The budget and the scope of P4 are fixed by the answer (RUN-LIFE-16, RUN-WS-07). | `SKILL.md` step 15, step 16 |
| BUG-P3-11 | Item 1 answered C ends the run with the diagnosis report. | An analysis-only outcome is a valid end. | `SKILL.md` step 15 |
| BUG-P3-12 | In hyper mode the sheet is checked against its stops before it is printed, one recorded line each: item 5 (a safety net) or 6 (the security route) shown; a high-risk default (base, environment, identity or role, tenant, repository) left unsettled by the pre-flight; something Outside the project; the elapsed time plus the go-ahead estimate past 1.5 × the scope line's estimate; an analysis-only or validate-first request. None holds: the sheet is printed as a status, the recommended answers are recorded as standing answers, and the fix starts. Item 0 or 7 shown, a cause only probable, or more than one valid option, each takes the recommended option marked assumed. Any holds: the sheet names the stops at the top and waits. | The owner steps in only where a judgment is really theirs; a choice inside the work is assumed and listed, not asked [R-SCOPE-01], [ADR-0015](../../../decisions/ADR-0015-hyper-mode.md). | `SKILL.md` step 15; `_shared/hyper.md` |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G2 | human | items 1 and 3 each A (or B, applied, reprinted and answered A); item 2 one option per fix; every conditional item shown answered; or, in hyper mode, no stop holds and the standing answers are recorded; the stop point written | item 1 C ends with the diagnosis report; an open item blocks only the steps that depend on it | 1 goal: go / go with changes / stop · 2 fix option per fix · 3 estimate: go / smaller / stop · 4 criteria as listed or changed · 5, 6, 7 when shown |
