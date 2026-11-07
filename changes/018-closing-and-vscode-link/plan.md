# Plan 018: a session the owner or its plan closed leaves "needs you"; one click to the right VS Code tab

Status: approved by the owner on 2026-11-07 (session engineering-os-07, "Pode implementar" on the decision sheet, items a to c at their recommendations). Size L: two slices; each stops for the owner (R-DEL-02).

## Goal

The Now view tells the sessions that are really finished from those that wait for the owner, and one click brings the right VS Code tab forward.

## Problem (2026-11-07, read-only; confirmed)

- **P1, closing.** 6 of the 12 idle live sessions had written their own `ok` run note (plans 012 to 016 and one ad hoc session) and still showed as "needs you" (`report` or `question`). A live session leaves the needs only when its process ends or after `dormantHours`; `lightOf` reads no note.
- **P2, VS Code link.** In extension 2.1.319 the `/open` URI handler calls `createPanel(session, prompt)`, which, for a session already open in a tab of that window, only reveals the tab and drops the prompt ("Session is already open. Your prompt was not applied — enter it manually."). A `vscode://` link goes to the last active window; another window resumes the session in a second tab. Hence plan 016's two-click button, whose first step (`vscode://file/<cwd>`) cannot find a window that holds the folder inside a multi-root workspace (a client `.code-workspace`) and opens a new one.

## Design

| # | Decision | Choice |
|---|---|---|
| D1 | When a live session is closed | Its own latest run note (stamped with its session id) has result `ok`, `fail` or `abandoned`, and the owner has not written to it since the note. `partial` does not close: a plan is finished only at its end. A message from the owner after the note reopens it. |
| D2 | The owner's last message | The live digest gains `owner_last`: the time of the latest human turn (`origin.kind` human, not meta, not a task notification). Live only; the run-log digest format is unchanged. |
| D3 | The light | `closed`, after `dormant` and before `ended`: not a need, not counted in the header; a pending AskUserQuestion and `busy` win over it. Closed rows fold with the ended ones; a topic with no open row folds to the end. |
| D4 | The owner closes by hand | In the session: one clause in R-LEARN-01: when the owner says the session is closed, write the run note now (`abandoned` when work is left, else `ok`). No tool; the cockpit reads the note. |
| D5 | One click to the tab (slice 2) | `POST /api/open` (the `writeRefusal` guard of `/api/continue`): the server finds the VS Code window that holds the session's folder in VS Code's `storage.json` (a folder, or a `.code-workspace` whose folders contain it), runs `code <it>` hidden to bring that window forward, then `code --open-url vscode://anthropic.claude-code/open?session=<id>`. The owner's yes (item a) makes this an exception to R-OPS-03 for the owner's own click only. |
| D6 | Reply to a live tab (slice 2) | "Copy and open": the answer goes to the clipboard and the tab opens; the owner pastes and presses Enter. An ended session keeps plan 017's `claude -r`. |

## Slices

| # | Content | Files | Estimate |
|---|---|---|---|
| 1 | D1 to D4, tests first: `owner_last` in `sources/transcripts.mjs`; `closingOf` in `progress.mjs`; `s.closed` in `model.mjs`; the `closed` light in `shared/orchestrate.mjs` and `vocab.mjs`; folding in `ui/orchestrate.js`; the R-LEARN-01 clause. Checked on the live snapshot. | ~8 | 75 min |
| 2 | D5 and D6 after a 5-minute check that `code --open-url` lands in the window just focused; tests first; the owner's click is the end-to-end check (it opens windows). Waits until no other session holds uncommitted edits in `serve.mjs`. | ~6 | 75 min |

Final review over the plan's diff after slice 2 (R-REV-01).

## Done when

1. On the live snapshot, the sessions whose latest own note is `ok` and that the owner has not answered since show `closed` and leave the needs count; a `partial` one stays open.
2. A test shows that an owner message after the note reopens the session.
3. One click on "Open in VS Code" brings the right tab forward, in the engineering-os window and in a client multi-root workspace window, without a second tab (the owner checks).
4. The cockpit suite is green.

## Out of scope

Sending text into a live VS Code tab (neither the extension nor the CLI can); a "close" button on the cockpit (the browser's `x` seen mark covers that); changing `subjectOf`.

## Log

- 2026-11-07: plan written (session engineering-os-07). Peers: engineering-os-ed committed plan 017's review (`d20eb6c`); another session holds uncommitted edits in `serve.mjs`, `api.js`, `routes.js` and the analytics views (cost work), none of slice 1's files.
- 2026-11-07, slice 1 done, tests first (red: 5, the new tests and `progress.test.mjs` on the missing `closingOf`). `owner_last` in `sources/transcripts.mjs` (a human turn, not meta, not a task notification) and `records.mjs`; `closingOf` in `progress.mjs` (its own-note filter now shared with `noteOf`); `s.closed` set in `model.mjs` before the task's lights; the `closed` light, folded with the ended rows, in `shared/orchestrate.mjs`, `vocab.mjs`, `ui/orchestrate.js` and one selector in `components.css`; `contract.mjs` typedef; the R-LEARN-01 clause. Deviation from D3, asked by the owner through session engineering-os-ed ("waiting for an answer is a status; done is when nothing is pending"): a question or a decision read from the last message also wins over the note, not only a pending AskUserQuestion; a plain report after the note closes. Live (confirmed, `lite(buildSnapshot())`): 4 sessions `closed` (plans 010 ×1, 012, 016, one ad hoc), needs 12 → 10; plans 013, 014, 015 and 017 stay open because the owner wrote after their notes, and plan 015 also has a pending question. Cockpit suite: 197 tests, 196 pass, 1 skipped. Browser (headless shell on port 4398, the shared Playwright browser was busy; server stopped by PID): 1440 light and 390 dark, title "(10)", header "4 closed", folds "closed or ended today", no horizontal scroll, no console error. `tools/rules/map-check.mjs` fails as before (0/3, an old table). Next: slice 2 on the owner's yes.
- 2026-11-07, owner: "Implemente também", slice 2.
- 2026-11-07, slice 2 done, tests first (red: `vscode.mjs` missing; then 4 page tests). Checked first, read-only: `code.cmd` runs `Code.exe resources/app/out/cli.js` with `ELECTRON_RUN_AS_NODE=1`, and `open-url` is a boolean in VS Code's argument table (the URL goes positional) (confirmed); that `code --open-url` lands in the window `code <folder>` just brought forward is probable (VS Code routes a URL to the active window), not run here: it brings windows forward, so the owner's click is the check. Built: `vscode.mjs` (`findCode`, `parseJsonc`, `fileUriPath`, `vscodeWindows`, `windowFor`, `openSteps`, `createOpener`); `POST /api/open` in `serve.mjs` behind `writeRefusal`; `parts.js` one button carrying the session id (the two-step state removed); `reply.js` `openVsCode` (POST, fallback to the plain link on a server without the endpoint, a refusal shown, never sent to the last active window), `openLive` copy then open, `openAction` for the button and Enter (`main.js`); PRD CKP-SES-01, CKP-PRIN-01 and the out-of-scope line; README row. Fixture fix during green: storage.json writes the drive in lowercase, the fake `readFile` now ignores case as Windows does. Live, read-only: 18 of 18 live sessions find their window (16 in the engineering-os window, 2 in the client workspace window, 7 folders) and the `code` CLI is found. Cockpit suite: 214 tests, 213 pass, 1 skipped. Browser (headless shell, port 4398, stopped by PID): 1440 light and 390 dark, 15 open buttons carrying ids, no `vscode://` in the markup, no console error, no horizontal scroll. engineering-os-ed told before `reply.js` was edited.
- 2026-11-07, review 1/5 (a fresh reviewer over both slices): no Critical or High; injection checked (the id and folder come from the snapshot, window targets are absolute paths, `/api/open` behind `writeRefusal`). Fixed, tests first: Medium, the owner's answer to an AskUserQuestion (a `tool_result` with no origin) did not move `owner_last`, so a session answered after its note could still read closed; Medium, an untitled workspace (`Workspaces/<id>/workspace.json`) was a window target, and `code <it>` would open the JSON in the active window and the URL would follow (now only `.code-workspace`); Low, two opens at once could interleave their steps and a hung `code` kept the POST open (opens now run one at a time, each step bounded at 15 s); Low, the trailing-comma rule of `parseJsonc` ran inside strings. Left (Low, each fails closed, never to the wrong window): a UNC `file://server/share` window is never found; the storage.json path and a `VSCODE_BIN` pointing at a `.cmd` are Windows-only and shell-less; `/api/open` reads the latest tick's snapshot without the rebuild `/api/continue` does. Cockpit suite: 220 tests, 218 pass, 1 skipped, 1 fail outside this plan (`render.test.mjs` "the project page says when its analytics cannot be read", another session's uncommitted project-page work; it passes alone, 6 of 6). Live: 20 of 20 live sessions find their window; 4 closed, 10 need the owner. Not checked: the owner's real click on Open in VS Code (it brings windows forward).
- 2026-11-07, owner: "make the fix" for a gap engineering-os-ed found: `closingOf` read only the notes of the subject a session is filed under, so a session filed under one subject (`subjectOf`) that noted its work under another never closed. Now the model passes every note stamped with a session id, whatever its subject (`model.mjs`), set for every live session before the task loop. Test first in `model.test.mjs` (its first red was a fixture in block YAML, which the notes parser rejects; with the real flow format it fails against the old code by reading, probable). Cockpit suite: 226 tests, 225 pass, 1 skipped. Live: 7 sessions carry a closing note (engineering-os-dd newly, its note filed under another subject), 5 show `closed`, 2 still ask the owner something.
