# Plan 043: whose work each card is

Status: all three slices built and reviewed. Owner yes: 2026-11-11, "Move forward with your plan … committed and pushed", on the decision sheet of this session. Size L: three slices. The owner's review of the sheet, over four rounds, is the design review.

## Why

The owner works on tasks that are not theirs: code reviews run from Claude Code with no ticket, and tickets assigned to someone else. The Work board mixes them with the owner's own tasks. The owner wants each card to say whose work it is, and to filter by that.

## Decisions

- D1. Whose work a card is comes from its source of truth whenever one answers: the assignee of a ticket (Jira, ClickUp), the author of a PR (GitHub, Bitbucket), each compared with the owner's own identity in that source. Session signals (a review skill, the owner's commits) count only when no source answers.
- D2. Four groups in the Responsible filter: **You** (the source says it is yours), **Local** (no source to ask: a plan, an ad hoc session, a branch with no ticket or PR; yours by default), each **other person** by name, and **Unassigned in source** (the ticket exists, nobody is on it). "Mine" selects You and Local.
- D3. A Role per card: **owner**, **reviewer** (someone else's PR the owner reviewed), **support** (someone else's work the owner committed to).
- D4. The display name of a ticket's assignee and of a PR's author is recorded, in its own field, in the machine-local `tickets/` of the Vault (git-ignored). This narrows the old "no person reaches the file" rule of the syncs: e-mails, descriptions, comments, reporters and watchers stay out, and their tests stay. Owner yes: 2026-11-11.
- D5. One person with different names in different sources: names that match ignoring case are one entry; an alias map waits until it is needed.
- D6. A manual mark on the card wins over every source. It is kept in the Vault, in `tickets/<subject>/`.
- D7 (slice 1). `remote.yaml` gets, per PR, `author` (display name, else login), `mine` (true, false, or null when the owner's account could not be told) and `role` (`author`, `committer`, `reviewer` or null), all from the sync's own reads. On GitHub the owner is `gh api user`; on Bitbucket, the account `ownAccount` tells from the sessions' branches. GitHub also reads the PRs of `pr-<repo>-<n>` folders that the owner's list lacks (the reviews), as Bitbucket already keeps them. A settled one already held with its author is not read again.

- D8 (assumed, owner silent). The Responsible and Role filters are one board-wide group, next to the per-project Filters groups of shared/filters.mjs; "Mine" selects You and Local across every project.
- D9 (slice 2). `_tracker.yaml` gets `cited`: per ticket id, title, status, category, url, `assignee` (me, other, none, or null when it could not be read), `owner` (the other assignee's display name) and `read` (the last try). At most 40 reads per project and sync, never-read first, then the longest unread; a done ticket already held is not read again. A ClickUp own id (`CU-<id>`) is cited from the project's own folders only, and a task of another workspace is dropped (R-ACCT-01).

- D10 (slice 3). The rule is `shared/ownership.mjs` (pure): the owner's mark; else a task on the owner's tracker list is You and a plan's task Local; a ticket off the list takes the tracker's `cited` answer from any project's source; a `pr-<repo>-<n>` row takes its PR's `mine` and `author`; with no answer, a review skill in its sessions (`row.reviewed`, server side, since the page snapshot carries no skills) makes it someone else's review; else Local. Someone else's work is support when the owner committed to it (commits, or a PR role `committer`), a review when the owner only reviewed it; a ticket defaults to support, a PR folder to review. The mark is `owner.yaml` in the task's existing Vault folder, written by `POST /api/owner` (`owner-mark.mjs`) behind the cockpit's write token.

## Slices

1. PR origin (`tools/pr-sync`): D7. No cockpit change: the cockpit's reader ignores the new fields until slice 3.
2. Ticket origin (`tools/tracker-sync`): the tickets the sessions cite that are not on the owner's list are read by key, and the file records their assignee's display name and `assignee: me | other | none`, so a ticket of the owner's that went to Done stays the owner's.
3. Cockpit: the classification (manual mark, then source, then session signals, then Local), a chip on each card ("Ana Souza · reviewer", "Local · plan 043"), the Responsible and Role filters as one board-wide group next to the per-project Filters group, and the manual mark.

Out of scope: writing to any source; sources other than GitHub, Bitbucket, Jira, ClickUp and plans (they fall to session signals); screens other than the Work board.

## Done when

1. A review run by hand with no ticket shows the PR's author and the reviewer role, read from the code host (slice 1: fake-host tests; slice 3: the served cockpit).
2. A ticket of someone else's shows its assignee, and a ticket of the owner's in Done stays You (slice 2, Jira and ClickUp tests).
3. A local plan session with no source is Local and in "Mine"; a ticket with no assignee is Unassigned in source, not in "Mine" (slice 3 tests).
4. The Responsible filter lists the people of the cards on screen with counts, combines with Role and survives a reload; the slices' tests pass, and the syncs still write no e-mail, ticket text or comment.

## Coordination

- engineering-os-95 owns, uncommitted, `tools/tracker-sync/*` and the cockpit files slice 3 needs (`shared/{tasks,filters,stages}.mjs`, `web/js/ui/{flowboard,taskfilters}.js`, `main.js`, `index.html`, `contract.mjs`, `sources/vault.mjs`). Slices 2 and 3 wait for its commit; filters.mjs and taskfilters.js change only after asking it.
- engineering-os-ac does not touch `tools/pr-sync`, but its new `pr-refresh.mjs` runs `sync.mjs --every 15`: that flag keeps working.

## Log

- 2026-11-11: read-only investigation, four rounds of owner answers, owner yes. Peers 95 and ac answered with their files.
- 2026-11-11, slice 1 built: `tools/pr-sync` writes `author`, `mine` and `role` per PR, and reads GitHub review folders the owner's list lacks. Tests: `tools/pr-sync/sync.test.mjs` 27/27 (4 new tests went red first; 3 old ones were updated for the new record fields and for the fake `gh` answering `api user`, with no assertion loosened); `tools/run-log/log.test.mjs` 47/47. Real sync on this machine (confirmed): 53 PRs on task folders are the owner's (`author`); 22 in review folders are someone else's with role `reviewer`; 4 in review folders are the owner's; every one has an author. The full suite runs once, at the plan's end.
- 2026-11-11, review 1/5 (independent, read-only): 0 Critical, 0 High, 1 Medium, 4 Low. Fixed: review reads count against the history budget (Medium); a held PR is reused only when `mine` is known; one folder per PR, the name's folder first; the two untested paths got tests. Left: a PR that can never be read is noted at every sync (Low, expected).
- 2026-11-11: the owner said "implemente todas as fatias e me retorne pronto": yes to slices 2 and 3 in one go. Question 2 of the slice 1 hand-back (where the Responsible and Role filters go) was not answered: **assumed** the recommended option, one board-wide group next to the per-project Filters groups (D8). The owner can revert it.
- 2026-11-11, slice 2 built: `tools/tracker-sync` writes `cited` (D9). Tests: `tools/tracker-sync/sync.test.mjs` 49/49 (the plan 043 tests were written before the code; their red run was not recorded); `tools/cockpit/tracker-refresh.test.mjs` 9/9. Real sync of the Jira project (confirmed): 43 open tasks of the owner's; 39 cited tickets, of which 33 are someone else's with a name, 3 the owner's in Done, 3 unassigned. The ClickUp project is not connected (its egress lacks `tracker:clickup-api`), as before this plan.
- 2026-11-11, slice 2 review 1/5: 0 Critical, 0 High, 2 Medium, 4 Low, all fixed. Medium: a `CU-<id>` folder of another project could make one company's token read another company's task (now own ids come from the project's own folders only, and a task of another workspace is dropped); unreadable keys could hold the 40-read budget for good (now never-read first, then the longest unread, and an unreadable one stays as an id with no assignee). Low: the record keeps the asked key; a listed ClickUp task's own id is not cited again; `team_id` encoded; tests for the budget, the rotation, a failed identity and the workspace rule.
- 2026-11-11, slice 3 built: the cockpit's rule (D10), the chip and its mark menu on each Work card, the board-wide Responsible and Role group (D8), `POST /api/owner`. Tests: `shared/ownership.test.mjs`, `owner-mark.test.mjs` and `web/js/ui/ownership.test.mjs` written before the code (their red run was not recorded). Full suite once (confirmed): 1799 tests, 4 failures; 2 were this slice's (a fixture snapshot lacked `cited: []`; a menu word, "Nobody's", broke the tasklist test's ban on "Nobody", now "Unassigned") and are fixed; 2 fail the same way on the base copy and are not this plan's ("review: a huge message is cut before it is redacted", "the run contract stays under its ceiling in bytes"). Served on the real Vault, read by a headless browser (confirmed): Responsible lists Mine 119, the owner's tracker tasks, Local, four people by name and "Unassigned in Jira"; Role lists Owner, Reviewer and Support; "Mine" leaves only You and Local; no console error; no sideways scroll.
- 2026-11-11, slice 3 review 1/5: 0 Critical, 0 High, 2 Medium, 4 Low, all fixed. Medium: the code host's answer counted only on `pr-` folders (now any row the tracker did not answer takes its PRs' `mine` and author before the session signals); a session filed under another project lost its task (now its own project first, then any). Low: the snapshot is rebuilt after a mark; the mark menu shows only on a task with a Vault folder (`markable`); a picked role with no card shows at 0; tests for a mark with a wrong token or no folder, and for picks surviving a reload. The fixes' tests were written with the code, not before. After them: the affected tests 148/148 (1 skipped, symlinks, not this plan's); served again, You 45, Local 74, no console error.
