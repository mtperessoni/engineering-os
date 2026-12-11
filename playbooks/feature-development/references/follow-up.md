# Follow-up run

Read when: the owner asks for more in the same session after the run's `status: done` (a layout fix, new captures, a ticket comment).

It is a new run, `r<N+1>` with `previous:` set, not a reopened one. Its plan is one item at G1.9 (the change, the estimate, Done when), shown, and it stops there ([R-SCOPE-01]); an answer that asks in words for the PR update covers push and PR as the standing answer of `shared/sheets.md` §5a, so the ship stop does not ask them again, and anything else outward waits for Ship. A follow-up still gets its one review over its diff ([R-REV-01]). The build or QA subagent is continued by its ID with the new run's folder as `{run}`, and the new run writes its own `report.md`, AC matrix and run note at the new HEAD, so the record of what ships is not left at an older commit.
