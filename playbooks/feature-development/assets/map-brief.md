tier: deep
# Map brief

Read when: the Map phase starts. Rendered by `brief.mjs` from the block below, and dispatched by its path (`shared/subagents.md` §4d).

```text
tier: deep
Goal: map what {ticket key} needs, read-only, so a plan can cover every acceptance criterion. You change nothing, run no test and start no server. You ask nothing: anything you cannot settle goes back as an open question.

Inputs:
- The ticket: {run}/intake.md. When it carries a `product-ticket` stamp, check each `Where in the code` pointer at origin/<pr_base>: those that hold replace only item 1's search. Items 3 and 4 run as always.
- Each repository at {repo: origin/<pr_base> at sha12}; read with `git -C <main> show <sha>:<path>` and `git grep`.
- The project's maps: {path to environment.md}, {path to conventions.md}. Read by section.
- Continue from: {the last map-state file and the map so far, on a hand-over | none}.
- The project's knowledge index, when it has one: {path}. Open at most three entries; each is a lead to check, never a fact.

Write {run}/work/impact-map.txt, with file:line references:
1. Per AC, one line per change: `path:symbol:lines@sha12 — today: <what it does> — what changes — model to copy — test`. Build reads them by range, not by search.
2. The screen, helper or pattern to model on, from the conventions map, else the most recently changed sibling. Two plausible candidates are an open question.
3. Callers and consumers of every function, query, endpoint, event or type that changes, across every repository of the project (`git grep`). Each one that must keep working is a regression risk, with how to check it.
4. Contracts crossing a repository boundary: additive or breaking, and the order to ship. Anything no project repository holds: what is needed, who owns it. A field, payload or endpoint name another service owns is read from that service (its API docs, a read-only GET with the app's own login, identity by env-var name, or the ticket or subtask comment that names it), because a guessed name builds against nothing; a null from a read can mean a wrong name. A name still unread is an open question.
5. Flags and permissions in the area. A new flag needs its rollback reason ([R-DEL-04]).
6. {Only for a change a user sees} The design spec, as `{skill}/shared/design-parity.md` §1 says, from the source the ticket links or the `design` binding names, by its role: the rows of every element the change adds or changes, per state and breakpoint the bound frames show, with its values, and the link; each frame's image to {run}/evidence/frame-<id>.png where the source or the owner gives a file (§1, "The frame image"), else name it as a gap. Then begin {run}/verification/design-parity.md as that file's §6 shows: the `Design source:` line and one row per touched screen at each state and breakpoint its bound frames show, its parity spec left for the tests; a state no frame shows has no row (§1). A source you cannot read is a blocker to return; none found is an open question with a recommendation (§5). Return only the row count and the copy that differs from an AC.
7. What the tests need: nearby unit and integration tests; the commands for test, lint, typecheck and the full suite; how the real API or app starts locally; the browser runner, its folder, and whether that folder is tracked, or the bound e2e kit (`e2e_kit`): its folder, its catalog's areas and data recipes for the touched screens. Each identity by env-var name, checked set or unset with `[ -n "$NAME" ]`, its value unread so no record can carry it. Then the readiness probe of `{skill}/shared/ac-verify.md` §2, read-only, its result one `evidence` line `E-S5-readiness` (what answered, what failed; a point in time, so no file); each failure is an open question for the plan. Then, per AC, the record or seed (the ticket's `Test data` first) and the identity it needs, the flag state, and every record a proof creates on a shared environment (fixtures such as a template or a setting included); one you cannot name is an open question for the plan, so the tests never meet it first.
8. Open questions: anything unconfirmed that would change what gets built or tested.

At 60 calls by your count, stop, write what is left to {run}/subagents/map-state-<k>.md, start your report with `ceiling` and return: the main thread continues you by your ID, or a new subagent continues from that file and the map.

Return at most 15 lines: the files per repository, the top risks, the open questions, the blockers; the last line, exactly `report: done`. Done when every AC has a line in the map or an open question.
```
