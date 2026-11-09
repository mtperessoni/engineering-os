# Plan 032: Work and the board read each project's source of truth, in flow order

Status: approved 2026-11-08 ("Sim", on the decision sheet: D1, D2, D4). Slices 1 to 3 done; the code of slices 4 and 5 done and tested offline; their live checks wait for D3. Committed with plan 030 on the owner's "pode fazer", because they share files; not pushed. D3 and D7 open.
TICKET-A stands for a real ticket of project `a`; Core holds no client keys, and the Vault's inbox maps it.
Size: L (five slices over a tool, the model, the board and the ticket page). The owner reviewed the direction on a mock from real data on 2026-11-08 ("Pode seguir em frente").

## Why

Owner request, 2026-11-08: tasks per project should read in the order of the work (Pending, In progress, Code review, Merged), and a ticket or plan should show what already happened, what was implemented, what is pending and its status, more visually than the current timeline. This is a new "v2"; the current screens are its base.

Owner's rule, the same day: **Work and the board connect to each project's source of truth.** For some projects that is the plans in the repository, for others ClickUp tickets, for others Jira tickets. The second way of loading is the context that exists today (sessions, runs, notes, PRs), which says what happened on a task.

## Diagnosis

Measured on the live snapshot of 2026-11-08. Confirmed unless marked.

- **The board shows only what was worked on.** `viewWork` and `viewProject` draw `S.snap.subjects`, which come from sessions and runs. A task nobody started has no row.
- **The columns answer another question.** Problem, Needs you, Working, Left open and Done say what a task asks of the operator, not where it is in the flow. Both are needed: in `a`, 17 tasks would sit in In progress, none with an agent working and 16 with no conclusion.
- **The source is connected nowhere.** `a` binds Jira and waits for a token and egress (plan 027 D4, D7). `b` binds ClickUp, with no adapter. `c` and `engineering-os` say `tracker: { kind: none }`, so no plan that nobody started can appear.
- **A plan's title comes from the wrong repository.** `planTitles(core)` reads only Core's `changes/`, and the model matches by number across projects. So `b/plan-029` shows Core's title "029 states that say what is true" (11 such rows in `b`), and all 7 plan rows of `c` have no title. This breaks the owner's rule today.
- **A plan's status has no one shape.** Core's 31 plans: 13 approved, 7 done, 1 proposed, 4 in free words, 6 with no status line. The 5 newest plan folders of `c` sampled have no status line; `c` keeps an `archive/` of 9 plans.
- **A tracker status cannot place a card.** In `a`, 6 of the 15 tasks with a status contradict their PR, for example "Tarefas pendentes" with an open PR. Probable: some are stale, since the status comes from transcripts.
- **Rich history is rare.** Tasks with notes, runs and an AC matrix: `a` 2, 3 and 3 of 62; `b` and `c` none; `engineering-os` 45 notes, no runs. Commits are the only evidence most tasks have.
- **Code review is partly inferred.** 20 tasks have stage `pr` with no PR record (13 in `b`, 6 in `c`, 1 in `engineering-os`).
- **An AC matrix has no fixed columns.** `bug-resolution` has no `Kind` column, so reading by position gives wrong counts. Found while building the mock.

## Design

**One list per project, one shape.** A project's source is `bindings.tracker.kind` when it is `jira` or `clickup`. A project whose work is numbered in its repository adds `bindings.tasks: { source: plans, repo: <repo key>, dirs: [changes] }` and keeps `tracker: { kind: none }`, because the run contract gives `kind: none` a meaning for playbooks. A project with neither (`personal`, `_unregistered`) shows its context only, and says so.

**Plans are read live; a tracker's list comes from `tools/tracker-sync`.** `sources/vault.mjs taskSource` gives the snapshot one record per project (`sources`). For plans, `sources/core.mjs planTasks` reads the bound folders at most once a minute: no token, no egress, no model, and no copy in the Vault, which suits restricted `c`. Each task has id `plan-NNN`, title from the plan's first heading, status from its `Status:` line when it has one, and category `done` for a folder under `archive/` or a status that starts with done or closed. Only those fields leave the file, never a plan's body. This replaces the `plans` adapter of the first draft: a file would only have gone stale.

**The join** is plan 027's `shared/tasks.mjs`: the source's list, with today's context joined by key. A task in the context and not in the source keeps its card, tagged "not in Jira" (or the project's source), only while it is active: a tracker list holds open tasks, so finished work would flood that tag. Plan titles resolve in the task's own project.

**The column comes from evidence, first match wins** (`shared/stages.mjs`, pure and tested):

1. An open or draft PR: Code review. With no PR record but stage `pr`: Code review, dashed, "probable".
2. A merged PR: Merged / Done.
3. The source says done, or a run or note closed it with nothing left: Merged / Done.
4. Confirmed work on it (session, run, branch, commit), or the source says in progress: In progress.
5. Otherwise: Pending.

A status that disagrees shows on the card as a sentence, and never moves it. Testing and Released are tags on a merged card.

**The board.** A new `ui/flowboard.js`, chosen by the existing "Group by" control, so Work and the project page get it at once: Flow, State, Feature. Column heads are numbered chevrons. Each card keeps today's state chip and edge colour, and adds the source's status, idle time, PR with CI and review, and an AC bar when a matrix exists. Merged shows the last 14 days and folds the rest. A pending card links to the tracker, or to the plan. Each project shows its source and how fresh it is, or "not connected" and what is missing, never an empty column as if nothing were to do.

**The ticket page** adds to plan 030's story and does not replace it. A flow rail with time in each column; four answers (where it stands, asked, implemented, pending), each naming its source; one time axis with lanes for flow, sessions, commits, runs, the PR and notes; one square per criterion, read from the matrix by its header. The text is verbatim: PR title, commit subjects, the note's `did` and `left`, the report's sections (`sources/runs.mjs`). A block with no data does not draw, and a missing "pending" says "not recorded", never a guess.

## Slices

1. **The source of truth, on plans** (90 min). `planTasks`, `taskSource`, `bindings.tasks` for `c` and `engineering-os`, `shared/tasks.mjs`, and plan titles by project with their test. Done when:
   - offline tests cover each status shape, `archive/`, a plan with no heading, and that no body reaches the file;
   - `engineering-os` lists all its plans and `c` lists its plans with their own titles;
   - `b/plan-029` no longer shows Core's title.
2. **The flow board** (90 min). `flowColumn`, `ui/flowboard.js`, the source's line, Flow in "Group by", and each task's repositories with a filter by repository (plan 027 D8). Done when:
   - a test covers each rule above, and a status that disagrees does not move a card;
   - on the real data TICKET-A is in Code review, and a proposed Core plan with no work is in Pending;
   - `dev/layout-check.mjs` is clean at 1440 and 390, light and dark.
3. **The ticket page** (120 min). After plan 030 lands. Done when:
   - TICKET-A shows 47 of 51 ticket criteria and its four answers inside the first 900 px, measured headless;
   - a task with commits only draws no empty block and says "not recorded";
   - a matrix with and one without `Kind` both count right.
4. **Jira live** (45 min), plan 027 slice 1's open check, plus the refresh: `/api/tracker` starts the tool hidden when a list is older than 15 minutes (plan 027 D3), moved here from slice 1 because no list needs it before a tracker connects. Needs D3. Done when `sync.mjs --project a` writes as many tasks as Jira counts for the same query, with no description, comment or person in the file, and they appear in Pending.
5. **ClickUp** (75 min), plan 027 slice 4's adapter. Needs D3. Spike first: the API and the token's rights. Done when the tests pass offline over a fake HTTP and `b`'s tasks appear on the board.

Each slice ends with a progress report and stops (R-DEL-02). One review over the combined diff (R-REV-01). The full suite runs once against a baseline taken before slice 1: the tree holds other sessions' work.

## Decisions

- D1 (owner, 2026-11-08): the source of each project: `a` Jira, `b` ClickUp, `c` and `engineering-os` their plans. `b`'s plan rows stay context, with no title borrowed from Core.
- D2 (owner, 2026-11-08): editing `bindings` of `c` and `engineering-os` from this Core session (R-PROJ-01), and reading the titles and status lines of `c`'s plans, a restricted project. That block and those lines only.
- D3 (open, needs the owner's explicit yes, R-SAFE-01): `tracker:jira-api` in `a`'s `egress` and a ClickUp API entry in `b`'s; the owner creates the tokens and puts them in the secrets file outside every repository (`tools/tracker-sync/README.md`; the owner chose a file over user variables on 2026-11-09). Values never go through chat. Until then slices 4 and 5 wait, and those projects say "not connected".
- D4 (owner, 2026-11-08): evidence decides the column; the last column is Merged / Done, with Testing and Released as tags; Flow becomes the default in "Group by", State and Feature stay until the owner retires them.
- D5 (owner, 2026-11-08): the second way of loading is the context that exists today, joined onto the source's list.
- D6 (owner, 2026-11-08, "Referencie pelo nome dos repositórios"): the owner reads a project by its repositories' names. Done: each `project.yaml` `name` says them, the id badge is gone from the rail and the project page, sessions speak by name. Not done, and open if the owner still wants it: renaming the ids. An id must not be a registered term, and `terms-derive.mjs` refuses one that is, so client names stay out of paths, settings and allowlists (plan 001 D3). Changing that is a safety net (R-SAFE-01), and tracked Core files such as this plan keep the ids for the same reason.
- D7 (open): `c` also numbers work in `specs/` (16 folders). Only `changes/` is bound; adding `specs` to `dirs` is one word if the owner counts them as its source.
- D8 (closed by the owner, 2026-11-08, logged in plan 030 too): the four answers above the move panel pushed the story of `a/TICKET-A` to 1,128 px at 1440. Plan 030 asked for the story first; this plan's slice 3 asked for the answers first. The owner chose a switch on the page (`ui/order.js`): "Summary first", the default, or "Story first", and `dev/ticket.e2e.mjs` checks each promise in its own order.

## Relation to other plans

- Plan 027: slice 1's tool, its fields and its join stay. This plan takes over its open slices 2 to 4, and the board replaces the list `#/tasks` of its slice 2. Its status is updated when this delivery starts. D1 to D3 of 027 and "Today" pins are not lost: pins become a filter if the owner still wants them.
- Plan 030 (engineering-os-ee, uncommitted): its session asked that `views/ticket.js`, `ui/move.js`, `ui/story.js`, `ui/stage.js`, `ui/task.js`, `ui/session.js`, `css/ticket.css`, `css/kit.css`, `main.js` and `index.html` stay untouched until it reports done. Slice 1 touches none of them.
- Plan 028: `ui/taskboard.js` and `shared/stages.mjs` are the base; the new rule is added beside `workState`, which stays.

## Out of scope

Writing to a tracker; a summary by a model; playbooks writing findings in a structured form (a later delivery; until then findings show as the report says them); retiring the State board; ranking the day.

## Files

New: `tools/cockpit/shared/tasks.mjs`, `sources/plans.test.mjs`, `sources/matrix.test.mjs`, `tracker-refresh.mjs`, `web/js/ui/flowboard.js`, `web/js/ui/answers.js` (with the lanes planned as `ui/lanes.js`), `web/css/flowboard.css`, and their tests.

Changed: `tools/tracker-sync/` (uncommitted, plan 027), `sources/core.mjs`, `sources/vault.mjs`, `model.mjs`, `contract.mjs`, `shared/stages.mjs`, `serve.mjs`, `ui/taskboard.js`, `ui/tasklist.js`, `ui/parts.js`, `views/rail.js`, `views/project.js`, `views/ticket.js`, `index.html`, `tools/cockpit/README.md` and the PRD's CKP-PRIN-03. In the Vault: `bindings` of `c` and `engineering-os`, and `name` of `a`, `b` and `engineering-os`.

## Log

- 2026-11-08: plan written from the mock and the owner's rule. Read-only so far, except this file. `b` and `c` were read for their plan folders' names and status lines only, on the owner's request about each project's source.
- 2026-11-08: the owner approved ("Sim") and asked for repository names over letters (D6). Baseline at `5e7029d` with other sessions' work in the tree: 503 tests, 502 pass, 1 skipped, 0 fail.
- 2026-11-08: slice 1 done, about 45 min. Red first, on the missing modules and the id badge. Cockpit and tracker-sync tests: 521, 520 pass, 1 skipped, 0 fail.
  - Live, `buildSnapshot` on the real Vault: `engineering-os` 32 plans (7 done, 5 under way, 20 to do; 6 have no status line: 001, 003, 007, 008, 010, 015); `c` 32 plans (9 archived), with its own titles; `a` and `b` report `not_connected`, "not read yet". `b`'s 12 plan rows now have no title, none of them Core's.
  - `c`'s rows plan-031 and plan-038 stay untitled: no such folder exists in its `changes/` or `archive/`.
  - `redactText` takes an ISO date for a phone number, so `planTasks` judges only the text around a date. The shared function is unchanged.
  - Deviation: a stray `terms-derive.mjs --help` ran the tool, which has no help flag, and rewrote `<Vault>/local/terms.txt` at 17:46. It is generated from the `confidential_terms`, which did not change, and is git-ignored. Probable: no change in content; there was no copy to compare with.
  - The cockpit on 4317 runs the old `model.mjs` until it restarts, so its titles and `sources` are not live there yet.
- 2026-11-08: slices 2 to 5, in the owner's absence ("Implemente todas as fatias", "Rode em hyper mode"). Nothing committed or pushed.
  - Slice 2, met. Tests cover each column rule and a disagreeing status that does not move a card. Real data, own server on 4473: `a/TICKET-A` in Code review; `plan-002` (status approved, no work) in Pending. No proposed plan is free of work today, so an approved one stands in for the check. `dev/layout-check.mjs`: 0 findings at 1440 and 390, light and dark.
  - Slice 3, met. `a/TICKET-A`: 47 of 51 ticket criteria and the four answers end at 527 px at 1440, 60 squares, no console error. Tests: commits only draws no empty block and says "Not recorded"; a matrix with and one without `Kind` both count right. `stageStepper` stays for the cards and `stage.test`; on the ticket page the flow rail replaces it, and the thin stepper is gone from that page by design.
  - Slice 4, code met, live check not. The reader starts hidden, one at a time, stops at 120 s and with the server. Live, without network: `a` and `b` now say `not connected: project.yaml egress does not allow ...`, exit 1. CKP-PRIN-01 and CKP-PRIN-03 say so.
  - Slice 5, code met, live check not. Offline over a fake HTTP. Not built, from plan 027 slice 4: the one-click link in `tickets/_tracker-links.yaml`, and `aliasOf` and `log.mjs` still read only keys shaped `[A-Z][A-Z0-9]+-\d+`, so a `CU-<id>` branch does not link by itself. Those wait for a live list to test against.
  - review: 1/5, an independent read over the combined diff. One High, fixed and tested: a task its source lists as open vanished under "Recent only". Ten Mediums fixed: statuses not counted, kinds with no column, escaped pipes and later tables, a free-form matrix, "none" read as work left, an old report outliving a newer note, the page's column against the board's, a row counted twice in Resolved, a transcript's status called the tracker's, a start date shown as Done. Seven have a test; the Resolved count, the status wording and the Done date do not. Four Lows fixed too: closing words of a plan's status, an unknown ClickUp type, the time axis's ends, a PR with no CI. Left, all Low: a report's lists are cut at 8, so its count can undercount; a GET starts the reader, at most once per 15 minutes, and the tool still checks egress first; `plan-<folder>` ids and `path` are not redacted; dates in tracker titles are redacted; a timeout records no reason.
  - Full suite once (`tools/**/*.test.mjs`): 1182 tests, 1178 pass, 1 skipped, 2 fail. `no-window` was this plan's spawn, fixed and rerun green. `message.test`'s time limit failed under the full load, took 1519 ms, and passes alone: not this plan's. `dev/ticket.e2e.mjs`: 23 ok, 2 fail (D8).
  - Deviation: `leftOf` moved from `progress.mjs` to `shared/vocab.mjs`, by script, so the page can use the one rule; `progress.mjs` still exports it.
  - Under "Recent only", engineering-os reads 1 Pending, 41 In progress, 5 Done: almost every plan has had a session. That is the rule as written (work moves a task out of Pending), and it may be more than the owner wants to read.
