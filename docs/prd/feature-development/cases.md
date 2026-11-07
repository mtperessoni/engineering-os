# Cases and exits

> Load this when you want to know what the feature playbook does in an unusual situation, or you change one of those behaviours. Each row names the rules that decide it; the standard exits are in [_shared/finish-and-exits.md](../_shared/finish-and-exits.md).

## Before the go-ahead

| Case | What happens | Rules |
|---|---|---|
| The ticket is a bug, or describes existing behaviour as wrong | said so, and handed over to bug-resolution unless the owner says otherwise | FEAT-RT-02 |
| The story is done, merged, or its commits are on the base | the route item: verify only, follow-up delivery, or stop | FEAT-RT-03, FEAT-S0-04 |
| The fetch for the done check times out | the local ref is used and its age is on the sheet | FEAT-S0-04 |
| The entry points already do what the ticket asks | mapping stops; it is the done check's finding | FEAT-SHAPE-11 |
| The ticket has no acceptance criteria | rows derived from the description, marked `derived`; item 4 becomes required | FEAT-SHAPE-14 |
| A ticket criterion bundles two behaviours | split into rows with their own IDs | FEAT-SHAPE-12 |
| Two screens could be the model to copy | a "Model on" item, never a silent pick | FEAT-SHAPE-06 |
| The design cannot be read | a "Frame links" item: send links, or build from the criteria without parity | FEAT-SHAPE-03 |
| A design element the code cannot meet | a "Design deviation" item with the cost of following the frame | FEAT-SHAPE-04, FEAT-FINAL-04 |
| A proof needs a flag off or a missing permission | a test double by default; changing the real flag is a safety-net item | FEAT-SHAPE-16, FEAT-GO-06 |
| A criterion depends on another team's service or app | Outside the project, with how it is proved meanwhile; never planned as project work | FEAT-SHAPE-09, RUN-GATE-11 |
| The spec folder is git-ignored, or the team does not commit specs | specs stay evidence, offered against a tracked folder | FEAT-GO-03 |
| No UI runner is bound | "proof: unit + manual check" default; manual-check items on the ship sheet | RUN-VER-05, FEAT-BUILD-08 |
| The request asks "how does it work today?" | answered in Facts with file and line | FEAT-GO-04 |
| A contract or data model changes across repositories | route L: design review, plan, a handoff at every phase end | FEAT-SHAPE-08, FEAT-GO-09, RUN-EXIT-07 |

## Building and shipping

| Case | What happens | Rules |
|---|---|---|
| A spec passes at the start commit | rewritten; when the behaviour already exists, the go-ahead reopens for that row | FEAT-BUILD-07 |
| A spec fails on a selector, login or environment | not a red for the missing behaviour; fixed before the change | FEAT-BUILD-06 |
| The slice needs a file outside its list, another repository, or the budget runs out | reopens the go-ahead with the delta | FEAT-BUILD-09, RUN-LIFE-16 |
| No test can run at all | `X-DEP`, reported, never worked around | FEAT-BUILD-09 |
| A defect is found while building | listed with an estimate; its own delivery | FEAT-BUILD-12, RUN-EXIT-06 |
| Another slice follows | G-SLICE: continue, re-scope or stop | FEAT-BUILD-12 |
| Under plan B, a slice needs an unmerged earlier slice | it waits for that merge; the sheet said so | FEAT-GO-08 |
| A row stays unmet after two returns to the build | `X-REPEAT`: waive, defer, re-plan or stop | FEAT-VERIFY-05, RUN-EXIT-04 |
| The ticket changes mid-run (a criterion, a comment, a new frame version) | edits stop; the go-ahead reopens with the delta; ticket text never widens scope by itself | FEAT-SHIP-01 |
| The work turns out larger than planned | `X-SCOPE` | RUN-EXIT-06 |
| A manual check fails on the ship sheet | back to the build; no push or PR runs | FEAT-SHIP-03 |
| The story was verify-only | only the ticket comment is offered, or nothing when no tracker is bound | FEAT-SHIP-06, FEAT-FIN-06 |
