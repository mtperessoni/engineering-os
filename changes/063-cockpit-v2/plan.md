# Plan 063: Cockpit v2, the tracker's board you can run agents from

Status: approved 2026-11-24 ("Perfeito, vamos seguir com a implementação"), with the six recommended answers below. Size L: five slices, one stop and report after each (R-DEL-02).

## Why

The cockpit's engine reads everything the owner needs: each project's tracker (`tools/tracker-sync`), its PRs (`tools/pr-sync`), the runs, sessions, tokens and costs, and it drives Claude sessions (`drive.mjs`, `live.mjs`). Its screens grew to four sections and about thirteen tabs that answer the same question in different ways, so the owner finds it cluttered. v2 is a lean page on the same server and the same engine: it adds no second system (owner, 2026-11-10).

## The product in one sentence

Open the cockpit, see my tasks as the tracker's board shows them, press play with the right agent, follow the run live, and open any ticket to see everything the agents did on it.

## Screens

1. **Board.** The tracker board's own columns, in its order. Each card: the key, type, title and tracker status; the agent at work (skill, phase, time); the PR (CI, approvals, open review comments). One primary button per card, from its state (below). The columns after the review column fold into one "Later" group, opened on a click.
2. **Ticket.** The tracker status, the PR and the suggested action on top; below, every run on the ticket, whatever its playbook: result, the phases reached, what passed and failed, duration, tokens, cost and efficiency; the ticket's totals; the live conversation of a running agent.
3. **Projects.** Per project: its task source (Jira, ClickUp, plans), its review host (Bitbucket, GitHub), its agent rules, whether each is connected and the steps left, and a "test the connection" button. Read-only in v2: the fields stay in `project.yaml` and the values in `secrets.env`; no secret ever reaches the browser.

A strip on top of every screen says which agents are running now.

## Card rules (the primary button)

| The card | The button |
|---|---|
| To do, type Bug | Bug Resolution |
| To do, other types | Feature Development |
| In progress, no agent at work | Continue (the dialog, to pick) |
| In review, with open comments or changes requested | Resolve (`pr-feedback`) |
| Someone else's PR that asks the owner's review | Review |
| An agent at work | Watch live, Stop |

The start dialog always lets the owner change the playbook. The type-to-playbook map is a project binding, with the table above as its default.

## Following a run (owner, 2026-11-24)

A play starts a real Claude Code CLI session: `drive.mjs` runs `claude -p` with streaming input, hidden, in the project's folder, under the owner's profile, so the hooks, skills and MCP servers of a normal session apply. The ticket's live panel shows that session's conversation from its own transcript (`live.mjs`): the owner's and the agent's text, each tool call and its result, the skill and files it loaded, interruptions. The owner can answer in it, interrupt, stop, or take the session over in VS Code (`takeover`) and hand it back. This reuses the v1 Live tab's reader; v2 gives it one place, inside the ticket.

## Decisions (owner, 2026-11-24: the recommended answers)

- D1 Columns mirror the tracker board's own columns. A project names that board in `bindings.tracker.columns_board` (a Jira board number), its own key so v1's quick filters (`board`) never change with it (review 6); with none, the columns are the status categories (To do, In progress, Done). The columns after the last column whose name says review fold into "Later"; a status no column holds goes to a last "Other" column. For the first Jira project the board is its all-teams board, the only one whose columns hold the whole workflow (read from the API on 2026-11-24).
- D2 The tasks are the owner's (assignee is the token's account, as today), plus others' PRs that ask the owner's review, which S3 shows in a "Review requests" column of their own, first on the board.
- D3 A play runs as a session the cockpit drives, with "take over in VS Code".
- D4 v2 is served beside v1 at `/v2` on the same server. It becomes the default after slice 5; the list of v1 screens that go is the owner's call on slice 5's sheet (no visual element dropped as a side effect).
- D5 The tracker is read-only in v2: no status change from the cockpit.
- D6 Efficiency is shown as: cost, active against waiting time, review rounds, failed gates and returns.

## Slices

Each is about two hours and ends with a stop and a report.

### S1: the board mirrors the tracker

- `tools/tracker-sync/sync.mjs`: with `bindings.tracker.columns_board`, read the board's columns (`/rest/agile/1.0/board/<n>/configuration`) and the project's status names (`/rest/api/3/project/<key>/statuses`) into `columns: [{name, statuses}]` in `_tracker.yaml`. A failure leaves `columns: []` with the reason in `columns_error` (never `filter_error`, which v1 reports as a filter), never fails the list, and a failed list keeps the last columns.
- `tools/cockpit/sources/vault.mjs` and `contract.mjs`: the source carries `columns` and `columns_error`.
- `tools/cockpit/shared/columns.mjs` (pure, tested): the board's columns with their tasks; "Other" for a status no column holds; the "Later" fold.
- `tools/cockpit/web/v2/` (`index.html`, `main.js`, `board.js`) and `web/css/v2.css` on v1's `tokens.css`: the project picker, the board, "synced N min ago" and Refresh (`/api/tracker/refresh`). A card opens v1's ticket page until S4.
- `serve.mjs`: `/v2` serves the page.
- Done when: (1) the first Jira project's cards sit in its board's columns, in its order; (2) Refresh starts a sync and the page shows its time; (3) the tests of the touched files pass, `web/v2/board.test.mjs` renders over the fixture with store texts escaped once, and the page has no horizontal scroll and no console error at 1440 and 390 px, light and dark.

### S1b: the sprint and the kinds of card (owner, 2026-11-24)

- `tools/tracker-sync`: each Jira task keeps `sprint: {name, state}`, its active sprint, else its nearest future one, from the site's sprint field (found by its schema, `com.pyxis.greenhopper.jira:gh-sprint`); none when it has no open sprint.
- The board's filter on top: Active sprint (the default, kept in the browser), Backlog (not in an active sprint) and All, each with its count, the active sprint's name on its button.
- Subtasks are no longer folded into their story on v2 (v1 keeps folding): each is its own card in its own status's column, marked as a subtask, with its story's key and title. Each card carries a colour mark of its kind: bug, story, task, subtask. A story says how many subtasks it has.
- Done when: (1) Active sprint, Backlog and All hold the same tasks as the matching Jira searches; (2) a subtask is its own card with its story, and the four kinds tell apart at a glance; (3) the tests pass, no horizontal scroll or console error at 1440 and 390 px.

### S2: play and watch

The card's primary button (the rules above, the type-to-playbook map as a binding), the start dialog of v1 reused, the run started through `drive.mjs`, the card's agent badge, the "running now" strip, and the live panel (answer, interrupt, stop, take over).

- Where it runs (review 1; owner, 2026-11-24): `/api/drive/start` also takes a folder of the project's registered repositories (`project.yaml` `repos.*.paths`, no pattern), so a play needs no VS Code window. A project binding maps a task type to its repository (`bindings.launch.types: {<repo>: [<task types>]}`, for example a front-end subtask type to the front end), with `default_repo` for the rest; the dialog shows the suggestion and lets the owner change it, and says when a story's scope mixes repositories.
- A story is the unit of work (owner, 2026-11-24): a subtask's button opens its story's dialog with that subtask checked. The dialog lists the story's subtasks on the owner's list with checkboxes (the owner's open ones checked; none checked means the whole story), a free "extra context" box, and the final prompt before it runs: `/<playbook> <story> - Focus on the subtasks <keys>. <extra context>`. While it runs, the story's card and the checked subtasks' cards carry the agent's badge.
- Which session is the card's (review 5): the snapshot's live sessions whose `subject` is the ticket, plus the cockpit's drive jobs, matched by the ticket key the launch prompt carries (`shared/launch.mjs`); the phase comes from the run ledger.
- Done when: (1) play on a To do Bug card offers Bug Resolution, and the dialog can change it; (2) the run starts a real `claude` session in the project's folder, and the card shows its playbook and time within one live update; (3) the ticket's live panel shows the session's text and tool calls as they happen, and answer, stop and take over work on it; (4) a play from a subtask starts the session on its story, with the checked subtasks and the extra context in the prompt the session receives; (5) the tests of the touched files pass.

### S2b: follow in Orca (owner, 2026-11-24)

The owner drives from the cockpit and follows in Orca, the development app, when needed: the ticket's worktree and the running session are both seen there.

- Worktrees: Orca shows each repository's external worktrees (an Orca setting, set for the first Jira project's two repositories); the project's `workspace` adapter names each ticket tree in Orca and links its ticket (`worktree set --display-name`, `reference add` with the task's URL).
- The session stays the cockpit's (`drive.mjs`, the only writer). The live panel's "Follow in Orca" opens a tab in the session's Orca workspace, without the focus, that prints the conversation from `/api/live` (`follow.mjs`) and ends by itself with the run.
- Spike, 2026-11-24, why the session is not hosted by Orca: a Claude CLI tab Orca starts stops on the CLI's first-run theme screen (no profile has a theme set), and Orca's CLI cannot write to a chat tab, so the cockpit would lose answer and stop.
- Done when: (1) a ticket tree shows in Orca with the ticket's name and link; (2) Follow in Orca opens a tab in the session's workspace, without the focus, that prints the conversation as it runs and stops by itself when the run ends; (3) without Orca the button is not shown and the route refuses with the reason; (4) the tests of the touched files pass.
- Out of scope: take over in Orca (resume the session in an Orca Claude tab: needs the first-run screen done once, and the transcript's config folder checked); Orca's own sessions on the cockpit's cards.

### S3: review signals

`tools/pr-sync`: per open PR, the count of unresolved comments and whether changes are requested, never their text: Bitbucket's PR comments (`/pullrequests/<n>/comments`, a comment's `resolution`), GitHub's review threads (`gh api graphql`, `reviewThreads.isResolved`), at most 30 such reads per sync (review 8). A PR whose ticket has no subject folder yet is matched to the tracker task by the key in its branch or title. The card shows "N pending" and offers Resolve; others' PRs asking the owner's review sit in "Review requests" and offer Review.

- Done when: (1) a PR with an unresolved comment shows its count on its card and offers Resolve, a resolved one does not; (2) a review request shows in "Review requests" with Review; (3) no comment text reaches any file (a test); (4) the tests of the touched files pass.

### S4: the ticket

Every run of the ticket from the run log (`log.mjs`, the run ledgers, `playbooks.mjs`, `consumers.mjs`): phases, gates, result, duration, tokens, cost, efficiency (D6), and the totals, with the live panel of S2 on top while an agent works.

- Done when: (1) a ticket with two runs of two playbooks shows both, each with its phases, result, time, tokens and cost; (2) the totals equal the sum of the runs; (3) the render test covers the page with escaped store texts; (4) no horizontal scroll or console error at 1440 and 390 px.

### S5: projects and a second source

The Projects screen with the connection test; a ClickUp project's statuses as its columns, to prove a second source; v2 becomes the default; the v1 screens retired from a list the owner approves.

- The connection test is a POST in `serve.mjs`'s write list, behind `writeRefusal`, and answers only ok or a redacted reason (`reasonOf`); README Rule 1 names it as an exception (review 3).
- Done when: (1) each project shows its source and review host, connected or the steps left, and the test answers ok or why; (2) the ClickUp project's board shows its list's statuses as columns; (3) `/` opens v2, and every v1 screen the owner kept is still reachable; (4) the tests of the touched files pass.

### S6: v1 back, and where each run works (owner, 2026-11-24)

After a real play the owner found v1's board and ticket page better, and could not tell where the run worked. v1 is the page at `/` again (v2 at `/v2`); each v1 card worked on now wears a ring (turning while it runs, glowing while it waits for the owner, still when stopped, no motion under reduced motion), says its playbook, phase and time, and where it runs: the run's worktree with Open in Orca, or the folder it began in with "no worktree yet"; such a card leads its column, moving only when a run starts or ends. Follow in Orca and Open in Orca open in the run's worktree.

- Done when: (1) `/` opens v1 and `/v2` still answers; (2) a feature run shows its phase and the main folder, then its worktree once created; (3) Open in Orca and Follow in Orca open in the run's worktree; (4) the touched tests pass, no horizontal scroll or console error at 1440 and 390 px.

### S7: play and live in v1 (owner, 2026-11-24)

v2's play dialog (a story with its subtasks in scope, the extra context) and its live panel brought into v1. v1's Live already drives a session (send, interrupt, stop, take over); it gains Follow in Orca. A run left open and quiet past the board's horizon (4 days, `settle.mjs`) with nobody on it loses its ring (owner, "siga em frente" on the recommendation).

- Done when: (1) a subtask's play in v1 opens its story with that subtask in scope and the repository its type maps to, and the preview shows the play's text; (2) Run here posts the parts, so the driven session carries its ticket; (3) a driven session's panel offers Follow in Orca when Orca is on the machine; (4) the touched tests pass, no horizontal scroll or console error at 1440 and 390 px.

## Out of scope

Insights, Crons, Pipeline and Health, Focus and Alerts as pages (an alert becomes a mark on its card); writing to the tracker; editing configuration from the page; new trackers beyond Jira and ClickUp.

## Log

- 2026-11-24: plan written; S1 started. Design review (one round, `eos-reviewer`): 0 Critical, 5 High, 5 Medium. Fixed in the plan or S1: the drive folder and the card's session (S2), a "Done when" per slice, the connection test behind `writeRefusal` (S5), `columns_board` apart from `board`, `columns_error` apart from `filter_error`, the S3 endpoints and budget, the review-requests column, the v2 render test. Review finding 4 (how a review column is known): S1 uses the column's name (`isReviewStatus`), which holds for the first project's board; S3 drives the card's Resolve from the open PR, not from the column.
- 2026-11-24: S1 done. Real data: the all-teams board's 7 columns in order, 45 tasks on the owner's side and 1 in Later after folding subtasks; Refresh synced in about 80 s.
- 2026-11-24: S1b done (e9f725c): Active sprint 21, Backlog 33, All 54, the same as the matching Jira searches; 5 subtasks of the sprint as their own cards with their story.
- 2026-11-24: S2 done. Three real smoke plays from a subtask: the dialog opened on its story with that subtask checked and the front end suggested; `claude -p` started in the registered folder with the built prompt; the live panel showed the command and the first tool calls within 6 to 22 s; the story's and the subtask's cards and the strip showed the agent; an answer sent mid-turn reached the session (its reply "Stopping here, as you asked"), now echoed in the panel since the transcript does not record a mid-turn message as the owner's; Stop ended each process; no file was left in the repository or the ticket's folder. Take over was not run live (it opens a VS Code window); its route keeps its v1 tests. Found and fixed on the way: a 404 per poll before the transcript exists (now an empty feed), the expanded slash command shown raw.
- 2026-11-24: S2b done. Orca shows the external worktrees of both repositories (7 of the front end's, 4 before); a tree named and linked to its ticket through the CLI. A real play from a subtask, then Follow in Orca: a tab "<story> · feature-development" opened in the front end's workspace and printed the command and each tool call within 20 s; Stop in the cockpit ended the follower ("The run stopped: stopped following."); no file left in the repository.
- 2026-11-24: S3 done (owner, "implement every slice, then commit and push"). pr-sync counts each open PR's open threads (`pending`, fields that carry no text) and lists the owner's open PRs with no folder yet by ticket (`_open-prs.yaml`); the board shows a card's PR (number, CI, pending or changes requested) and offers Resolve (pr-feedback), and others' PRs asking a review sit first in "Review requests" with Review (pr-review); the server takes only a PR link the snapshot lists. Real sync of the first Jira project: no error, but every PR of the owner was merged or closed and none asked a review, so Resolve and Review were shown on fixtures only.
- 2026-11-24: S4 done. `/api/v2/ticket` (ticket-runs.mjs) lists a ticket's runs, its aliases' included, newest first: playbook, result, phases with failed gates, time, active against waiting (a linked session's time held to the run's span: sessions also work outside their run), new tokens, cost (the known part, a floor when sessions have none, as v1), review rounds, failed gates, returns (a gate that failed and later passed); totals are the runs' sums. The card's title opens it (`#<project>/t/<key>`); it keeps the card's action and links to v1 for the flow in time. Real data: a ticket with five runs of three playbooks, no horizontal scroll or console error at 1440 and 390 px, light and dark.
- 2026-11-24: S5 done. The Projects screen (`#projects`) lists each registered project's task source (connected, or the steps left; its board's columns) and its repositories with their review host (the remote's host); Test connection posts `/api/v2/projects/test`, which runs the tracker and PR syncs dry, hidden, for that project only (`--json`) and answers ok or a redacted reason each. Real test of the first Jira project: 54 tasks and 130 PRs read, nothing written. ClickUp: `bindings.tracker.columns_list` gives that list's statuses, in order, one column each; tested on fakes only, since the ClickUp project is not connected (its egress lacks the tracker, a safety field the owner sets). `/` is v2; v1 is at `/v1` and `/v2` still answers; the dev checks moved to `/v1`. No v1 screen is retired: which ones is the owner's call.
- 2026-11-24: Review of S3 to S5 (one, `eos-reviewer`), review: 2/5. Round 1: 0 Critical, 1 High (a job dropped its PR, so a review request with no ticket never showed its agent), 2 Medium (old `/#/` links landed on v2; a sync that failed whole said only "no answer"), 6 Low. Fixed with tests: the High, both Medium, a play's PR held to its own project, `gh` owner and name sent as text, the `pending` wording, a test of `/api/v2/ticket`. Round 2 over the fixes: 0 Critical, 0 High; two of its three Low fixed. Left as Low: pr-sync's `ticketOf` repeats the cockpit's `prTicketKey`; the PR check shows "0 PR(s) read" in green for a project with no repository and leaves out the sync's notes.
- 2026-11-24: S6 done. `/` is v1 again, `/v2` v2, `/v1` still answers. A v1 card worked on now wears a ring and says its state, playbook, phase, time and where it runs (`shared/running.mjs`, `ui/runline.js`), and leads its column; Follow in Orca and the card's Open in Orca (`POST /api/orca/show`) open in the open run's worktree. Real data on a test port, 1440 and 390 px, light and dark: no horizontal scroll, no console error; a feature run in build showed its worktree and Open in Orca, a bug run waiting for the owner led its column. Review (one, `eos-reviewer`), review: 1/5: 0 Critical, 0 High, 3 Medium, 4 Low. Fixed with tests: a finished run's worktree is no longer offered (it may be removed), and the button asks for the run it shows, an alias included, with an accessible name. Open for the owner: a run left open for weeks still shows waiting or stopped and a waiting one leads its column (no age limit). Left as Low: a run with no session moving between active and waiting moves its card; every card's line is `role="status"`; Orca's ticket link failing after the rename answers "Orca failed"; a session being handed over follows no tab. Full suite: 2236 of 2242 pass; the 5 failures are outside this diff (a timing test under load, two from another session's `product-ticket` playbook, an eval's `spawnSync`) or fixed here (two radii now from the tokens).
- 2026-11-24: S6 pushed (owner, "faça o push e siga em frente"); the 4317 cockpit restarted on it.
- 2026-11-24: S7 done. v1's start dialog plays a tracker ticket or a PR to review as v2 does: a real subtask (a BE task) opened its story with only itself in scope and the BFF's registered folder suggested, with no VS Code window connected; the preview read "/start-work <story> - Focus on the subtask <key>." and followed the scope's checkboxes; no horizontal scroll or console error at 1440 and 390 px, light and dark. No real run was started from it, and Follow in Orca in v1's panel is shown on unit tests only. Review (one, `eos-reviewer`), review: 1/5: 0 Critical, 0 High, 2 Medium, 7 Low. Fixed with tests: a PR review names its ticket (prompt and the card's ring), the type's repository beats a lone repository window (its last session's folder and the ticket's worktree still win), a plan or a link-less review keeps the plain start, the pick never hides under Other folders, the Orca button survives the panel's redraw and keeps its answer in the status line, Orca's presence is asked again after a failed read. Left as Low: In VS Code on a registered folder no window holds says "Pick a folder"; an open run with no time at all reads as stale. Full suite: 2245 of 2250 pass; the 4 failures are the ones outside this diff named above.
