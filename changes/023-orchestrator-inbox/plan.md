# Plan 023: the cockpit as the orchestrator's inbox

Status: slices 1–5 done (2026-11-08); slices 6 and 7 in progress in the same session (the owner overrode D7: "implemente tudo e me retorne ele pronto").
Size: L (seven slices across the cockpit, the harness's registry, and later the playbooks' run contract). Owner yes: 2026-11-08, "Sim, pode seguir" on the decision sheet for this plan and slice 1; finished turns go to Review, not to "needs you"; harness integration "as you judge fit, without many hooks and without rigidity: things must be connected and the operator must operate from the cockpit".

## Why

The cockpit became the owner's main interface for many parallel Claude Code sessions (13 live on 2026-11-08). An audit of every screen (1440 and 390 px, light and dark, Details on and off) and a walk-through as an orchestrator found, confirmed unless marked:

- **No single "needs you".** The rail counted waiting runs plus sessions that wait (`views/rail.js`), Now's header counted every need light including finished turns (`shared/orchestrate.mjs` NEEDS), and a topic's pill counted the same as the header. On 2026-11-08 the rail said 4, the header 10 (2 questions, 1 decision, 7 finished turns).
- **A session stopped on a prompt was invisible.** The registry (`~/.claude/sessions/<pid>.json`) says `status: waiting` while a session waits on a prompt in its tab (probable: a permission or a question); `model.mjs` folded it into `idle`, so it showed as a finished turn or nothing.
- **Answering costs about 8 actions and 2 app switches** (find, open, read, type, copy and open VS Code, paste, Enter, back, mark seen).
- **Visual drift:** 18 font sizes, 13 radii, 10 weights; `--muted` text at 3.50:1 on the light surface (below WCAG AA 4.5:1); amber used for eight meanings; up to seven coloured signals on one board card; five progress views on the ticket page; three screens (Now, Topics, Work) over the same sessions.

What the harness offers (Claude Code docs, checked 2026-11-08): the registry's live `idle|busy|waiting` status and `messagingSocketPath`; `http` hooks on 33 events; mods (a pane beside the chat, a band, toasts, status, `/commands`; in VS Code only status and toasts); the VS Code link `open?session=&prompt=` (fills, never sends); local session messaging (`SendMessage`); status line, channels (research preview), Remote Control (not a local API), OpenTelemetry.

## Design

The cockpit is an inbox: every item shows one state, one sentence and one action.

| Layer | What | Rule |
|---|---|---|
| Inbox | `shared/inbox.mjs`: Answer (a prompt in its tab, a question, a decision, a run at a gate), Review (a result to check, a finished turn), Working. Derived from `orchestrate()`, served at `GET /api/inbox`, and the only source of the rail badge, Now's header and the tab title | One definition; the page subtracts the browser's own seen and resolve marks, the API cannot see them |
| Signal | The registry already changes status live; the server watches its folder before any hook is added | No hook unless watching the registry proves too slow or blind (owner: no rigidity, few hooks) |
| Answer | The owner's act stays the owner's: the cockpit fills the session's tab (VS Code link) and the owner presses Enter. A message from another session carries no owner authority, so an approval never travels by `SendMessage` | Approvals: owner's Enter only |
| Contract | A playbook gate writes a structured `ask` (kind, question, options, recommended, gate) so the cockpit shows buttons instead of parsing prose | One field in the run contract, not a new store |

## Slices

| # | Slice | Size | Done when |
|---|---|---|---|
| 1 | **A trustworthy inbox**: the registry's `waiting` becomes `on_prompt` and the light `waiting`; `shared/inbox.mjs`; `GET /api/inbox`; the rail, Now's header and the tab title count Answer only | M | a `waiting` registry entry lands in Answer (model test); `/api/inbox` answers (serve test); rail, header and inbox agree (render test); suite green, screens checked |
| 2 | **Visual foundation**: type, space, radius and weight tokens; `--muted` at AA; three button variants; the layout bugs of the audit; a test that refuses a px value outside the tokens | M | the tokens test is green; `--muted` ≥ 4.5:1 on the light surface (computed); screens at 1440/390, light/dark, no horizontal scroll |
| 3 | **Now as the inbox**: Answer, Review, Working sections in that order; one primary action per item; "Mark all as seen" for Review; replaces "By state" and makes `sessionWaits` one rule with the inbox | M | every session is in one section only; the sections' counts equal `/api/inbox` (render test) |
| 4 | **Live signal**: watch the registry folder and push a new snapshot on change; an `http` hook only for what the registry cannot say | S | a registry file change yields an event within 2 s (serve test) |
| 5 | **Answer in two actions**: option buttons for a sheet and a reply box on the Now item, the session's tab filled, Enter by the owner; a spike of `SendMessage` for nudges, written as a note only | M | a click yields the "1A 2B" text and the right `open?session=&prompt=` link (test) |
| 6 | **The `ask` contract** in the run contract and the playbooks' gates; the cockpit reads it before the prose | M | ledger and model tests; playbooks reinstalled without breaking a live run |
| 7 | **Ticket, session and navigation**: banner and choices together; one progress view by default; Topics as a grouping of Work, Tokens inside Analytics; the PRD updated | M | old routes redirect (route test); screens |

A mod (status and toasts inside each session) is optional after slice 5: the owner operates from the cockpit.

## Decisions

- D1 (owner, 2026-11-08): a finished turn without a question is Review, not "needs you".
- D2 (owner, 2026-11-08): harness integration with as few hooks as possible; the registry first.
- D3: approvals are never relayed by another session; the owner presses Enter in the session's tab.
- D4 (owner, 2026-11-08): slices 2–7 approved on one sheet, run in order without a new yes between slices; a progress report at each slice end; stop only when a test fails the same way twice, a review round gets worse, or something needs the owner's decision. One commit and one review per slice.
- D5 (owner, 2026-11-08): slice 6 goes ahead, but before its commit check `ListAgents` and the open runs: a live run of a touched playbook stops the slice and the owner is asked (a commit reinstalls every playbook into `~/.claude/skills`).
- D6 (owner, 2026-11-08): slice 7 merges screens: the rail becomes Now, Work (Topics is a grouping of Work), Alerts, Insights (Tokens and Analytics), Crons; old routes redirect; the PRD is updated.
- D7 (owner, 2026-11-08): each slice runs in a fresh session from the Handoff below (R-CTX-01).

## Handoff (2026-11-08, after slice 1)

Start a fresh session in `C:\Projects\engineering-os` with: "Continue o plano 023 (changes/023-orchestrator-inbox/plan.md), a partir da entrega 2. Já aprovado." The yes for slices 2–7 is D4 to D6; write each slice's sheet into the session (it is shown, not waited on) and go.

- **Done:** slice 1 (2351b9d). Baseline after it: `node --test "tools/cockpit/**/*.test.mjs" "tools/run-log/*.test.mjs"`, 297 tests, 296 pass, 1 skipped, 0 fail.
- **Next step:** slice 2. Read `tools/cockpit/README.md` (rules and recipes) first, then `web/css/tokens.css`, `base.css`, `components.css`. Measured drift: 18 font sizes, 13 radii, 10 weights, `--muted` #898781 = 3.50:1 on #fcfcfb. Layout bugs to fix: rail project rows (truncated name next to a badge repeating it, letter keys, rows of different heights); "just now· 30 sessions" spacing (Topics); a session id breaking mid-word; "Open in VS Code" leaving its column when "Seen" is absent; a board card's title cut while its project sits alone right-aligned; alert titles cut to one line, "H"/"M" badges unexplained; Crons printing a raw "HTTP 404"; on 390 px the Work filters take half the screen and the top bar's switch and live dot have no label; dark "your move" pill low contrast.
- **Order after 2:** 3 (uses the inbox: `shared/inbox.mjs`, `nowInbox()` in `web/js/derive.js`), 4 (`serve.mjs` publish, `sources/registry.mjs`), 5 (`shared/reply.mjs` `quickAnswers`, `web/js/ui/reply.js`), 6 (`tools/run-state/ledger.mjs`, the run contract, playbooks' gates; D5), 7 (`web/js/routes.js`, `views/rail.js`, `views/ticket.js`, PRD §6; D6).
- **Check each slice:** the suite to a file; a hidden own server (`node tools/cockpit/serve.mjs --port 4318`, stopped by PID tree); screens through the headless browser in the memory note "headless-browser-check" (1440 and 390 px, light and dark: no horizontal scroll, no console error). The owner's server on 4317 predates slice 1: never stop it.
- **Cautions:** other sessions share this tree (memory "concurrent-sessions-shared-tree"): stage only your own paths, the index empty first; `docs/prd/ticket-tester/` holds another session's uncommitted work. The shell's output proxy mangles `grep` output: use the Grep tool.
- **Open decisions:** none for slices 2–7. After slice 5: whether a mod (status and toasts inside each session) is still wanted.

## Log

- 2026-11-08: plan written; slice 1 started. Baseline: `node --test "tools/cockpit/**/*.test.mjs" "tools/run-log/*.test.mjs"`, 289 tests, 288 pass, 1 skipped, 0 fail.
- 2026-11-08, slice 1 done: `on_prompt` from the registry's `waiting` (model, records, contract; `asksOwner` counts it); the light `waiting` and the sets ANSWER and REVIEW (`shared/orchestrate.mjs`); `shared/inbox.mjs` (`inboxOf`, `inboxJson`); `GET /api/inbox` (`?all=1` for everything); the rail badge, Now's header ("N to answer · M to review"), a topic's pill and the tab title count Answer through `nowInbox()`. Suite: 297 tests, 296 pass, 1 skipped, 0 fail. Checked on a hidden server on port 4318 over the real stores: `/api/inbox` 2 to answer, 7 to review, 2 working; rail, header and tab title all 2 (before: rail 4, header 10); no horizontal scroll and no console error on Now (1440 and 390 px, light and dark), compact, Work, Topics, project. No session was on a prompt during the check, so the `waiting` words are proven by the render test only. Review 1/5: no Critical or High; three Lows fixed (a resolved topic's gate left the count, `taskOutcome` counted `on_prompt`, `/api/inbox` carries `error` and `model.now`).
- Left for slice 3 (review Mediums, probable): Now "By state" still lists waiting runs and sessions by the old rule (a gated session shows twice, seen marks ignored); `sessionWaits` stays a second definition (a run in `WAITING_RUN` without a `waiting` object, and a partial outcome, wait there but are Review in the inbox). Slice 3 replaces both with the inbox.
- 2026-11-08, slice 2 done (bc28c06): type, radius, weight and space tokens; `--muted` and `--ink-2` at AA on every surface in both themes (`web/css/css-scale.test.mjs` refuses a value outside the tokens); three button variants; the audit's layout bugs; a worded 404 (`api.js` `httpError`). Review 1/5: no Critical or High; two Mediums and a Low fixed in 178e1c7 (board card heads wrap, command and commit titles unclamped, a long terminal name ellipsized). Left (Low): the scale test reads the dark tokens from `[data-theme="dark"]` only, not from the `prefers-color-scheme` block (identical today).
- 2026-11-08, slice 4 done (884cb40): `serve.mjs` watches the registry folder (`fs.watch`, 300 ms debounce) and pushes a new snapshot; the timer stays as the fallback. No hook (D2).
- 2026-11-08, slice 3 done (b3b2963): Now opens on To answer, To review, Working from `inboxOf`; one primary action per line (Answer, Answer in its tab, Open the sheet); Mark all as seen; "By state" removed; `lightOf` honours the model's `waits`. Review 1/5 over slices 3 and 4: no Critical or High; fixed with slice 5: seen and asleep sessions folded apart with Unmark (every open session has a place), Seen offered only on lines to review in the inbox, a closing note holds against a sibling's partial slice, a gate line keeps its focus (`data-row`), Enter runs a line's primary action. Left (Low): the registry watcher does not re-arm when `~/.claude/sessions` is created after the server starts (the timer still refreshes).
- 2026-11-08, slice 5: a line to answer of a session open in VS Code opens its reply in place: one button per lettered choice of its sheet (`shared/reply.mjs` `sheetChoices`, the picks as "1A 2B" by `sheetAnswer`), the box, Copy and open in VS Code; the owner pastes and presses Enter (D3). `SendMessage` spike, note only: a local session accepts a message from another session through its `messagingSocketPath`; the message arrives as another agent's words, with no owner authority, so it fits a nudge ("status?", "continue the slice you stopped") and never an approval, a permission or an answer to a sheet. Not built: the cockpit has no session of its own to send from, and a nudge the owner types in the tab costs the same two actions. Revisit if the owner asks for bulk nudges.
- 2026-11-08, slice 6: a waiting `gate` line may carry `ask` (kind, question, items with lettered choices and the recommended one); `tools/run-state/ledger.mjs` refuses it on another result or in a wrong shape (`askErrors`); the cockpit keeps it only when that check passes (`sources/runs.mjs`, `Waiting.ask`) and shows its decisions before the prose (`shared/reply.mjs` `decisionsOf`, the gate line's question, ★ on the recommended choice). Review 1/5 of slice 5 fixed here: a pick keeps the owner's typed text (`withPicks`), picks hold for the turn they were made on, no focus jump after a pick (it could swallow the next click), a repeated letter counts once. Left (Low, plan 016 behaviour): Seen on a line to answer in the By topic view still hides it from the count. D5 check at 02:37: a ticket-tester run of another project was live (its session busy on the final sheet), so the contract text in `playbooks/_shared/run-contract.md` (the `gate` row) is written but not committed: a commit under `playbooks/` reinstalls every skill. Waits for the owner.
- Signal: the registry is enough so far; no hook added (D2). The owner's running server (started 2026-11-07 23:54) predates plan 021, hence Crons' 404: restart it to get slice 1 and Crons.
