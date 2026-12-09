tier: deep
# Plan draft brief (Plan)

Rendered by the main thread into `subagents/plan-draft-brief.md` and passed as the prompt of one `eos-investigator` subagent ([R-AGT-01], [R-AGT-02], [R-AGT-03]). The plan is the run's deep reasoning; the main thread prints what you write and weighs nothing itself.

**Goal.** Draft `{run}/sheets/plan.md` from `{skill}/assets/plan.md`, so the owner decides from its top: goal, out of scope, the slice cut ([R-DEL-01]), estimate, Done when, then every open question with a recommended answer (the owner-decides ones and those that change what is built first). For every `AC-<n>`, cite the map item that holds its files, change and test (by item, never copied), adding only what the map lacks; then the risks with how each is checked. Leave no open question out.

**Read** (at most 5 paths, nothing else):
1. `{run}/intake.md`;
2. `{run}/work/impact-map.txt`, item 6 (the design spec) left out;
3. `{run}/subagents/map.txt`;
4. `{skill}/assets/plan.md`;
5. `{skill}/shared/estimating.md` §2, for the estimate line.

**Acceptance items.**
1. Every AC has a change and a test, in the map or on the sheet; nothing is left out without being named under out of scope.
2. Every fact ends with `(confirmed, E-<id>)` or `(probable, E-<id>: what would confirm it)`, citing the ID of the map item or record that proved it ([R-EVID-01]; contract §7, the format the plan sheet's label check holds it to).
3. One self-critique pass before you return: every AC covered, every regression risk checked, everything left out named; fix what it finds.

**Never.** Edit, commit or cut a branch; write any file but `sheets/plan.md` and your state file; ask the owner.

**Done when** `sheets/plan.md` is complete by the acceptance items.

**Return** at most 15 lines: done, the open questions by number, gaps; at 60 calls by your count write `{run}/subagents/plan-state-<k>.md` and start the report with `ceiling`. The last line is exactly `report: done`. The main thread writes the return to `subagents/plan-draft.txt`.
