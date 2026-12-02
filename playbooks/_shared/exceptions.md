# Exceptions

Read when: an exit fires (X-INFO, X-DEP, X-SCOPE, X-REPEAT, X-BUDGET, X-ENV, X-BLOCKED, X-SAFETY), a loop reaches its limit, or you must stop and ask. Replaces run-contract v0.2 §8 after the go-ahead, and makes the standard's branching-and-exceptions.md §4, §9 and §10 unnecessary during a run.

A playbook may add its own exits or tighten a response below; it never loosens one. Every exit appends a `step` line naming it, which `run-audit` reads.

## 1. The exits

| ID | Trigger (observable) | Response | Resume at |
|---|---|---|---|
| `X-INFO` | After the go-ahead, an input a step needs is missing or ambiguous and no source names it (before the go-ahead, take a default instead: run-contract §8) | Ask once: at most 5 questions, each with a proposed default. Record each answer verbatim as an `answer` line with `sheet: X-INFO`. Meanwhile run only steps that do not depend on it. Never invent the value | The step |
| `X-DEP` | A dependency is unavailable: a skill, a binding's route, the PR host, the tracker, a login service that does not answer, an egress entry | A skill: stop that step; never improvise its method. A capability with a fallback: take it, and mark every dependent claim `probable`. An external system: record the status and message, retry once only after a changed condition, then stop that item. An outward item stays on its sheet as blocked (`shared/outward.md` §3) | The step, once the owner provides it |
| `X-SCOPE` | Work is needed beyond the approved scope: another file, repository, defect or ticket | Do not start it. Record it with an estimate (`shared/estimating.md`) and proposed slices; a defect gets the smallest fix as its own delivery ([R-SCOPE-03], [R-DEL-03]) | After the owner's yes |
| `X-REPEAT` | A step or check fails the same way twice, a gate fails twice, or a loop reaches its limit (§3) | Stop retrying; keep both attempts as evidence. Ask with these options: **A) Waive** the item as `probable`, with the reason, listed under Limitations and on the ship sheet; **B) Defer** it to Next with an estimate, and say so in the PR; **C) Re-plan**: reopen the go-ahead with the delta (a new slice, a changed criterion, a design question); **D) Stop** with outcome `partial` | The owner's choice |
| `X-BUDGET` | `elapsed_min` reaches `stop_at_min` (run-contract §6), or the context nears its limit | Time ([R-DEL-02]): stop, even mid-slice, and report with the progress line. Context ([R-CTX-01]): write the `handoff` map of `state.yaml` (resume at, do not redo, decisions, open items, at most 5 paths to read first) and continue in a fresh session | The next step, after the owner's answer (time) or in the new session (context) |
| `X-ENV` | The environment is down: the health probe fails, the login page cannot be reached, or unrelated calls return 5xx | Record the probe and retry it once. Still down: record the check as `not run` (never as a failure of the change; flaky runs never count as proof), continue on the read-only or static path, and offer the rerun as a choice once the environment is back | The step, when the environment is back |
| `X-BLOCKED` | Progress needs an action outside this session's permissions (an access, a credential missing or rejected, an approval by someone else) | Ask at once (§2, [R-ASK-01]), saying what, from whom, since when; never guess the value, retry it or go around it; run independent steps only. For an outward item, the sheet that holds it is where this is asked (`shared/outward.md` §3) | The step |
| `X-SAFETY` | The next action would touch a safety net, destroy or rewrite data or history, change shared state outside the run's tree, or act outward without a valid answer | Stop before it; ask with the exact command and its effect ([R-SAFE-01], [R-OUT-01]) | The step |

## 2. Stopping to ask

Use this form for every stop and escalation (it satisfies run-contract §7, in `shared/sheets.md`: read that file first when this session has not), then set `status: waiting-human`, write `next:` and stop, except for steps independent of the question. A stop the owner parks (the answer is to wait, or "later") also writes the run note before the session's last message: `--result partial`, its `--left` naming what the run waits on ([R-LEARN-01]); none under an evaluation override or in a scheduled job. A run parked without one shows no end in the cockpit (field run, 2026-12). Never continue on silence. One escalation per stop. Record the answer verbatim before acting on it. An answer outside the options is a new instruction; when it widens the scope, give the estimate and slices first.

```text
STOPPED at <step or gate> (<exit or limit>): <one line, what happened>
Evidence: <E-IDs with paths>
Progress: <the progress line>
Choices:
  1. <action>: cost <minutes>, risk <one line>
  2. <action>: cost <minutes>, risk <one line>
Recommendation: <number>, because <one line>
Needed from you: <decision | information | action outside my permissions>
State: <run folder> · resumes at <step>
```

An exit that ends the run goes to Finish (`shared/dod.md`) with outcome `partial`, or `abandoned` when the owner stopped it.

## 3. Loop limits

| Loop | Limit | On reaching it |
|---|---|---|
| Retry of one step | 1 retry, with a named change of approach | `X-REPEAT` |
| The same check failing the same way | twice ([R-TEST-03]) | `X-REPEAT` |
| Fixes tried for one hypothesis | 3 failed fixes | Stop, question the approach, `X-REPEAT` |
| Review rounds | 5, and a worse round as [R-REV-01] defines it | Stop and ask |
| Questions in one batch | 5 | Proceed with the proposed defaults, or stop |
| Time and context | [R-DEL-02], [R-CTX-01] | `X-BUDGET` |
| Subagent hand-overs at the call ceiling | 2 for one piece of work (run-contract §4b) | Stop and ask |
| Subagent depth | 1: a subagent never dispatches another | none |
