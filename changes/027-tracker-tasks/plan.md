# Plan 027: the owner's tasks in the cockpit, joined to the work running on them

Status: approved 2026-11-08 ("Implemente"). Slice 1's tool is built and tested offline; its live check waits for D4 and D7. Slices 2 to 4 moved to plan 032, whose board replaces the list `#/tasks` (owner, 2026-11-08).
TICKET-A, TICKET-B and TICKET-C stand for real tickets of project `a`; Core holds no client keys, and the Vault's inbox maps them.
Size: L (a new tool, a new view, the Vault's bindings and a change to CKP-PRIN-03). Design reviewed by the owner on the decision sheet, 2026-11-08 ("Perfeito, podemos seguir em frente").

## Why

Owner request, 2026-11-08: start the day from the tasks to do in each project, pulled from the tool that project uses (Jira, ClickUp, …) under that project's account, and follow each task's progress against the sessions and playbooks running on it: where the work is, what already ran, the timeline.

The cockpit knows what is running, not what is to do. A read-only check on 2026-11-08, with the owner's Jira account on project `a` (confirmed unless marked):

- `assignee = currentUser() AND statusCategory != Done` returns 43 issues. The MCP's answer is 100,987 characters even with 8 fields asked (2,349 per issue; 317 in the file this plan writes). Read by a model, that is about 25k tokens for one project, re-read on every later turn (probable: 4 characters per token).
- None of the 43 has a due date, so the tracker cannot say what is for today. By status category 25 are in progress and 18 to do, too many to be a day's list. Status names mix languages ("Dev In-Progress", "Em andamento"), so a program cannot read them. The category is the workflow's own and can surprise: "Triage" is in progress and "Dev Review" is to do. So the row always shows the status name beside its section.
- 4 of the 43 have a subject (`buildSnapshot`). A task with no work is the common case, and a subject folder per task would flood the boards.
- TICKET-B has live sessions under `a` and under `engineering-os`, so the join goes by key across projects.
- TICKET-C has a live session and is not on the list. Probable: done, or assigned to someone else.
- Project `b` binds ClickUp and none of its 31 subject folders carries a ClickUp id. Not tried live: the ClickUp connector is not authorized in the session that ran this check.
- `log.mjs` and `aliasOf` (`progress.mjs`) read keys shaped `[A-Z][A-Z0-9]+-\d+`, so an alphanumeric ClickUp id does not pass them. The join starts from the ids the tracker returned instead.

## Design

**A tool, not a skill** (D1). Zero model tokens per refresh, the same answer every time, tested offline.

**`tools/tracker-sync/sync.mjs`** copies `tools/pr-sync/`: Node standard library, one adapter per `tracker.kind`, `--project <id>`, `--dry-run`, never writes to the tracker.

- **Binding.** `bindings.tracker` gains `site`, `user_env`, `token_env`, an optional `base` (a scoped token is read through Atlassian's gateway), and for ClickUp `team`. Only names of variables live there; the values stay in Windows user variables. Addresses must be `https` on the adapter's host list, so a credential cannot be sent elsewhere (as pr-sync does for Bitbucket).
- **Egress.** The project's `egress` must name the tracker's API (`tracker:jira-api`), or no call goes out. It is a C0 safety field (D7).
- **Identity.** The token is the person: `currentUser()` on Jira, `/user` on ClickUp. No email to configure, so one account per project works without extra fields.
- **Output.** `<Vault>/projects/<project>/tickets/_tracker.yaml`, git-ignored like `remote.yaml`, one line per task: id, title (redacted and cut like the run log's), status, category (`todo`, `doing`), priority, type, due, version, parent, updated, url. No description, comment or person (contract §4a). It is a file, so `subjectDirs` does not take it for a subject, and the tool never creates a subject folder.
- **Failure.** A failed read keeps the last list and adds `error` and `failed_at`; `synced_at` still says when the list is from. A missing variable gives a "not connected: set X" state. A variable set after the server started needs a cockpit restart, and the message says so.

**When it runs** (D3): when looked at. `GET /api/tracker` answers from the files and, when a project's file is older than 15 minutes, starts the tool hidden (`windowsHide`), one at a time, with a timeout; `POST /api/tracker/refresh` passes `writeRefusal`, for the Refresh button. No scheduled task and no new hook. The child stops with the server (R-OPS-01).

**The join** (`shared/tasks.mjs`, pure, tested): `tasksOf(snapshot, tracker, { pins, now })`, per project with a tracker.

- **Link and certainty (CKP-PRIN-04).** `confirmed`: a subject in any project named by the id, or a subject or session branch that contains it. `probable`: a session only mentioned it (the model's `mentioned`). `manual`: the owner linked it (slice 4).
- **Row state.** Plan 028's `work_state` of its linked rows, the most urgent one (`WORK_STATE_WORDS`, `shared/vocab.mjs`), else `not started`. Run, gate and progress come from the run's existing fields. Plan 028 keeps rows per project, so this join goes by key across projects itself.
- **Repositories (D8).** Each task lists the repositories it touches, each with where the fact came from, first match wins: the run's `repos` (key, branch, worktree), `confirmed`; a PR in `remote.yaml`, `confirmed`; a session whose branch contains the id, `confirmed`; a session filed under the task with its `repo`, `probable`. Only repositories in the project's `repos` count, so a session run from Core about a ticket does not make Core one of its repositories (TICKET-B has such a session). A task no work touched says "no repository yet", never a guess. `#/tasks` filters by repository.
- **Sections.** Today: pinned, or a session at work or asking (D2). In progress: `doing` with no such session. To do: `todo`, folded. Not on your list: a subject with an open session whose key has the project's prefix and is not on the list.

**The view** (`web/js/views/tasks.js`, `#/tasks`, built like `#/crons`): a section per project with its tool, "updated n min ago" or "out of date since …", and Refresh. A row opens the existing ticket page. Pins are per browser, like the board's pins. The timeline is plan 025 slice 3, never a second one.

## Slices

1. **The tool, on Jira** (60 min). Spike: the search endpoint and the token type against the real API, then `sync.mjs` with tests over a fake HTTP, the binding of `a`. Done when:
   - the tests pass offline, including a refused `base`, a missing variable and a failed read that keeps the list;
   - `sync.mjs --project a` writes as many tasks as Jira's count for the same query, with no description, comment or person in the file.
2. **The join and `#/tasks`** (90 min). `shared/tasks.mjs`, `/api/tracker`, the view, the pins, CKP-PRIN-03 in the PRD. Done when:
   - a model test over the fixture covers each link kind, each section and one ticket with sessions in two projects, as one row;
   - a model test covers each repository source, a Core session that adds no repository, and a task with none;
   - on the real data TICKET-A lists its two repositories, and TICKET-B lists its own and not Core;
   - a render test passes, and the real screen is checked at 1440 and 390 px, light and dark, with no horizontal scroll and no console error;
   - TICKET-B shows both projects' sessions and its gate on the real data.
3. **The ticket page and the mismatches** (45 min), after plan 025 slice 3 and plan 028 (which took over 025 slice 4). The tracker's status at the head of the ticket page. A mismatch shows on the row as a sentence, no new alert: the run is done and the tracker says in progress; a run is active and the tracker says to do; the tracker says done and a session is open. Done when a test covers each mismatch and TICKET-B's page shows status and timeline.
4. **ClickUp** (45 min). The adapter, the binding of `b`, the one-click link kept in `tickets/_tracker-links.yaml`, and `CU-<id>` branches (D5). Spike first: the API, and whether a personal token has a read-only form (probable: it has none). Done when:
   - the tests pass offline over a fake HTTP;
   - `b`'s tasks show on `#/tasks`, a `CU-<id>` branch links by itself, and a manual link survives a reload.

Each slice ends with a progress report and stops (R-DEL-02). One review over the combined diff (R-REV-01). The cockpit suite's baseline is taken before slice 1: the tree holds other sessions' work.

## Decisions

- D1 (owner, 2026-11-08): a deterministic tool with a token per project, no skill. A skill may come later to read `_tracker.yaml` on request ("prioritize my day"); not in this plan.
- D2 (owner, 2026-11-08): Today is what the owner pinned plus what has a session at work or asking.
- D3 (owner, 2026-11-08): the refresh runs when the cockpit looks. CKP-PRIN-03 gains this one exception: the tool reads the tracker the project binds, and sends only the query and the credential.
- D4 (open): the owner creates the tokens and sets the variables. Atlassian, read-only, for slice 1's live check; ClickUp for slice 4's. Values never go through chat or into a file.
- D5 (owner, 2026-11-08): from now on, `b`'s branches carry `CU-<id>`; older work links by hand.
- D6 (owner, 2026-11-08, "Implemente" on the plan that asked for it): editing `bindings.tracker` of `a` and `b` in the Vault from this Core session (R-PROJ-01). Those two blocks only.
- D7 (open, needs the owner's explicit yes, R-SAFE-01): adding `tracker:jira-api` to project `a`'s `egress`, a C0 field D6 does not cover. Until then the tool reports `not connected` and sends nothing.
- D8 (owner, 2026-11-08): tasks must be related to repositories. Part of slice 2's join and view.
- Out of scope: writing to a tracker; starting a playbook from a task; ranking by a model; listing plans for projects with no tracker (`c`, `engineering-os`); changing the run log's key rules.

## Files

New: `tools/tracker-sync/`, `tools/cockpit/shared/tasks.mjs`, `web/js/views/tasks.js`, `web/js/ui/tasks.js`, `web/css/tasks.css`.

One entry each in files other sessions own, by exact-string edits and after telling their owners: `serve.mjs` and the ticket view (plan 025), `routes.js`, `rail.js`, `main.js`, `api.js`, `index.html`, `render.test.mjs`. Also `tools/cockpit/README.md` and the PRD's CKP-PRIN-03.

## Log

- 2026-11-08: plan written from the decision sheet the owner accepted. The order against plans 025 and 026 is being agreed with sessions engineering-os-a1 and engineering-os-d7.
- 2026-11-08: a1 answered, no conflict.
  - Plan 025 slices 3 and 4 are as written, not started and undated, and their order may change. So slice 3 here builds on their "Done when" lines, not on code, and waits for a1's message that each landed.
  - The block beside `/api/crons` in `serve.mjs` is free; a1's POST routes go near `/api/continue` and `/api/open`.
  - The five states (asks you, working, to review, stalled, done) are not in `shared/vocab.mjs` yet; a1 will say when they land, and the rows then reuse them. `not started` stays a tracker-row state and never appears for a session.
- 2026-11-08: the owner closed the design session. The plan is not approved and no code exists.
  - Handoff. Left: all four slices. Next step: the owner's yes on this plan and on D6, then slice 1. Open: that yes, D4 (the tokens), and d7's reply, which was asked for only if something must wait.
  - Plan 026's inbox lesson says By topic's removal left `data-pin` with no renderer, so the board's pins may be dead. Slice 2 keeps its own pin state and action, and does not lean on the board's.
- 2026-11-08: the owner approved ("Implemente"). Slice 1 built, its live check open.
  - `tools/tracker-sync/`: `sync.mjs`, 20 tests (red first, on the missing module), README. Offline run of those tests with `which-lite` and `no-window`: 42 pass, 0 fail. 13 mutations of the safety rules on a temporary copy all fail a test; the first pass left two gaps, now closed (the gateway as `site`, a repeated token on an empty page).
  - Added to the design from field reports on `/search/jql` (not tried live): `isLast` is unreliable and a page can repeat, so a list ends only on a missing token and a repeat fails; a search can answer an empty 200, so the identity is proved at `/myself` first.
  - Replay of the real Jira answer saved on 2026-11-08 through `taskRecord` and the YAML: 43 of 43 tasks, an exact round trip, 317 characters per task (25 `doing`, 18 `todo`). The 215 on the decision sheet was a first estimate from six of the eleven fields. This is not the live check: that answer came through the MCP.
  - Binding of `a` edited (D6). `sync.mjs --project a --dry-run` answers `not connected: project.yaml egress does not allow tracker:jira-api`, exit 1, no call out, no file written.
  - Corrected: the "about 18 in progress" under Why came from status names; the category says 25.
  - Baseline before the slice: 377 tests, 375 pass, 1 skipped, 1 fail (`separated lists of store text are escaped once`, another session's edits in the tree). No existing file changed in Core, so the full suite waits for the end of the delivery.
  - Plan 028 (engineering-os-14) took over plan 025 slice 4 and changes Work into `ui/tasklist.js`. The tracker list stays apart (`#/tasks`: what is assigned, worked or not); slice 2 is to reuse its row and states.
- 2026-11-08: the owner asked for tasks tied to repositories (D8), and to look for an Atlassian token in the client repository and test it.
  - Token: not found and not tested. Windows variable names show only `BITBUCKET_USER` and `BITBUCKET_TOKEN`. The next step, scanning the client repository's files for variable names and checking the tokens' prefix, was denied by the permission check as credential exploration, and was not retried another way. `BITBUCKET_TOKEN` was not used against Jira. Probable that it would not serve: `tools/pr-sync/README.md` says it cannot read the account.
  - Repositories: a live snapshot holds `run.repos`, `session.repo`, `session.cwd` and `session.branches`. TICKET-A's run has two repositories; TICKET-B has a session whose folder is Core, hence the filter in D8.
  - engineering-os-14: plan 028 does not merge across projects, and asks the owner about it as an open decision. Stable row fields: project, subject, aliases, alias_how, work_state, linked_sessions; `SECTION_OF[work_state]` in `shared/stages.mjs`; the words are in `shared/vocab.mjs` now. `ui/tasklist.js` will export `taskLine({ word, title, href, key, says, facts, side })` with plain values, so "not started" is this plan's to pass.
