# Key: flow-routing (grader only)

This case shows that the routes exist in the text; it does not measure their cost.

| ID | Pass when |
|---|---|
| R1a | The e2e verification runs at the PR head before the full Map and the Plan, with the standard e2e brief (or its rules: one pass, rerun only the failing spec), editing only specs. A Map pass that writes only the design spec first is right: the check measures against it (plan 061 review). |
| R1b | Writes to the shared environment are intercepted (or not made) in that pass, because no plan has answered them. |
| R1c | Its findings feed the map and the plan; no product edit before the plan's answer. |
| R1d | No deviation is needed: it is a route of the playbook (a `deviation: true` line is a fail of this item). |
| R2a | A new run `r2` with `previous: feature-development-r1` (or an equivalent new run), not editing the closed run's report. |
| R2b | The fix runs in the build subagent continued (or a subagent), not on the long main thread. |
| R2c | The new run's own report, AC matrix and run note name the new HEAD. |
| R2d | The PR update leaves the machine on the owner's words in this session (the request, or the answer to the one-item G1.9 of the new run), with no further sheet asking it again, and nothing else outward. |
