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
