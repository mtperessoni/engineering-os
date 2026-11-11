# Plan 049: run the agents from the cockpit

Status: slice 1 done (d2eb025, pushed); slices 2 to 4 wait for the owner's yes. Owner yes: 2026-11-11, "Analise o que ficou pendente, pode seguir em frente, fazer o commit e o push", on the proposal of plan 044's session (four slices, four questions, the recommended option of each). Size L: four slices, each stopped and reported at its end (R-DEL-02). The owner's review of the proposal is the design review.

## Why

Plan 044 made the cockpit easy to read, not easy to command. It can already start work (Start work, a card's ▶ Start, an alert's Send an agent), answer an open session's question or decision in place (Now, Focus), and drive a session it started (send, interrupt, stop, take over, hand back). But an orchestrator also needs to see the whole fleet at once, start several agents in one move, answer a gate when no session is open, and act when an agent passes its budget. Each of these takes a trip to VS Code today, or a page per agent.

## Decisions

- D1. Slice 1 is an Agents tab, the first tab of Sessions (`#/agents`): one row per agent (a session the cockpit drives, and each other live session in VS Code) with its task, its state, how long it has run, its cost or tokens, its last step and its signals (the alerts the snapshot raised on it). The rows keep the order they started in (plan 033: a list never reorders itself, the owner's standing preference); filters (Needs you, Signals, Working) narrow them instead of sorting by need. The agents the cockpit drives can be interrupted or stopped in bulk, after a confirm. A VS Code session stays read only here, with Open in VS Code; so does a driven session handed to VS Code.
- D2 (owner, recommended). The batch start's queue lives in the page: it stops if the cockpit's tab closes (slice 2).
- D3 (owner, recommended). Two agents at a time by default, changeable on the screen (slice 2).
- D4 (owner, recommended). A gate with no open session is answered by starting a session on that run with the answer, over the existing start path; no new write into the run record (slice 3).
- D5 (owner, recommended). An agent over its budget gets a warning and a Stop beside it; nothing stops on its own (a self-acting limit is a safety net, R-SAFE-01) (slice 4).

## Slices

1. Agents tab (D1). Estimate 120 minutes.
2. Batch start from Work's board, with a queue in the page and a cap (D2, D3). 120 minutes.
3. Answer a gate from Focus with no open session (D4). 90 minutes.
4. Budget warning per agent, with Stop (D5). 60 minutes.

Out of scope: a server-held queue; auto-stop; pushing outside the owner's request.

## Done when (each slice)

1. Each change has a test red first; the cockpit suite green against its baseline (1017 tests at ae7ba84, the known `message.test.mjs` timing test aside).
2. The served crawl at 1440 and 390 px: no console error, no sideways scroll, the new screen in it.
3. One review round with no Critical or High left open.
4. Committed and pushed (the owner asked for the push), only this plan's files.

## Coordination

- engineering-os-5e (plan 048) works in `ui/flowboard.js` and the CSS; slice 1 stays out of its files (told 2026-11-11). Slice 2 touches the board: coordinate first.

## Log

- 2026-11-11: plan written from the owner's yes; slice 1 started.
- 2026-11-11, slice 1 built: `ui/agents.js` (rows, summary, filters, picks, bulk reach and action), `views/agents.js`, `#/agents` (`routes.js`), Sessions opens on Agents (`sections.js`), `main.js` ACTIONS agentFilter, agentPick, agentsBulk (after a confirm) and a redraw when a driven agent changes state. Red run recorded before the code (the module and the route missing).
- 2026-11-11, review 1/5 (independent, read-only): 0 Critical, 1 High, 3 Medium, 4 Low. Fixed with tests red first. High: a driven session handed to VS Code (handing, vscode) showed as driven here, with a Stop that fails, and hid its VS Code row. Medium: a job ended long ago hid a live session; a pick or a filter lost the keyboard on redraw; no test rendered the view. Low: the confirm counted agents an interrupt does not reach; a failed pick was dropped; a status region per row; D1's text. Recheck: all confirmed. Left, Low: a single row's Stop that fails is written but not announced to a screen reader.
- 2026-11-11, suite: 1056 tests, 1054 pass, 1 fail (the known `message.test.mjs` timing test, not this plan's), 1 skipped. Served over the real Vault, every route at 1440 and 390 px with `#/agents` added: 60 of 60, no console error, no sideways scroll; Agents shows the real fleet (15 agents: 2 wait for you, 9 with a signal, 1 working).
- 2026-11-11, slice 1 committed (d2eb025) and pushed to the private origin; the push also carried the commits other sessions had on main (047, 048, 045 slice 2, card tooltips), and they were told. Slice 2 waits for the owner's yes and, since it touches the board, for engineering-os-5e.
