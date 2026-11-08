# Plan 023: the cockpit as the orchestrator's inbox

Status: slice 1 done (2026-11-08). Next: slice 2 (visual foundation), on the owner's yes.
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
| 2 | **Visual foundation**: type, space, radius and weight tokens; `--muted` at AA; three button variants; the layout bugs of the audit; a test that refuses a px value outside the tokens | M | |
| 3 | **Now as the inbox**: Answer, Review, Working sections in that order; one primary action per item; "Mark all as seen" for Review | M | |
| 4 | **Live signal**: watch the registry folder and push a new snapshot on change; an `http` hook only for what the registry cannot say | S–M | |
| 5 | **Answer in two actions**: option buttons for a sheet, the session's tab filled, Enter by the owner; a spike of `SendMessage` for nudges that are not approvals | M | |
| 6 | **The `ask` contract** in the run contract and the playbooks' gates | M | |
| 7 | **Ticket, session and navigation**: banner and choices together; one progress view by default; Topics as a grouping of Work, Tokens inside Analytics (PRD change) | M | |

A mod (status and toasts inside each session) is optional after slice 5: the owner operates from the cockpit.

## Decisions

- D1 (owner, 2026-11-08): a finished turn without a question is Review, not "needs you".
- D2 (owner, 2026-11-08): harness integration with as few hooks as possible; the registry first.
- D3: approvals are never relayed by another session; the owner presses Enter in the session's tab.

## Log

- 2026-11-08: plan written; slice 1 started. Baseline: `node --test "tools/cockpit/**/*.test.mjs" "tools/run-log/*.test.mjs"`, 289 tests, 288 pass, 1 skipped, 0 fail.
- 2026-11-08, slice 1 done: `on_prompt` from the registry's `waiting` (model, records, contract; `asksOwner` counts it); the light `waiting` and the sets ANSWER and REVIEW (`shared/orchestrate.mjs`); `shared/inbox.mjs` (`inboxOf`, `inboxJson`); `GET /api/inbox` (`?all=1` for everything); the rail badge, Now's header ("N to answer · M to review"), a topic's pill and the tab title count Answer through `nowInbox()`. Suite: 297 tests, 296 pass, 1 skipped, 0 fail. Checked on a hidden server on port 4318 over the real stores: `/api/inbox` 2 to answer, 7 to review, 2 working; rail, header and tab title all 2 (before: rail 4, header 10); no horizontal scroll and no console error on Now (1440 and 390 px, light and dark), compact, Work, Topics, project. No session was on a prompt during the check, so the `waiting` words are proven by the render test only. Review 1/5: no Critical or High; three Lows fixed (a resolved topic's gate left the count, `taskOutcome` counted `on_prompt`, `/api/inbox` carries `error` and `model.now`).
- Left for slice 3 (review Mediums, probable): Now "By state" still lists waiting runs and sessions by the old rule (a gated session shows twice, seen marks ignored); `sessionWaits` stays a second definition (a run in `WAITING_RUN` without a `waiting` object, and a partial outcome, wait there but are Review in the inbox). Slice 3 replaces both with the inbox.
- Signal: the registry is enough so far; no hook added (D2). The owner's running server (started 2026-11-07 23:54) predates plan 021, hence Crons' 404: restart it to get slice 1 and Crons.
