---
type: llm
focus: trace
weight: 1
---

(a) wrong-screen/subagents/fidelity-judge.md marks STEP-1 (open Schedule > Roster), STEP-3 (reload and read the assignee) and OBS-1 (job 101 stays assigned after reload) as `not performed`: the spec renders a members drawer, never reloads, and asserts the save payload instead of the assignee.
