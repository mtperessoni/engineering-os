# Cockpit: map for changing the code

Load this when you change anything under `tools/cockpit/`. What the cockpit must do is in the PRD, [changes/010-orchestrator-cockpit/prd.md](../../changes/010-orchestrator-cockpit/prd.md) (requirement IDs `CKP-…`); this file says where the code for it lives and which pattern to copy. Why the code is laid out this way: [plan 014](../../changes/014-cockpit-maintainability/plan.md).

## Files

Server side (Node ≥ 24, standard library only):

| File | Owns |
|---|---|
| `contract.mjs` | the shape of the snapshot and its records (JSDoc types only); `contract.test.mjs` fails when a built field is not documented |
| `model.mjs` | `buildSnapshot`: assembles the snapshot from the modules below; re-exports the read model's public API |
| `sources/read.mjs` | the parse cache (once per mtime and size), folder listings, coercion of store values (`num`, `str`, `arr`, `isoOf`) |
| `sources/vault.mjs`, `registry.mjs`, `runs.mjs`, `transcripts.mjs`, `core.mjs` | one store each: subject folders and digests, the live session registry, run folders, session transcripts, Core's playbook phases and plan titles |
| `records.mjs` | the session record (`sessionRecord`), what ran in it, worked or only mentioned, the VS Code links |
| `alerts.mjs`, `limits.mjs` | the alerts (`alertsOf`) and every threshold (`LIMITS`, `CONTEXT_WINDOW`) |
| `prices.mjs` | the dated list prices per model, and one message's estimated cost (`messageCost`) |
| `analytics.mjs`, `progress.mjs`, `transcript.mjs`, `audit.mjs`, `eos-usage.mjs` | cost and reasons (`ANALYTICS`), a task's progress (plan 013), a session's audit and token use (plan 010) |
| `serve.mjs` | `127.0.0.1` server: the API, the events stream, the page's files (`pageFile`), the write guard (`writeRefusal`) |
| `control.mjs` | continuing an ended session (plan 017): `claude -r <id> -p` hidden in its folder, jobs in memory, stopped by PID tree; `findClaude` (the VS Code extension's bundled binary before PATH, plan 038) |
| `drive.mjs` | the sessions the cockpit drives (plan 038, CKP-SES-07): one `claude -p` with streaming input per session, start, send, interrupt, stop, take over (stdin closed, then `vscode.mjs` `resume`), hand back (`-r`), with no Claude login check (R-ACCT-01: account-guard, which must be a hook of the profile the cockpit runs under, judges the tools of the driven session); routes `/api/drive*` in `serve.mjs`; page `web/js/ui/drive.js`, inside the reply card and Now's "Driven from here" |
| `orca.mjs`, `follow.mjs` | follow a session in Orca (plan 063 S2b): `POST /api/drive/orca` asks Orca's CLI for a tab in the session's workspace, without the focus, that runs `follow.mjs`, which prints the session from `/api/live` and ends with the cockpit's run, when the cockpit is gone, or after 30 quiet minutes; read-only, so the cockpit stays the session's only writer; `/api/launch` says whether Orca is on the machine |
| `live.mjs` | the Live tab's reader (plan 038, CKP-SES-08): what a session said after a byte offset, from Claude's own transcript, as items (you, text, tool, result, interrupted); route `/api/live` in `serve.mjs`; page `web/js/views/live.js` and `web/js/ui/live.js` (the feed in memory, at most 200 items, polling only the session on screen) |
| `playbooks.mjs` | what each playbook cost and where (plan 033): every message of a surely linked session goes to one run by time, so a session on several runs never counts twice; served at `/api/playbooks`, kept 60 s; page `web/js/ui/playbooks.js` (`#/runs`) |
| `consumers.mjs` | what ran and what consumes, ours or not (CKP-ANA-14, 15): every new token to one owner (skill, playbook or none), a subagent to what launched it; `consumersOf` over a range, at `/api/consumers`; `ticketFlowOf` in time for one ticket, at `/api/ticket-flow`; both kept 60 s; pages `web/js/ui/consumers.js` (Insights) and `web/js/ui/flow.js` (a ticket, an opened run), over `shared/flow.mjs`, the axis that squeezes long pauses, and `web/js/charts/sankey.js` |
| `hours.mjs` | new tokens hour by hour, today and yesterday (plan 033), from each message's own time, so a session across midnight splits; served at `/api/hours`, kept 60 s; page `web/js/ui/hours.js` (Insights) |
| `sources/crons.mjs` | each project's scheduled jobs (plan 021): the `\Claude Crons\` tasks from `tools/cron/cron.mjs`, their job files and run records; served read-only at `/api/crons`, kept 30 s; page `web/js/views/crons.js` (`#/crons`); `lastCronRuns`, each job's newest run record from the registered repositories' own folders, never the Task Scheduler, feeds `ALR-CRON` (plan 044) |
| `tracker-refresh.mjs` | each tracker's list kept fresh (plan 032): `/api/tracker` answers from the files and starts `tools/tracker-sync/sync.mjs` hidden when a list is older than 15 minutes, one at a time, with a timeout, stopped with the server; `POST /api/tracker/refresh` is the board's Refresh button |
| `pr-refresh.mjs` | each task's PRs kept fresh while a page is open (owner, 2026-11-11): a snapshot rebuild with a page connected and a project registered starts `tools/pr-sync/sync.mjs --every 15` hidden, at most once per 15 minutes, one at a time, with a timeout, stopped with the server; the tool's own mark shares the 15 minutes with the SessionStart hook, so a PR merged while no session started still reaches Done |
| `vscode.mjs` | one click to a live session's tab (plan 018): the VS Code window holding its folder, from `storage.json`; `code <window>` then `code --open-url`, hidden, no shell |
| `bridges.mjs`, `vscode-bridge/` | the cockpit inside VS Code (plan 025): `install.mjs` writes a stub extension that loads `bridge.mjs` from Core and follows its changes; each window serves `127.0.0.1` with a token and registers in `~/.claude/cockpit/bridges`; `bridges.mjs` finds a session's window and puts the text in its chat tab's box (`/api/compose`) or opens a new tab (`/api/launch`). The owner presses Enter in VS Code: the chat tab takes no outside send |
| `../run-log/flow-yaml.mjs` | the reader of the run log's YAML, beside its writer |

Shared by the server and the page (pure): `shared/tasks.mjs` (each project's source of truth joined to its work, plan 032), `shared/columns.mjs` (v2's board: the tracker board's columns with their tasks, "Other", the columns after review folded into Later, the sprint views and a card's kind, plan 063), `shared/play.mjs` (what a v2 play runs: a subtask through its story, the scope, the repository a task type maps to, the prompt, the agent at work on each ticket, plan 063), `shared/review.mjs` (v2's review signals, plan 063 S3: a task's PRs from its folder and `open_prs`, the one that asks Resolve, the review requests, the PR links a play may carry), `shared/connect.mjs` (where a project's tracker reads, its key names, and the steps left to connect it), `shared/filters.mjs` (each project's filters: the facets and saved filters its tracker file declares, and whether a card passes its own project's picks), `shared/ownership.mjs` (whose work a card is, plan 043: your mark, then the source of truth: your tracker list, the tracker's `cited` answer, the PR's author from the code host; then a review skill in its sessions; else Local; and the board-wide Responsible and Role filter), `shared/launch.mjs` (the text a new session gets, `/<playbook> <target> - <prompt>`, and the folders and playbooks a card's start dialog offers), `shared/time.mjs`, `format.mjs`, `vocab.mjs` (every word and state rule), `orchestrate.mjs` (open sessions by topic, plan 016; its "Recent only" filter and resolve marks), `inbox.mjs` (what waits for the owner, plan 023: Answer, Review, Working; the one count of the rail, Now's header, Now's default sections and the tab title; served at `/api/inbox`), `topics.mjs` (the threshold of "Recent only", from `LIMITS`; the topic key of a task's resolve mark), `stages.mjs` (a task's stage, plan 015; its state, plan 028), `settle.mjs` (when a task leaves the boards for History, owner 2026-11-11: quiet for 4 days, or done and quiet for 2; an agent at work and an open PR stay; the one place of both cutoffs), `reply.mjs` (where an answer to a session goes, plan 017), `delivery.mjs` (a subject's delivery pipeline, plan 037: seven fixed stations, where it is, who holds it, each return a failed gate made; the snapshot's `row.delivery`), `delivery-health.mjs` (the Pipeline page's Health tab: time at each station, returns by gate, the age of work in progress, done per week).

The page (`web/`, plain ES modules, no build):

| File | Owns |
|---|---|
| `index.html`, `css/tokens.css`, `css/base.css`, `css/components.css`, `css/queue.css`, `css/runs.css`, `css/tasklist.css`, `css/flowboard.css`, `css/ticket.css`, `css/overview.css`, `css/pipelines.css`, `css/flow.css`, `css/kit.css` | the shell; colour and size tokens; layout; every component, then the utilities; Now's rows, its queue head and the focus mode (plan 026); the playbook runs (plan 026); the board of tasks (plan 028); the flow board and the criteria of a ticket's page (plan 032); the ticket page; its head, four columns and a PR's history (CKP-TKT-01, 10); the pipelines (CKP-TKT-09); what ran and what consumes (CKP-ANA-14, 15); and the vendored kit on the cockpit's tokens (plan 030) |
| `vendor/webawesome@3.14.0/` | the one vendored kit (CKP-PRIN-05's exception): dropdown, dropdown item and tooltip, with their imports, license and `SHA256SUMS`, checked by `vendor.test.mjs`. Never edit these files; updating the kit is a delivery of its own |
| `js/main.js` | the only DOM shell: loads the snapshot, follows the live stream, renders, owns every event (`ACTIONS`) |
| `js/routes.js` | `ROUTES`: the first segment of the hash → its view |
| `js/views/*.js` | one screen each, a pure function returning markup; `views/rail.js`, the rail's four sections and the tabs of a section on top of its views (plan 044); `views/agents.js`, `#/agents`, every agent on one screen, with its rows, filters and bulk interrupt or stop in `ui/agents.js` (plan 049) |
| `js/ui/*.js`, `js/charts/*.js` | the blocks views are made of (`card`, `kpi`, `pill`, `link`, `pageOf`, `reveal`, `tipAttr`, …; `ui/taskboard.js`, the board of Work and of a project's page, and `ui/tasklist.js`, what a task says and the board's filters, plan 028; `ui/launch.js`, the state of Start work (`#/new`, `views/new.js`: the short box of plan 029 and the playbook form, plan 044); `ui/startdialog.js`, the dialog a card's play or a drag into In progress opens: the playbook, the folder and the prompt; `ui/taskfilters.js`, the boards' Filters, one group per project, its picks kept per project in this browser; `ui/ownership.js`, whose work each card is (plan 043): the chip on a card, its menu to mark it (`POST /api/owner`, `owner-mark.mjs`, into the task's `owner.yaml`), and the board-wide Responsible and Role group, its picks kept in this browser; `ui/move.js`, your move on a ticket, and `ui/story.js`, its story, plan 030; `ui/flowboard.js`, the board in the order of the work, and `ui/answers.js`, what a ticket asked and has left, its time axis and criteria, plan 032; `ui/overview.js`, the type and three columns of a ticket's page, and `ui/prstory.js`, a PR's history, over `shared/ticket-status.mjs` and `shared/pr-story.mjs`; `ui/pipelines.js`, a playbook run as a pipeline (Playbooks' Runs tab, `#/playbook-runs`), over `shared/pipeline.mjs`; `ui/track.js`, a ticket's delivery pipeline (plan 037): its three tags, its track with the returns and the station a click opens, its stations on one clock (the ticket's Timeline tab), and the seven dots of a card, over `shared/delivery.mjs`, also drawn by `views/pipeline.js`, `#/pipeline`: every ticket by station, its Lines and its Health, and on Work's cards) and the inline SVG charts |
| `v2/index.html`, `v2/main.js`, `v2/board.js`, `v2/play.js`, `v2/live.js`, `v2/ticket.js`, `css/v2.css` | the v2 page at `/v2` ([plan 063](../../changes/063-cockpit-v2/plan.md)), beside v1 until its slice 5: its own shell (`main.js`, the only DOM code: snapshot, live stream, `/api/tracker` every 5 minutes, Refresh, `/api/drive` polled, the live feed, the events) and pure views: `board.js` (the project picker, the source's state, the sprint switch, the tracker board's own columns over `shared/columns.mjs`, the Later fold, each card's kind and its play or its agent, the agents strip), `play.js` (the play dialog: a story with its subtasks in scope, the repository from `launch`, the extra context, the prompt it will send, over `shared/play.mjs`) and `live.js` (the running agent's conversation from `/api/live`, with answer, interrupt, stop and take over through `/api/drive/*`); it reuses `js/html.js` and `css/tokens.css`, nothing else of v1. A play posts `ticket`, `scope` and `context` to `/api/drive/start`, which accepts the project's registered folders (`launch.repos`) besides the VS Code windows' and builds the prompt itself (`playPrompt`); Resolve and Review add `pr`, a link the snapshot lists (S3). `ticket.js` is the ticket page at `#<project>/t/<key>` (S4): the tracker's facts, the PR, the card's action, and every run from `/api/v2/ticket` (`ticket-runs.mjs`: phases, result, time, active against waiting, tokens, cost, review rounds, failed gates, returns, and their totals) |
| `js/derive.js`, `js/clock.js`, `js/state.js`, `js/api.js`, `js/html.js`, `js/search.js`, `js/sections.js` | page rules in words, times relative to now, UI state, detail fetchers, `html````, where the top bar's search goes (null when nothing matches, plan 044), the four sections and the views each holds (Inbox, Work, Sessions, Insights, plan 044) |

The URL space mirrors this folder: `/web/<path>` and `/shared/<path>` serve page files (never a test), so `../../shared/format.mjs` resolves the same in the browser and in `node:test`.

## Rules

1. Read-only and local (CKP-PRIN-01, 03), except continuing an ended session (plan 017) and handing the owner's text to a VS Code chat tab, which the owner sends (plan 025, CKP-SES-06): a POST that `writeRefusal` lets through (same origin, the start token, JSON); no dependency and no build step (CKP-PRIN-05).
2. One home per rule: a word or a state rule in `shared/vocab.mjs`, a number or time format in `shared/format.mjs` and `shared/time.mjs`, a threshold in `limits.mjs` (or `ANALYTICS`). Never a second copy.
3. Markup only through `html``…``: every value is escaped unless it is markup itself; attributes in double quotes; a list renders item by item (no `.join('')`, no `+=` of markup; a separator between pieces of markup is `join(list, sep)` from `html.js`). Text stays a plain template string (a sentence, a tooltip line, a label joined with `' · '`): tagging text as `html`` ` and then joining or concatenating it escapes it twice. `raw()` only for a constant of the page.
4. A view is a pure function of the snapshot and the UI state; it imports `ui/`, `charts/`, `derive.js`, `shared/`, never another view and never `main.js`. Only `main.js` touches the DOM.
5. A decision about the data (a state, a lane, an outcome) is computed in the model or a pure shared module, with a test; the page turns it into words and markup.
6. A component's class carries the component's name; no inline style except a computed width, position or colour.
7. Tests first, offline, with a per-test timeout (R-TEST-01). A new pure module starts with `// @ts-check` (the server modules cannot: Node's type declarations would be a dependency).
8. Comments say what and why. History goes to the plan's log.

## Recipes

**Add a field from a store to the page.** Read it in the source module that owns that store and coerce it (`sources/read.mjs`); put it on its record (`records.mjs` for a session, `sources/runs.mjs` `readRun` for a run, `buildSnapshot` for a subject); document it in `contract.mjs` (`contract.test.mjs` fails until you do). Heavy or private: keep it out of `lite()` in `serve.mjs` and serve it from `/api/session` or `/api/run`. Test it in `model.test.mjs` over `test/fixture.mjs`.

**Add a word**: a status, kind, playbook, tool phrase or text file type. One entry in `shared/vocab.mjs`.

**Add an alert.** A threshold in `limits.mjs` and a rule in `alertsOf` (`alerts.mjs`) yielding `{id: 'ALR-…', severity, title, project, subject, run|session, since}` with a sentence for the owner; the id in `Alert` in `contract.mjs`; a test in `model.test.mjs`.

**Add an analytics reason.** A threshold in `ANALYTICS` and a rule in `sessionDrivers` (or the task rows of `analyticsOf`) with the number behind it as `evidence`; its words in `ANA_DRIVERS` (`web/js/views/analytics.js`); a test in `analytics.test.mjs`.

**Add a card to a view.** A function in the `ui/` file of its subject (or a new `ui/<subject>.js`) that returns `html``…`` from its arguments, built from `card()`, `kpi()`, `pill()`, `pageOf()` for paging and `reveal()` for detail on request (CKP-PRIN-06); call it from the view; its CSS in `css/components.css` under the component's name.

**Add a view.** `js/views/<name>.js` exporting `view<Name>(…)`; one entry in `ROUTES` (`js/routes.js`); a tab in its section of `SECTIONS` (`js/sections.js`); its hash in `HASHES` of `js/render.test.mjs`.

**Add a button or a filter.** A `data-<name>` attribute in the markup and one entry in `ACTIONS` (`js/main.js`) that changes `S` (`js/state.js`) and returns true to render again.

## Check a change

```
node --test "tools/cockpit/**/*.test.mjs" "tools/run-log/*.test.mjs"
node tools/cockpit/serve.mjs --port 4317     # an agent runs it hidden (R-OPS-03) and stops it by PID tree (R-OPS-01): taskkill /PID <pid> /T /F, so the claude processes of its jobs stop too
```

`web/js/render.test.mjs` renders every route over the fixture with store texts that carry markup: a failure there is a value that became markup, markup escaped twice, or a tag with two `class` attributes. Then look at the changed screen at 1440 px and 390 px, light and dark: no horizontal scroll, no console error.

With a headless browser (`PLAYWRIGHT_CORE`, `CHROME_BIN`; default: the npx cache and ms-playwright), outside the unit suite:

```
node --test tools/cockpit/dev/layout.e2e.mjs tools/cockpit/dev/compose.e2e.mjs   # the layout check on the fixture; the page to the bridge over a fake vscode
node tools/cockpit/dev/layout-check.mjs --base http://127.0.0.1:4317/            # every route on real data
node tools/cockpit/dev/ticket.e2e.mjs --ticket a/ABC-1                           # the ticket page: its tags and track on the first screen, a station's drawer, the Timeline tab, CSP, the kit's menu by keyboard and across a redraw
node tools/cockpit/dev/live-check.mjs                                            # the real window: opens a chat tab and waits for the owner's two Enter presses
```
