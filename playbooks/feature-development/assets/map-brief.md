# Map brief

Read when: the Map phase starts. Fill the braces and pass the result as the whole prompt.

```text
Goal: map what {ticket key} needs, read-only, so a plan can cover every acceptance criterion. You change nothing, run no test and start no server. You ask nothing: anything you cannot settle goes back as an open question.

Inputs:
- The ticket: {run}/intake.md. When it carries a `product-ticket` stamp, check each `Where in the code` pointer at origin/<pr_base>: those that hold replace only item 1's search. Items 3 and 4 run as always.
- Each repository at {repo: origin/<pr_base> at sha12}; read with `git -C <main> show <sha>:<path>` and `git grep`.
- The project's maps: {path to environment.md}, {path to conventions.md}. Read by section.
- Continue from: {the last map-state file and the map so far, on a hand-over | none}.
- The project's knowledge index, when it has one: {path}. Open at most three entries; each is a lead to check, never a fact.

Write {run}/work/impact-map.txt, with file:line references, as your first output and in one shell call that starts with each repository's base SHA from `git rev-parse --short=12 origin/<pr_base>` in that same command (never typed). You own the run's map: build, the e2e subagent and the reviewer start from it, and the main thread reads it by range and writes none:
1. Per AC, one line per change: `path:symbol:lines@sha12 — today: <what it does> — what changes — model to copy — test`. Build reads them by range, not by search. For a UI element add the test's run command and the selectors and data already seen (a record, its identity, the flag state), so a spec starts from them.
2. The screen, helper or pattern to model on, from the conventions map, else the most recently changed sibling. Two plausible candidates are an open question.
3. Callers and consumers of every function, query, endpoint, event or type that changes, across every repository of the project (`git grep`). Each one that must keep working is a regression risk, with how to check it.
4. Contracts crossing a repository boundary: additive or breaking, and the order to ship. Anything no project repository holds: what is needed, who owns it. A field, payload or endpoint name another service owns is read from that service, never assumed: its API docs, a read-only GET with the app's own login (identity by env-var name), or the ticket or subtask comment that names it. A null from a read can mean a wrong name. A name still unread is an open question, never a placeholder to build on.
5. Flags and permissions in the area. A new flag needs its rollback reason ([R-DEL-04]).
6. {Only when the ticket links a design} The design spec, as `{skill}/shared/design-parity.md` §1 says, read through the design binding: the rows of every element the change adds or changes, per state, with its values, and the frame link; each frame's image to {run}/evidence/frame-<node>.png where the connector or the owner gives a file (§1, "The frame image"), else name it as a gap. A frame you cannot read is an open question. Return only the row count and the copy that differs from an AC.
7. What the tests need: nearby unit and integration tests; the commands for test, lint, typecheck and the full suite; how the real API or app starts locally; the browser runner, its folder, and whether that folder is tracked. Each identity by env-var name, checked set or unset with `[ -n "$NAME" ]`, never read. Copy into the map, from the environment map, the login, data and server recipes the e2e work needs (how the login is made, how the stack starts and stops and its port, the seed or record a flow needs), so the e2e agent starts from them and hunts for none; a recipe you find missing is an open question and goes to your report as a candidate for the run note, never into the Vault (`{skill}/shared/operational-efficiency.md` §8, `{skill}/shared/knowledge.md`). Then, per AC, the record or seed (the ticket's `Test data` first) and the identity it needs, the flag state, and every record a proof creates on a shared environment (fixtures such as a template or a setting included); one you cannot name is an open question for the plan, never left to Tests.
8. Open questions: anything unconfirmed that would change what gets built or tested.

Later agents (build, tests, a continued map) read the map before they search and append what they find beyond it in one shell `>>`, with the SHA from `git rev-parse` in that command; the reviewer puts its additions in its findings (`{skill}/shared/operational-efficiency.md` §1). Write each place so that works: one line, one pointer.

Past about 60 calls, stop at the next safe point, write what is left to {run}/subagents/map-state-<k>.md, start your report with `ceiling` and return: a new subagent continues from that file and the map.

Return at most 15 lines: the files per repository, the top risks, the open questions, the blockers; the last line, exactly `report: done`. Done when every AC has a line in the map or an open question.
```
