# Exceptions

Read when: an exit below fires, or you must stop and ask.

A playbook may add its own exits or tighten a response below; it never loosens one.

## 1. The exits

| ID | Trigger (observable) | Response |
|---|---|---|
| `X-INFO` | An input a step needs is missing or ambiguous and no source names it | Ask once, at most 5 questions, each with a proposed default; meanwhile only steps that do not depend on it. Never invent the value |
| `X-DEP` | A dependency is unavailable: a skill, a binding's route, the PR host, the tracker, a login service | Never improvise a missing skill's method. With a fallback, take it and mark every dependent claim `probable`; else retry only after a changed condition, then stop that item. An outward item stays on its sheet as blocked (`shared/outward.md` §3) |
| `X-SCOPE` | Work is needed beyond the approved scope: another file, repository, defect or ticket | Do not start it; report it with an estimate for the owner's yes ([R-SCOPE-03]) |
| `X-REPEAT` | The limit of `shared/delivery-contract.md` §3 | Stop retrying; say what was tried; the owner chooses: waive as `probable`, defer, re-plan or stop as `partial` |
| `X-ENV` | The environment is down: the health probe fails, the login page cannot be reached, or unrelated calls return 5xx | After one retry the check is `not run`, never a failure of the change, and a flaky run is never proof; continue what does not need it, and offer the rerun |
| `X-BLOCKED` | Progress needs an action outside this session's permissions (an access, a credential missing or rejected, someone else's approval) | Ask at once ([R-ASK-01]): what and from whom |
| `X-SAFETY` | The next action would touch a safety net, destroy or rewrite data or history, change shared state outside the run's tree, or act outward without a valid answer | Stop before it; ask with the exact command and its effect ([R-SAFE-01], [R-OUT-01]) |

## 2. Stopping to ask

Say what happened, what shows it, the numbered choices with their cost and risk, and the recommendation; set `status: waiting-human` and `next:`. Never continue on silence. An answer outside the options is a new instruction; when it widens the scope, give the estimate first. A stop the owner parks ("later") still gets its run note, `--result partial` with `--left` naming what it waits on (working-defaults §5), or the cockpit shows no end; none under an evaluation override or in a scheduled job. An exit that ends the run closes it `partial`, or `abandoned` when the owner stopped it.
