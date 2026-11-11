# Plan 044: a cockpit you can manage at a glance

Status: slices 1 and 2 committed (932f8aa, local, not pushed); slice 3 waits for its own yes. Owner yes: 2026-11-11, "finalize seu trabalho e siga em frente", on the decision sheet of this session, after "Implemente todas as correções e me retorne o código pronto". The owner did not answer the sheet's three questions: **assumed** the recommended option of each (below, D1 to D3); the owner can revert any of them. Size L: three slices. The owner's review of the sheet is the design review.

## Why

A read-only usability audit (2026-11-11) loaded every route of the served cockpit in a headless browser at 1440 and 390 px over the real Vault (235 tasks, 517 sessions, 32 alerts) and drove its search, start dialog, focus mode and keyboard path. The cockpit is fast and clean (0.2 to 2.3 s per screen, no console error, no sideways scroll), but it is hard to manage: what needs the owner shows on seven surfaces, one alert shows four times on Now, numbers disagree inside a screen and across screens, two boards show the same tickets, internal words reach the screen, alerts carry no action, a failing cron raises no alert, and search fails silently.

## Decisions

- D1 (assumed). Slices 1 and 2 run now, in one go; slice 3 waits for its own yes after the owner sees them.
- D2 (assumed). Slice 3's navigation is four views: Inbox (Now, Focus, Alerts), Work (its board, Pipeline as a tab, projects as a filter), Sessions (Live, New session), Insights (cost, Playbooks' runs, Crons). Old routes redirect; no visual element is dropped.
- D3 (assumed). Answering a gate inside Focus stays out: it would be a new write path, and the cockpit is read-only (CKP-PRIN-01).
- D4. A failed scheduled job is an alert (`ALR-CRON`, high) while its newest run record failed within the alert look-back. It is read from the run records in each registered repository (`<repo>/.claude/crons/runs/<job>/`), never from the Task Scheduler, which is too slow for every rebuild.
- D5. Playbook descriptions stay as they are: they decide when a skill triggers. The page gets its own short words instead.
- D6 (slice 2). "Needs you" is one list: Now's To answer takes a third kind, a ticket move (`shared/inbox.mjs`): a ticket whose delivery waits for the owner (merge, mark ready, fix CI, address comments), when no session or gate of the inbox already carries it. The rail's count, the tab title and Focus follow.
- D7 (slice 2). Each alert once on Now: Problems and improvements groups every critical or high alert by what to do; Needs a look keeps its count and Mark as seen, not a second list.
- D8. Slices 1 and 2 are one commit: their edits interleave in the same files (`views/focus.js`, `ui/orchestrate.js`, `web/js/usability.test.mjs`).

## Slices

1. Quick wins, no change of structure: search by part of a session name, and "Nothing matches" instead of a silent clear; `ALR-CRON`; plain words on the screen (no plan numbers, no configuration errors, a true footer); Playbooks opens on its Runs tab; Work's heading no longer states a second "in progress" count; a skip link, accessible names on chart marks, tooltips as descriptions; Focus keeps a decision's own number.
2. One rule for "needs you" across the rail, Now, Pipeline, Live and the cards; each alert once on Now; a project's counts that add up and name their window; a ticket's outcome that never says Done while its PR is open; "Send an agent" on an alert (the existing start path, `/alert-resolution`).
3. The four views (D2), one way to start work.

Out of scope: answering in Focus (D3); rewriting playbook descriptions (D5); tracker statuses in the tracker's language; push and PR.

## Done when

1. Each fix has a test that fails before it and passes after; the cockpit suite stays green against its baseline (978 tests at fe790ae), other sessions' failures named, not fixed.
2. The audit's crawl, run again on the served cockpit at 1440 and 390 px: no console error, no sideways scroll, and the slice's findings gone.
3. One review round with no Critical or High finding left open.
4. Each slice committed locally; no push.

## Coordination

- engineering-os-8b (plan 043 slice 3) committed fe790ae and freed `contract.mjs`, `flowboard.js` and `taskboard.js` (2026-11-11).

## Log

- 2026-11-11: read-only audit, decision sheet, owner yes (questions unanswered, D1 to D3 assumed). Baseline: `node --test "tools/cockpit/**/*.test.mjs" "tools/run-log/*.test.mjs"` at fe790ae, 978 pass, 0 fail.
- 2026-11-11, slice 1 built: search (`web/js/search.js`, by session title too), ALR-CRON (`sources/crons.mjs` `lastCronRuns`, `alerts.mjs`), plain words (rail footer, no plan number, a not-connected tracker in words with the detail as a tooltip, the matrix sentence), Playbooks on its Runs tab, Work's heading counted from the board's own cards (`flowboard.js` `inProgressCount`; a first try removed the count and broke an earlier review's test, so the count came back from the same items), skip link, chart marks named, tooltip as description, Focus keeps the sheet's number. Red runs recorded for the cron, board-source, Focus and usability tests; not recorded for `search.js` (written before its test ran) and the heading test (not proven red on the fixture).
- 2026-11-11, review 1/5 (slice 1, independent, read-only): 0 Critical, 1 High, 2 Medium, 3 Low. Fixed: the skip link went through the hash router and opened Now (High; main.js now moves the focus, checked in a headless browser); a cron record with a bad date threw for the whole snapshot (Medium); `breach` raised no alert (Medium); named marks inside an svg role=img (Low); the tooltip description stayed after the focus left and doubled a named mark (Low). Left: a Focus decision title that starts with a bare number reads as the sheet's number (Low).
- 2026-11-11, slice 2 built: ticket moves in To answer (D6), each alert once on Now (D7), a project's heading as tasks with work on the board and in History, a closed ticket with an open PR says what is left, Send an agent on each alert (New session with `/alert-resolution`). Red runs recorded for each test before its code.
- 2026-11-11, served check (confirmed): the working tree's cockpit on its own port over the real Vault, with the tracker and PR syncs stubbed, every route at 1440 and 390 px: no console error, no sideways scroll, no write. Real data: ALR-CRON "Scheduled job pr-review failed: Bitbucket 403 …" in Alerts and Problems; "usability" opens its session, "zzzz-nothing" says nothing matches; Work's heading 56 = its In progress column 56; Focus shows `<li value="3">`; first Tab lands on the skip link and Enter keeps #/work; Now has 1 ticket move (the other waiting tickets are carried by their sessions); a closed ticket with PR #5894 open says "PR #5894 is not merged yet: it waits on others"; Send an agent opens New session with `/alert-resolution` and the alert.
- 2026-11-11, review 2/5 (slices 1 and 2, independent, read-only): round 1's five fixes confirmed; 0 Critical, 1 High, 1 Medium, 2 Low, all fixed with a test each, red first. High: a session on a branch or PR folder of the ticket (alias), or surely linked to its run, did not carry its move, so To answer counted the ticket twice (the inbox now reads every task by its ticket). Medium: under "Recent only" a quiet ticket came back as a move (now it leaves like its sessions). Low: a PR closed without merging read "not merged yet" (now only at the Pull request station); the token split's named segments sat in a role=img parent (now role=group). Gap noted: a ticket move raises no browser notification (notifications read sessions only).
- 2026-11-11, full suite after slice 2: 1002 tests, 1000 pass, 1 fail, 1 skipped. The failure is "review: a huge message is cut before it is redacted" (`message.test.mjs`, a timing test, no file of this plan): it passes alone (4/4), and plan 043's log names it as failing on the base copy too.
- 2026-11-11, full suite after review 2's fixes: 1005 tests, 1004 pass, 0 fail, 1 skipped (symlinks, not this plan's). Every route served again at 1440 and 390 px: 58 of 58 with no console error and no sideways scroll.
- 2026-11-11, recheck of review 2's fixes: all confirmed; one new Medium, fixed with a test, red first: a ticket move's "Recent only" read `last` (an open tab counts) instead of the boards' `movedOf` (`state.moved`), so `movedOf` moved to `shared/stages.mjs` and the inbox reads it. Full suite: 1006 tests, 1005 pass, 0 fail, 1 skipped. Served again: 8 Send an agent buttons on Alerts, 0 alert rows inside Needs a look, ALR-CRON in Problems, 0 console errors, 0 writes attempted.
- 2026-11-11, slices 1 and 2 committed locally as 932f8aa (D8). Not pushed. Gaps: a ticket move raises no browser notification; no red run recorded for `search.js` and the heading test; review 1's bare-number Low is open.
