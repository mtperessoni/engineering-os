# Run lifecycle

> Load this when you change how a run resolves its project, creates or resumes its state, orders its start, reports progress, or budgets its time.

## Purpose

A playbook run can last hours, pause at a sheet for a day and resume in another session. These rules make that safe: the project is never guessed, the run's history is written as it happens, a resumed session trusts the ledger and git rather than memory, and the time spent is measured against one estimate with a fixed stop point.

## Project and start

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-LIFE-01 | The project is resolved before anything else, from the ticket key or PR URL of the request, then the folder's git remotes, then the repositories below the folder. An unregistered or ambiguous project stops the run; the agent never picks one. | A ticket read with another project's maps gives a confident, wrong answer. | `_shared/run-contract.md` §1 |
| RUN-LIFE-02 | All work stays inside the resolved project's scope lines; another project's repository is out of scope with the reason [R-PROJ-01]. | Reading another project's code needs the owner's request made in that project. | `_shared/run-contract.md` §1 |
| RUN-LIFE-03 | The start order is fixed: project, the subject's history, run state, bindings, intake, then the scope line with goal, route, estimate and defaults taken. A playbook whose estimate depends on a later step prints a progress line first and the scope line after that step. | Route and estimate depend on what intake found; printed earlier they are guesses the owner then corrects. | `_shared/run-contract.md` §1 (S0 order) |
| RUN-LIFE-04 | Before the go-ahead, missing information never stops the run: a default is taken, listed under Defaults taken, and every claim resting on it is `probable`. A step that says "stop" still stops. | The owner settles every open point on one sheet instead of being asked mid-investigation. | `_shared/run-contract.md` §8 |
| RUN-LIFE-05 | After the go-ahead, a missing or ambiguous input is `X-INFO`: ask once, at most five questions, each with a proposed default, and run only the steps that do not depend on it. | After the approval a guessed value would change approved work. | `_shared/exceptions.md` §1 |

## Run state and history

Every run folder holds, whatever the playbook, the core files and role folders of [run-artifacts](run-artifacts.md): `state.yaml` (the current status), `ledger.jsonl` (every step, gate, answer, side effect and evidence line), `intake.md`, and `report.md` and `final-message.md` (written at Finish), with the progress line and final message the owner reads ([final-message template](../../../playbooks/_shared/final-message.md)). Each playbook's `artifacts.md` lists only what it adds (RUN-ART-11).

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-LIFE-06 | Each run has its own folder `projects/<project>/tickets/<subject>/runs/<playbook>-r<N>/` in the Vault, inside the project's folder; the subject folder also holds the subject's session logs in `logs/`. N is one more than the earlier runs of the same playbook for that subject. An evaluation may name its own folder. | Everything recorded about a ticket, across playbooks and sessions, is found in one folder, and a rerun never overwrites an earlier one. | `_shared/run-contract.md` §4 |
| RUN-LIFE-07 | An open run of the same playbook and subject (active, waiting for the owner, waiting for a review, blocked) is resumed at its `next:` step; only when every earlier run is closed does a new one start. A previous run closed `partial` or `abandoned` hands over its record (handoff, what it left undone, its side effects), never its answers or, unless the playbook says so, its results. | The ledger and git, not recollection, say what is done; a second run would redo work or repeat side effects. | `_shared/run-contract.md` §4 (Re-entry) |
| RUN-LIFE-08 | `state.yaml` holds only the current status and is rewritten after every step; `ledger.jsonl` holds every event, append-only, written only through the ledger tool and validated after each write. | One small file to resume from, one complete history to audit; a hand-edited ledger cannot be trusted. | `_shared/run-contract.md` §4; `_shared/state.yaml` |
| RUN-LIFE-09 | The ledger's order is the run's order: each line is appended when its step, gate or record happens. A line written late carries `late: true` and says what ran in between; it is no deviation, takes no ID and no sheet lists it. | Graders and the owner judge the order of events from the ledger and the file times; a backfilled ledger hides what really happened. | `_shared/run-contract.md` §4 (Ledger) |
| RUN-LIFE-10 | Before any side effect (commit, push, PR, comment, reply, resolve, upload) the ledger is checked for it: one already recorded is never repeated, and one with an unknown result is read back at its target before any retry. | A resumed or retried run must never post twice. | `_shared/run-contract.md` §4 (Side-effects check) |
| RUN-LIFE-11 | Every background process the run starts is recorded with its PID or task ID and stopped by it, never by image name [R-OPS-01]. | Killing by name stops other sessions' processes; an unrecorded process is left running. | `_shared/run-contract.md` §4 (`process` lines); `_shared/dod.md` §1 |

## Progress, estimate and budget

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-LIFE-12 | A progress line (subject, phase or gate, done of total, what is left, ETA, spend) is written to the run state at every gate, and printed at the scope line, every human gate, every slice end and every phase end, at most once per message; a message that carries a Time line prints none [R-PROG-01]. | "What is left?" was one of the owner's most repeated prompts; the same minutes printed twice in one message, or after every automatic check, is noise the owner reads past. | `_shared/run-contract.md` §6 |
| RUN-LIFE-13 | Time is measured by the budget tool, each measurement its own evidence record, and every printed time cites the record made for it; spend is never estimated. | A time the agent remembers or guesses cannot be checked. | `_shared/run-contract.md` §6 |
| RUN-LIFE-14 | There is one estimate at a time: the scope line's estimate is recorded once, and the go-ahead's estimate replaces it everywhere once answered. Spent minutes are compared like with like: the go-ahead estimate against minutes since the answer, the scope estimate against the total. | Two artifacts carrying two estimates make every time line meaningless. | `_shared/run-contract.md` §6 (One estimate, Like with like) |
| RUN-LIFE-15 | Estimates start from the owner's measured medians (one PR review 11, PR feedback 28, bug 59, feature 73 minutes; small local changes 10 to 20) plus named add-ons, and say what drives them. | An estimate sets the stop point: too low stops good work, too high hides a stuck run. | `_shared/estimating.md` §2 |
| RUN-LIFE-16 | The stop point is the elapsed minutes at the go-ahead answer plus 1.5 × the go-ahead estimate, rounded up; reaching it stops the run, even mid-slice, with a report (`X-BUDGET`) [R-DEL-02]. Elapsed minutes leave out a wait on the owner, the break before a new session takes over, and any silence past two hours. | The budget counts from the answer because the minutes before it were spent reaching the estimate; a fixed stop catches a stuck run; a run resumed the next day must not read as stuck. | `_shared/run-contract.md` §6; `_shared/estimating.md` §3 |
| RUN-LIFE-17 | A run more than 50 % off its estimate names the reason as playbook feedback at the end. | The starting values are recalibrated from field runs. | `_shared/estimating.md` §3 |
| RUN-LIFE-18 | Every fact a gate, sheet or report takes from a command's output (a SHA, a count, a failure message) is read from the command's own output through the token proxy's passthrough, or from a file it wrote [R-TOOL-01]. A red run's reason comes from a reporter that prints each test's name and failing assertion. | A compacted view once put a merge's second parent on a sheet as the base. | `_shared/run-contract.md` §1 (Command output) |
