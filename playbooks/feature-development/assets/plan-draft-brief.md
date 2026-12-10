tier: deep
# Plan draft brief (Plan)

Read when: a subagent drafts the plan, in the map's dispatch (after the map brief) or in its own. Rendered by `brief.mjs` into `subagents/plan-draft-brief.md` and dispatched by its path to one `eos-investigator` subagent (`shared/subagents.md` §4d, [R-AGT-01], [R-AGT-02]). The plan is the run's deep reasoning, so it runs on the deep tier; the main thread prints what you write as written.

**Goal.** Draft `{run}/sheets/plan.md` from `{skill}/assets/plan.md`, so the owner decides from its top: goal, out of scope, the depth and why, slices ([R-DEL-01]), estimate, the design source, Done when, then every open question as a list of defaults, the owner-decides and build-changing ones first. For every `AC-<n>`, cite the map item that holds its files, change and test (by item, never copied) and give its proof method, adding only what the map lacks; then the risks. Leave no open question out.

**Read** (at most 5 paths, nothing else):
1. `{run}/intake.md`;
2. `{run}/work/impact-map.txt`, item 6 (the design spec) left out;
3. `{skill}/assets/plan.md`;
4. `{skill}/shared/estimating.md` §2, for the estimate line;
5. `{skill}/shared/ac-verify.md` §1, for each AC's proof method.

**Acceptance items.**
1. Every AC has a change, a test and a proof method, in the map or on the sheet; nothing is left out without being named under out of scope.
2. A user-facing change names its design source and the states and breakpoints it draws, or says "no design source" as open question 1 with a recommendation (`{skill}/shared/design-parity.md` §5).
3. Every fact ends with `(confirmed, E-<id>)` or `(probable, E-<id>: what would confirm it)`, citing the ID of the map item or record that proved it ([R-EVID-01]; contract §7, the format the plan sheet's label check holds it to).
4. Every AC covered, every regression risk checked and everything left out named, checked against the draft before you return.

**Never.** Edit, commit or cut a branch; write any file but `sheets/plan.md` and your state file; ask the owner.

**Done when** `sheets/plan.md` is complete by the acceptance items.

**Return** at most 15 lines: done, the open questions by number, gaps; at 60 calls by your count write `{run}/subagents/plan-state-<k>.md` and start the report with `ceiling`. The last line is exactly `report: done`. The main thread writes the return to `subagents/plan-draft.txt`.
