# Plan 025: the cockpit and VS Code in sync, playbooks started from the cockpit, and a clearer layout

Status: approved 2026-11-08 ("siga em frente, teste; enderece tudo de layout"), and narrowed the same day to the simple path ("implemente tudo"): the chat tab stays, the cockpit puts the text in the right session's box, the owner presses Enter. Slices 1, 2 and 5 are this plan's; slice 3 went to plan 026 and slice 4 to plan 028.
Size: L (a VS Code bridge, the server, the page and the install hook). Takes over plan 024's open slices 2–6.

## Why

The owner wants the cockpit and VS Code connected and in step: an operator works either from the cockpit or from VS Code, and each sees what the other did. Today an answer typed in the cockpit for a live VS Code session is only copied, and the owner pastes it (plan 018). A read-only audit on 2026-11-08 (13 routes at 1440 and 390 px, light and dark) also found layout defects and a hard-to-read board. Confirmed unless marked:

- **No way into a live session.** The Claude Code extension's chat tab takes no outside input: none of its 31 commands sends a prompt, and its `open?prompt=` link only fills the box. A headless `claude -p` has no `SendMessage` or `ListAgents` tool, so a relay through peer messages cannot run from the server. The session keys under `~/.claude/sessions` are credentials and stay unread.
- **A terminal can take input, and was dropped.** VS Code's `Terminal.sendText` types into a terminal, but that session is a different UI with its own first-run onboarding and login, and the owner found it too complex. See the log.
- **The chat tab has two ways in (read from the extension 2.1.319).** `claude-vscode.primaryEditor.open(session, prompt)` fills the box of a tab it creates, and on a tab already open it reveals the tab and drops the prompt. `claude-vscode.focus` focuses the input, and VS Code's paste command then reaches it (probable until the live check passes). Neither sends: the owner's Enter does.
- **Layout:** a section heading collides with its list's top border (Now, both widths); separators start a line ("· Ticket test r1"); the Topics accent border shifts its row's content; the session page says "working" and "it finished and waits" at once, and calls a VS Code session "terminal".
- **Groups:** one ticket shows twice on the board when sessions in two projects touched it; the board and the ticket page disagree on a ticket's state; about ten state words, two of them on one card ("asks you", "your move"); 8 to 10 signals per card.
- **Runs:** a ticket's runs are tabs (r1 | r2 | r3); no screen lists runs. Probable: two `pr-feedback` runs are `active` with 0 min, started in the same second.

## Design

**The bridge** (`tools/cockpit/vscode-bridge/`): a VS Code extension with no dependency and no build. Its installed copy is a stub that loads `bridge.mjs` from Core and follows its changes without a window reload, written by the install hook like the playbooks, so it never drifts. Each VS Code window serves `127.0.0.1` on a free port with a random token, and writes `{pid, port, token, folders}` to `~/.claude/cockpit/bridges/<pid>.json`, removed when the window closes. Routes: `GET /health`; `POST /new {prompt}` opens a new chat tab with the prompt in its box; `POST /compose {session, text}` reveals or opens the session's tab, puts the text on the clipboard, focuses the input and pastes. The clipboard keeps the text, as the fallback when the paste misses.

**The server** finds the window that holds a session's folder (the rule of `vscode.mjs`), brings it forward, and relays the owner's text to that window's bridge (`/api/compose`, `/api/launch`). With no bridge there, an answer keeps the copy-and-open path of plan 018, and the page says why.

**The page:** "Send to VS Code" on an answer, and a New session page (`#/new`) that lists Core's playbooks and the connected windows, takes a target and a prompt, and shows the exact text it will put in the new tab. Nothing is sent from the cockpit: the owner presses Enter in VS Code, and the transcript the cockpit already reads shows the turn on both sides.

## Slices

1. **Bridge and answers.** `bridge.mjs` with tests over a fake `vscode`, the install hook, the server relay and the page's send, then `dev/compose.e2e.mjs`. Done when `dev/live-check.mjs` passes with the owner's Enter, the transcript as evidence.
2. **New session.** The form, the playbook list from `playbooks/*/SKILL.md`, the connected windows. Done when a render test, the e2e and the live check open a prefilled tab.
3. **Runs as a timeline.** Moved to plan 026 (session engineering-os-d7): `ui/runs.js`, `views/runs.js`, `#/runs`.
4. **Groups.** Moved to plan 028 (session engineering-os-14): the five states and one ticket one row.
5. **Layout defects and check.** The defects above, and `tools/cockpit/dev/layout-check.mjs` (plan 024 slice 5) that flags heading collisions and orphan separators besides overflow. Done when it fails on today's defects and passes after the fix, at 1440 and 390, light and dark.

## Decisions

- B (2026-11-08): text the owner sends from the cockpit is the owner's input; outward actions stay under R-OUT-01 as typed.
- Simple path (2026-11-08): no terminal, no background session, no send: the owner's Enter in the chat tab sends.
- Out of scope: pressing Enter for the owner; reading Claude's session keys; any dependency or build; the playbooks' state writing.

## Log

- 2026-11-08: plan written; spike started.
- 2026-11-08: the bridge installs, VS Code lists it, and both open windows started it without a reload; `/start` opened the "cockpit-e2e" terminal. The CLI stopped there on its first-run onboarding (theme, then more screens), which the owner never ran because they use the chat tab. The install must say so. The owner is finishing the onboarding.
- 2026-11-08: file split with session engineering-os-d7, whose plan 026 (Now as a queue, a focus mode) the owner approved there. d7 owns `views/now.js`, the inbox rows of `ui/orchestrate.js` (and their defects: the heading collision, the orphan separators, the row alignment, the reply box placement, unlabelled quick answers) and new `focus`/`queue` files. This plan keeps the rest, and uses its layout check to flag d7's rows to d7. Taken from d7: drop `.oline-reply` from `reply.css` (d7 places it in `queue.css`); label quick answers "n · <option>" (slice 1); the orphan "·" of `ui/work.js` alertList, with d7's clipped-list pattern (slice 5).
- 2026-11-08: left for slice 4 by d7's plan 026: `topicBoard` and `topicGroup` have no caller, so pins (`data-pin`, `ACTIONS.pin`, the `p` key) are unreachable: reuse them in Work › Topics or remove them; `carried` in `shared/inbox.mjs` and `linkedGate` in `shared/orchestrate.mjs` count probable links (consider confirmed only). For slice 5: `reveal` in `ui/parts.js` renders `aria-expanded=""` when closed (`String(shown(key))`). `shared/reply.mjs` gained `gateRunOf`: pull before editing.
- 2026-11-08: the first terminal session ran the npm `claude` 2.1.178, older than the extension's 2.1.319 that the chat tab uses. The owner: "it must always plug into what is in the VS Code terminal". So the cockpit uses the extension's own binary (`resources/native-binary/claude.exe` of the newest `anthropic.claude-code`), and its sessions run only in VS Code terminals.
- 2026-11-08: the owner found the terminal path too complex ("não tem um caminho mais simples?"): onboarding, a login, a different UI. Dropped, with `/start`, `/send`, `/terminals` and the background mode. The owner accepted the simple path, and the design above replaced the old one.
- 2026-11-08: the first live check reported PASS falsely: `transcriptWith` matched any `type:user` line holding the mark, tool results included, and the session running the check had printed the mark. `isOwnerTurn` now takes only a real turn that starts with the mark, with a test.
- 2026-11-08: `.sep` in the move card of `ui/stage.js` started a line at 390: its `.meta` was not a wrapping row. It now hangs like the others. `layout.e2e.mjs` is clean on the fixture and `layout-check.mjs` finds nothing on real data, at 1440 and 390, light and dark.
- 2026-11-08: review 1/5, over the delivery's bridge, server and page files: 4 High, 4 Medium, 2 Low; token, origin and injection checks clean. Fixed with tests: the focus command reaches every chat in view, so with a second one it leaves the text on the clipboard; it pastes only with a chat tab active, after waiting for it; requests take turns; a window that does not answer is found before it comes forward, so the page can still copy; two windows holding one folder are refused; the draft stays unless the text was pasted or copied; the page says "check its box", since a permission prompt can take the paste; a second click does nothing. Left, reported to the owner: a sidebar chat is not in `tabGroups`, so the second-chat check misses it; a failed bring-forward still pastes in the background window; two windows share one clipboard; two quick changes of `bridge.mjs` can leak one server until the window closes. Two tabs in view, a permission prompt and a tied folder have no live evidence.
- 2026-11-08: the corrected live check timed out at step 1 after 20 minutes: no Enter reached a transcript, which does not tell an empty box from a text not sent. Slices 1 and 2 stay open on that item. Committed with the proof pending, at the owner's "siga em frente".
