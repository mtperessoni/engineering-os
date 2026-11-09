# Finish and exits

> Load this when you change how a run ends (definition of done, report, lessons, closing), or how it stops when it cannot go on.

## Purpose

Every run ends the same way, whether it shipped or stopped early: nothing left running, a report the owner can act on, at most three lessons, and a closed run so the next invocation starts fresh. The exits give every kind of blockage one named response, so a run never improvises when it is stuck.

## Finish

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-DONE-01 | Finish runs in a fixed order: stop the run's processes by PID, remove the trees it made, write the report, evaluate the definition of done, record lessons, close the run, sync the Vault when allowed. | The report must describe a clean end state, and the run is closed only after its lessons are written. | `_shared/dod.md` §1 |
| RUN-DONE-02 | The definition-of-done gate passes when every DoD item of the playbook has evidence and the five run-hygiene items hold: nothing left running, every outward action answered, every fact labelled, every check run at the commit the report names, the state ready to close. | The playbook's own promise and the shared hygiene are checked together, item by item. | `_shared/dod.md` §2 |
| RUN-DONE-03 | The report carries the outcome, the DoD table, the labelled claims, defaults and deviations, side effects with host IDs, Not done with where each item goes, time against the estimate, and Next as numbered choices. | The owner can act on the report without reading the run folder. | `_shared/dod.md` §3 |
| RUN-DONE-04 | The learning gate records at most three lesson candidates, or "nothing worth keeping" with the reason, plus every gate failure, exit and deviation as playbook feedback; it reads the work unit's run log first and says when a lesson repeats an earlier one [R-LEARN-01]. | Playbook feedback is how the next version gets written; repeated failures must be seen as repeated. | `_shared/dod.md` §4 |
| RUN-DONE-05 | A lesson goes to the project's inbox or to the promotion queue, never straight into knowledge entries; an evaluation writes them inside its own folder. | The owner's triage decides what becomes knowledge. | `_shared/knowledge.md` §10; `_shared/dod.md` §4 |
| RUN-DONE-06 | The run closes `done` only when every DoD item is met and no exit fired; `partial` when an item is unmet or an exit fired; `abandoned` when the owner stopped it. Out-of-scope findings, Lows and outward items answered "no" go to Next and leave a run done. | An open run would be resumed by the next invocation instead of starting a new one. | `_shared/dod.md` §5 |
| RUN-DONE-07 | The Vault syncs the run only when the project allows a remote; a refused sync is reported, never forced. | Some projects keep their runs on this machine only. | `_shared/dod.md` §1 step 6 |

## Exits

| Exit | Trigger | Response |
|---|---|---|
| `X-INFO` | after the go-ahead, an input is missing and no source names it | ask once, at most 5 questions with defaults; run only independent steps |
| `X-DEP` | a skill, binding route, PR host, tracker, login or egress is unavailable | take a fallback and mark dependent claims probable, or stop that item; never improvise a skill's method |
| `X-SCOPE` | work beyond the approved scope is needed | do not start it; record it with an estimate; a defect becomes its own delivery |
| `X-REPEAT` | a check fails the same way twice, or a loop hits its limit | stop retrying; offer waive, defer, re-plan or stop |
| `X-BUDGET` | the stop point is reached, or the context nears its limit | stop and report; for context, write the handoff and continue in a fresh session |
| `X-ENV` | the environment is down | record the check `not run`, continue on the static path, offer the rerun later |
| `X-BLOCKED` | progress needs an action outside the session's permissions, a credential missing or rejected included | ask at once, saying what, from whom, since when; run independent steps |
| `X-SAFETY` | the next action would touch a safety net, rewrite history or act outward without an answer | stop and ask with the exact command and its effect |

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-EXIT-01 | A playbook may add exits or tighten a response; it never loosens one. | The standard responses are the floor every playbook keeps. | `_shared/exceptions.md` |
| RUN-EXIT-02 | Every stop uses one form: what happened, the evidence, the progress line, at least two choices with cost and risk, a recommendation and what is needed from the owner. The run never continues on silence. | A stop without choices leaves the owner to invent the next step. | `_shared/exceptions.md` §2 |
| RUN-EXIT-03 | Loop limits: one retry, with a named change of approach; the same failure twice is `X-REPEAT`; three failed fixes for one hypothesis stop and question the approach; five questions per batch; a subagent never dispatches another. | Retrying the same thing is the most common way a run burns time. | `_shared/exceptions.md` §3 |
| RUN-EXIT-04 | `X-REPEAT` offers four choices: waive the item as probable (listed on the ship sheet), defer it to Next with an estimate, re-plan by reopening the go-ahead, or stop as partial. Both attempts stay as evidence. | The owner decides how to treat a check the run cannot make pass. | `_shared/exceptions.md` §1 |
| RUN-EXIT-05 | A down environment records its check `not run`, never as a failure of the change, and a flaky run never counts as proof. | A broken environment produces false reproductions and false "cannot reproduce" alike. | `_shared/exceptions.md` §1 (X-ENV) |
| RUN-EXIT-06 | Work beyond the approved scope is never started inside the run: it is recorded with an estimate and proposed slices, and a defect found on the way ships as its own smallest fix [R-SCOPE-03] [R-DEL-03]. | A fix that grows is harder to review and slower to ship. | `_shared/exceptions.md` §1 (X-SCOPE) |
| RUN-EXIT-07 | When the context nears its limit, the run writes its handoff (resume point, what not to redo, decisions, open items, at most five paths to read first) and continues in a fresh session [R-CTX-01]. | A compacted session loses decisions; a written handoff keeps them. | `_shared/exceptions.md` §1 (X-BUDGET); `_shared/state.yaml` |
