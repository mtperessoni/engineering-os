# Plan 016: orchestration view, every open session by topic and stage

Status: approved by the owner on 2026-11-07 (session engineering-os-3e, "Siga em frente e implemente" on the decision sheet: items 3 to 5 at their recommendations). Size L: two slices, the second on files that plans 013 and 014 are rewriting, so it waits for them (Coordination) and each slice stops for the owner (R-DEL-02).

## Goal

The owner runs about ten sessions a day in parallel. Open the cockpit and know in ten seconds which sessions need you, on which topic, at which stage, and reach each one with one click, without reading every tile.

## Problem (2026-11-07, read-only over the live Vault; confirmed unless marked)

- 10 live sessions and 35 sessions active today. The Now view lists them by state (Working now, Waiting for you, Asleep), never by topic: two sessions that both wait for a decision on plan 010 appear as two unrelated rows.
- The topic is in the data (the session's `subject`) and groups plans and tickets well; 14 of the 35 sessions share one ad hoc subject, where only the harness title says what each does.
- 2 of the 10 live sessions looked filed under the wrong ticket (probable, from their titles); plan 013 slice 2 changed `subjectOf` and re-filed digests since.
- No session shows its stage; plan 013's milestones (`progress.mjs`) give the stage of a task.

## Design

| # | Decision | Choice |
|---|---|---|
| D1 | Unit | a group is a topic: `project/subject`, with a branch or PR subject shown under its ticket (plan 013 D1 alias); every ad hoc subject of a project is one group "Ad hoc", whose rows show each session's title. |
| D2 | Light | one of eight per session, in urgency order: `question` (it asked you something), `decision` (it wants your decision, or its run waits at a gate), `check` (it finished its turn having opened a PR, confirmed; later also when its task's PR in plan 015's `remote.yaml` is open with CI green or approved; never read from the message text), `report` (it finished its turn and waits for your next instruction), `busy`, `seen` (you marked it seen; back as soon as its state changes), `dormant` (idle longer than `dormantHours`), `ended` (ended today). The first four are "needs you"; plan 015 maps question and decision to Decision, check to Check the result, report to Finished. |
| D3 | Order | pinned groups first; then by the most urgent light in the group; among groups that need you, the longest wait first; else the latest activity. Rows inside a group follow the same rule. Ended rows sit in the group, collapsed. |
| D4 | Stage | the group shows its task's stage and holder: `stageOf(project, subject)` returns plan 015's `taskStage` (`shared/stages.mjs`: doing, pr, merged, closed; holder agent, you, others, nobody), which takes this file's lights as its `lights` input; its words are `STAGE_WORDS` and `HOLDER_WORDS` in `shared/vocab.mjs`. A row shows its session's furthest milestone (plan 013 D5). Nothing is computed twice. |
| D5 | Where | the Now view gains a toggle "by topic" (default) / "by state" (today's layout); a compact mode (~360 px) to keep beside VS Code or on a second screen. |
| D6 | Keeping an eye | the count of sessions that need you in the tab title and icon; an opt-in browser notification when a session starts needing you; keys `j`/`k` move, `Enter` opens in VS Code, `x` marks seen, `p` pins. Pins and seen marks live in the browser only (the cockpit stays read-only, CKP-PRIN-01). |
| D7 | Home of the rules | `tools/cockpit/shared/orchestrate.mjs`, pure and isomorphic (the page imports it from `/shared/`, tests import it from disk): light, topic, order, counts, and which sessions newly need you. The page only turns it into words and markup (README rule 4). |

## Slices

| # | Content | Files | Estimate |
|---|---|---|---|
| 1 | `shared/orchestrate.mjs` with tests first: `lightOf`, `topicOf`, `orchestrate` (groups, order, counts, pins, seen marks, today's ended sessions), `newlyNeeding`; README row. No edit to `app.js`, `model.mjs` or `progress.mjs`. | 3 | 60 min |
| 2 | The page, after plan 013 slice 3 and plan 014 slice 2: the `check` light (tests first); Now by topic / by state, compact mode, tab badge, keys, opt-in notification, pins and seen marks; the alias and stage wired from plans 013 and 015's snapshot fields; checked in a browser at 1440 and 390 px, light and dark. | ~6 | 105 min |

Final review over the plan's diff after slice 2 (R-REV-01).

## Coordination

- Plan 013 slice 3 (session engineering-os-59) rewires `model.mjs` and the page; plan 014 slices 2 to 4 (session engineering-os-89) split `app.js` and `model.mjs` after it. Both were told on 2026-11-07 before any edit here.
- Slice 2 starts only when both have committed; it is written as a view file in plan 014's layout.
- Plan 015 (operator stages, session engineering-os-67) gives each task a stage and a holder, and splits "Needs you" into decision, check the result and finished. A session's need is decided once, here (`lightOf`); plan 015's holder "you" and its split read it, and this view shows plan 015's task stage on each group (D4). Told on 2026-11-07.

## Out of scope

Acting on a session from the cockpit (answering, stopping, messaging); moving a session to another topic by hand; a model-written summary; changing `subjectOf`.

## Log

- 2026-11-07: plan written (session engineering-os-3e); engineering-os-59 and -89 told of the dependency. Renumbered 015 → 016: session engineering-os-67 wrote `015-operator-stages` two minutes later, both uncommitted; the cheaper rename was this one.
- 2026-11-07, slice 1 done, tests first (red: module missing; then 12 green, after one fixture fix: an "old" session kept the default `ended` of 30 minutes ago). `shared/orchestrate.mjs`: `lightOf`, `seenKey`, `topicOf`, `orchestrate`, `newlyNeeding`; README row. Cockpit suite: 96 tests, 94 green, 2 skipped as before. Probed read-only on the live Vault through `lite(buildSnapshot())`: 1.2 ms, 12 live sessions, 7 need the owner (1 question, 3 decisions, 3 reports), 5 busy, 24 ended today, 15 groups; plan 010 shows its two sessions that want a decision together. `/shared/orchestrate.mjs` is served to the page, its test is not. Still filed under a ticket while the title says cockpit work (probable): engineering-os-74 under a ticket of project `a`. Next: slice 2 after plan 013 slice 3 and plan 014 slice 2 are committed.
- 2026-11-07, owner (session engineering-os-1c, the same work after a restart): yes to the `check` light (D2, +15 min on slice 2), asked by plan 015; and wait for engineering-os-b2 and -34 to commit their uncommitted `main.js`, `routes.js`, `state.js` and `components.css` before slice 2 starts. Plans 013 slices 3-4 (`f4278a8`) and 014 slices 2-4 (`ded9a55`, `501d514`, `21a25bf`) have landed. b2 and 34 were asked to say when they commit.
- 2026-11-07, slice 2 done (after `fcfa95e` from engineering-os-b2 and `fa6105d` from -34), tests first. Shared: the `check` light (an open task PR green or approved; or a PR the session opened while the code host does not say all the task's PRs are merged or closed); `orchestrate` reads `alias_of`, `stage` and `remote.prs` from the subject rows by default; `LIGHT_WORDS` and `NEED_COUNT` in vocab.mjs; model.mjs passes the task's PRs and `LIMITS.dormantHours` to `lightOf`, so plan 015's holder sees `check`. Page: `ui/orchestrate.js` (topic group with plan 015's mini stepper and holder, session line, board, header counts); `views/now.js` By topic (default) / By state (the earlier layout, kept as `nowByState`); `#/compact` (no rail, one column); `main.js` count in the tab title and a badged favicon, opt-in notifications from `newlyNeeding`, keys j/k/Enter/x/p, focus kept across live renders, pins and seen marks re-read before each write and synced across tabs by the `storage` event, seen marks dropped once their session's state changed. Deviation from D4: a row shows the session's story headline and run, not its furthest milestone (the page snapshot carries no per-session milestones). Tests: cockpit 162, 161 green, 1 skipped; run log 36 green (a redaction test failed mid-slice on another session's uncommitted `log.mjs`, green once it committed). Browser, headless chromium on port 4399 (the shared Playwright browser was busy): 1440 and 390 px, light and dark, `#/` and `#/compact`: no horizontal scroll, no console error; keys move focus, `x` lowers the title count by one, By state shows the earlier layout. Live data then: 11 to 12 sessions needing the owner (questions, decisions, finished turns), none at `check`, so `check` is proven by tests only.
- 2026-11-07, review 1/5 (a fresh reviewer over slices 1 and 2): no Critical or High. Fixed: Medium, a seen mark or pin set in the compact tab was overwritten by the main tab (re-read before write, `storage` sync); Medium, a notification fired when the light moved between needs with the session state unchanged (`newlyNeeding` keys on the state only; test); Medium, a PR the session opened kept `check` forever (now ends once the code host says every task PR is merged or closed; test); Low, model.mjs used the default `dormantHours` (now `LIMITS`); `:focus-visible`; `// @ts-check`; the notify button needed two clicks after a revoked permission; two spaces my edits had dropped in unrelated `main.js` lines. Left (Low): the badged favicon repeats `index.html`'s SVG; the seen-mark pruning and the title count live in `main.js` without a test; for a Bitbucket task (no code host facts) a session's opened PR still shows `check` after merge.
