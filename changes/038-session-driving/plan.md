# Plan 038: the cockpit drives Claude sessions

Status: slice 1 in progress. Owner yes: 2026-11-10, "pode implementar" on the decision sheet of this session, with every recommendation taken: slice 1, then stop; only folders whose Claude login is the cockpit's own; the claude.exe bundled with the VS Code extension; denied tools shown, not answered; commits on main. Owner's correction the same day: everything stays in the cockpit (a module or a cockpit page is fine), never a separate project or interface. Size L: four slices. The owner's review of this plan and of the decision sheet is the design review.

## Why

The cockpit can put text in a VS Code chat tab's box, and the owner presses Enter there (plan 025), or continue an ended session once with `claude -r <id> -p` (plan 017). It cannot start work and follow it, steer it, stop it, or hand it to VS Code and back. The owner wants the cockpit to be the operator's one place: start agents from it, watch them work, and follow them in VS Code when needed.

The research of 2026-11-10 (Paperclip, Cezar, Vibe Kanban, Conductor, Emdash, Claude Code's own background sessions) found no tool that follows a session in VS Code while it runs. They all run Claude headless (`stream-json`) and offer "open in terminal" after. The Claude Code docs say a session open in two places mixes its messages, and the VS Code extension lists and resumes sessions that `-p` started in the same folder. So a session has one writer at a time, and the cockpit passes a baton.

## Facts the design rests on (confirmed by a spike, 2026-11-10, claude 2.1.322)

- `claude -p --input-format stream-json --output-format stream-json --verbose --session-id <uuid>` takes user messages on stdin, one JSON line each, for as long as stdin stays open; every turn ends with a `result` event, whose `total_cost_usd` is the session's running total.
- A `control_request` with `{subtype: "interrupt"}` stops the turn: a `control_response` of success, then a `result` with `subtype: error_during_execution` and `is_error: true`. That result is an interrupt, not a failure.
- Closing stdin ends the process with code 0 after the turn. The transcript is in `~/.claude/projects/<folder>/<id>.jsonl`, with `entrypoint: sdk-cli`.
- While it runs, the process registers in `~/.claude/sessions/<pid>.json`, so the cockpit already reads it as a live session.
- The `claude` on PATH is 2.1.178; the VS Code extension bundles 2.1.322 at `~/.vscode/extensions/anthropic.claude-code-<version>-win32-x64/resources/native-binary/claude.exe`.

## The baton

| State | Who writes | The owner can |
|---|---|---|
| working | the cockpit's process | send a message (queued for the next turn), interrupt, stop |
| idle | nobody, the process waits on stdin | send a message, stop, take over in VS Code |
| in VS Code | the extension's tab | everything there; hand back once its tab is closed |
| stopped, ended, failed | nobody | hand back (the cockpit resumes it with `-r`) |

Take over: only when idle. The cockpit closes stdin, waits for the process to end (stops it by PID after 10 s), then opens `vscode://anthropic.claude-code/open?session=<id>` in the window that holds the folder, which resumes it there. Hand back is refused while the session is live in VS Code.

## Slices

1. **Start, follow, take over, hand back.** `tools/cockpit/drive.mjs` (the driven sessions, in memory), routes under `/api/drive`, the extension's binary first in `findClaude`, an account check against `~/.claude/account-map.json` (R-ACCT-01: a folder whose context has another Claude login is refused), and the controls inside the reply card that Now, Work and the session page already show. New session (`#/new`) gets "Run here". Done when: the items of the sheet below.
2. **Decide with one click.** `--permission-prompts host`: a permission request becomes buttons on the card; a decision sheet's choices answer the driven session directly; a Windows notification when one waits.
3. **Run alone, safely.** A queue with a worktree per task (two at a time, R-AGT-01), a stall alert, a budget that stops the run, a start after the usage limit resets, and the driven sessions kept across a restart of the cockpit.
4. **Deliver.** The worktree's diff on the card: Accept, Send back with notes, Draft PR (only on the owner's click, R-OUT-01).

Out of scope: best of N, triggers from tracker events, access from outside the machine, merging, skipping permissions, retrying checks (the playbooks own them), any change to the playbooks.

## Slice 1 done when

1. Run here on New session, in an engineering-os folder, starts a headless session; its card in Now shows its steps live, and Stop ends it with no process left (checked by PID).
2. Take over in VS Code opens the same session, with its whole history, in the extension's tab; Hand back resumes it from the cockpit; while the tab is live, hand back is refused. Evidence: the live check, with the transcript.
3. The unit tests (offline, fake spawn) of drive, the routes and the card pass; the cockpit suite is green against the baseline; a session the cockpit did not start shows as before.
4. The cockpit PRD allows starting and steering sessions (CKP-PRIN-01, the out of scope list, CKP-SES-07), and this plan is written.

## Log

- 2026-11-10: research, decision sheet, owner yes; spike of the stream-json input, interrupt and stdin close on 2.1.322 (above).
- 2026-11-10, slice 1 built: `drive.mjs`, the `/api/drive*` routes, `findClaude` with the extension's binary, `vscode.mjs` `resume`, `web/js/ui/drive.js` on the reply card and Now's "Driven from here", Run here on New session and Work's Start box, CKP-SES-07 in the PRD. Suite: 860 tests, 859 pass, 0 fail (baseline at 98fbfd2: 830, 829, 0).
- 2026-11-10, live check through a cockpit on port 4399 (confirmed): start in engineering-os answered READY (US$0.15); Send answered TWO; a hand back while it ran was refused (409, "still running"); Stop ended PID 9280 (gone 1.5 s later); hand back resumed it with `-r` as PID 21232 and it answered BACK, its panel keeping the earlier steps (US$0.34 in all); Stop 2 ended 21232. Transcript `c--Projects-engineering-os/adada566-3b0d-4cd4-9475-9e1167ad73c7.jsonl` holds READY, TWO, BACK. The account check refused a folder of a context with another Claude login (R-ACCT-01) and allowed engineering-os. The layout check on real data found 9 issues, all also on the running cockpit (18 there): none on Now, New session or Work; screenshots of the three at 1440 light and 390 dark: no sideways scroll, no console error.
- 2026-11-10, review 1/5 (independent reviewer, read-only): 1 High, 3 Medium, 6 Low. Fixed with tests: a hand back right after a take over waits until the VS Code tab was seen live and closed, or 2 minutes (High); the state follows the CLI's `init` and `result`, not a count of queued messages; /api/continue and the drive refuse each other's sessions; nothing opens in VS Code when a take over ended stopped; a failed kill at the take over timeout keeps the process known; a panel being typed in redraws only when the focus leaves it, never under a click on its own button; every panel of a session redraws. Recheck: the High fixed, no new Critical or High. Left, reported: findClaude's newer binary also serves /api/continue (sessions the cockpit did not start are resumed with it); `drive.mjs` reads the account map and login like `tools/hooks/account-guard.mjs` instead of importing them, because exporting them changes a safety net (R-SAFE-01, the owner's call); if the extension starts its process only at a tab's first message, a hand back after the 2-minute grace while that tab sits open could make two writers (Medium, probable, to settle in the live take over check); a take over between a turn's result and a queued message's init lets that turn run while handing (Low).
- 2026-11-10, slice 1b, the Live tab (owner's ask: the VS Code tab goes stale while the cockpit drives the session, "This conversation is still open somewhere else"). Research (Claude Code docs, confirmed): the extension has no live-follow mode; no documented way lets an outside program post into its tab as the owner (the URI only fills the box; the inbox socket delivers a peer message that never counts as the owner's consent, and its token on Windows lives only inside the session); Remote Control is interactive only. Owner's choice: a cockpit tab with a chat layout, reading Claude's own transcript, no copy kept; transcripts are cleaned by Claude's own `cleanupPeriodDays`, set from 60 to 30 by the owner. A senior UX/UI and a senior product owner (subagents, read-only) wrote the layout and the acceptance items; their recommendations were taken. Built: `live.mjs` and `/api/live` (stateless, from a byte offset, complete lines only), `web/js/views/live.js`, `web/js/ui/live.js`, `web/css/live.css`, the rail entry, Run here landing on Live, Follow live on the drive panel and the session page, the drive panel's composer and header as views (`driveViews`), Ctrl+Enter, CKP-SES-08 and the CKP-NFR-05 exception. Live check on a cockpit on port 4399 (confirmed): Run here's session (PID 27292) answered LIVE-OK; the tab showed the owner's message, a folded group "2 tool calls · Bash ×1 · Read ×1" and the answer; hand back (PID 29080) showed the running group with the call in flight, then BACK-OK; 1440 light and dark and 390: no sideways scroll, no console error; Stop and the server's PID tree left no process. A first read of 256 KB missed the owner's first message (a `-p` transcript holds big harness records): the first read now goes back 4 MB, in 1 MB steps. Review 1/5 (independent, read-only): 1 High (a line over 1 MB kept the reader on the same window forever), 2 Medium (each drive poll redrew the stream; every visited session kept its feed), 5 Low. Fixed with tests: the High (a 22 MB transcript now reads to its end in 26 calls), both Medium, a secret straddling a cut, a failed first read, the "new" pill over a tall composer. Recheck: the High fixed, nothing new Critical or High. Left, Low: an unknown session id rescans the transcript folders at most every 2 s, synchronously; px paddings in `live.css`; a first read whose 4 MB window holds no newline starts mid-line; Ctrl+Enter also sends from Now's panel (intended).
- Not checked live: Take over in VS Code. It brings a VS Code window forward, which a check run by an agent must not do (R-OPS-03); it waits for the owner's click. Its pieces are tested offline (the process released, then `code <window>` and `--open-url`), and the link is the one plan 018 already opens.
