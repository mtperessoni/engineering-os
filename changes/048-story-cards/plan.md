# Plan 048: a story is one card; reviews and the full width

Status: done 2026-11-11 (dfe1ea1, 81b719c, 95781dc, 3cce42d; committed on main, not pushed by this session). Owner's yes, 2026-11-11: "Perfeito, vamos seguir em frente" on this session's decision sheet (subtasks fold into their story), with two points added in the same message: Tickets gets Code review and Waiting review columns, and `main` loses its 1480 px cap; everything committed on main, no PR. Size L: three slices. The owner's review of the proposal is the design review. It builds on plan 047 (Tickets and Sessions).

## Why

- A Jira subtask (project `a`: "FE Task" under a "História") shows as its own card, its story as another, and nothing ties them: the tracker sync keeps only the parent's key, so the read model takes every parent for an epic ("feature: ..."). A session on the subtask never shows on the story. The story is what is delivered (its criteria, review, QA and release), so the owner works on the story; the subtasks are its checklist.
- A subtask assigned to the owner can sit under a story assigned to someone else: the story is not in the synced list and has no card at all (one such pair in project `a` on 2026-11-11).
- Tickets (plan 047 D2) has To do, In progress, Done: a ticket waiting for its code review sits in In progress, and a teammate's pull request that waits for the owner's review shows nowhere, since pr-sync lists only the owner's own PRs (`--author @me`) and the PRs the owner already reviewed.
- `main` stops at 1480 px (`base.css`), so a wide screen leaves empty space while the board's cards stack.

## Decisions

- D1. A tracker task whose type is a subtask (Jira `issuetype.subtask`) folds into its parent: one card, the parent's. A story under an epic does not fold: the epic stays the Feature grouping.
- D2. The fold changes the view, never the records: a session stays filed under the key it ran on. The fold is a join like a PR's (`alias_how: 'parent'`); a branch or PR that names a subtask resolves through it to the story.
- D3. The tracker sync keeps, per task, `subtask` (true or false) and the parent's title, status and category, which Jira sends with the `parent` field (no extra call).
- D4. A parent the list does not hold (assigned to someone else) gets its card from its subtasks' parent facts: its key, title, status and category.
- D5. The card's column is the story's own tracker status (plan 047 D2). The card lists its subtasks, each with its status, the owner's ones named (every listed subtask is the owner's: the sync's query is the owner's); subtasks not in the list count as "N others".
- D6. The story's page lists the sessions, runs and notes of the story and of each subtask, each session tagged with the key it ran on, and a Subtasks list with their tracker status. Start work on the story card files the session under the story.
- D7. Tickets has five columns: To do, In progress, Code review, Waiting review, Done. Code review: a ticket of the owner's whose work has an open PR (`flowColumn` review), or whose tracker status names a review, unless the tracker says done. Waiting review: an open PR by someone else that asks the owner's review and that the owner has not reviewed since it last changed.
- D8. pr-sync reads those PRs (GitHub `review-requested:@me`; Bitbucket a reviewer participant who is the owner with no state) into `<Vault>/projects/<project>/tickets/_reviews.yaml`, generated. A card shows the PR's title, repository, author, age and the ticket its branch names, opens the PR, and starts `pr-review` on it.
- D9. `main` has no max width: it fills the window beside the rail.
- D10. ClickUp subtasks are out of scope (Jira only), as the owner chose on the sheet.

## Slices

1. Layout and Code review (D7 Code review, D9): `base.css`, `flowboard.js`, `flowboard.css`, their tests. About 45 minutes.
2. Story cards (D1 to D6): `tracker-sync/sync.mjs`, `sources/vault.mjs`, `contract.mjs`, `model.mjs`, `shared/tasks.mjs`, the card and `views/ticket.js`, their tests. About 120 minutes.
3. Waiting review (D7 Waiting review, D8): `pr-sync/sync.mjs`, `sources/vault.mjs`, `model.mjs`, `flowboard.js`, their tests. About 90 minutes.

Out of scope: writing to Jira or the code host; folding stories into epics; ClickUp subtasks; restructuring the board.

## Done when

1. On the real Vault (project `a`), a story with a listed subtask is one card with the subtask inside it, and the subtask has no card of its own; a story not in the list has a card from its subtask's facts; the story's page lists the subtask's sessions, tagged with its key.
2. Tickets shows five columns; a ticket with an open PR sits in Code review; a PR asking the owner's review sits in Waiting review (checked with a fixture, and on the real host when a review is pending).
3. At 1920 px `main` fills the window beside the rail; at 1440 and 390 px no sideways scroll and no console error.
4. Each change has a test red first; the touched files' tests and the cockpit suite are green against the baseline, other sessions' failures named; one review with no Critical or High left open; committed on main, not pushed.

## Coordination

- engineering-os-71 (plan 045) let this plan edit `tools/tracker-sync/sync.mjs` and `tools/pr-sync/sync.mjs`; its slice 2 files stay out of this plan's commits.
- engineering-os-e4 owns plan 047 (`tools/cockpit`); this plan edits the cockpit after 047's commit.

## Log

- 2026-11-11: proposal, owner's yes, two points added (columns, width).
- Slice 1 done (dfe1ea1), tests red first: Code review column, `main` without a cap. Plan 047's tests that put a ticket with an open PR in To do now put it in Code review, by the owner's new rule.
- Slice 2 done, tests red first. The sync's existing assertion that the parent's summary never reaches the file is narrowed, not dropped: it may appear once, as `parent_title` (D3, the owner's sheet). On the real Vault (project `a`, after one tracker sync): 38 listed tasks fold into 34 cards, no subtask keeps a card, 3 stories assigned to others get a card from their subtask, "more not on your list" counts right. A bug found there and fixed with a test: the tracker's subtask keys and the folded subtasks shared the name `subtasks`; the keys are now `subtask_keys`. No subtask has a session yet, so the session join is proven by tests only. The Subtasks card sits on the story's page beside Sessions (`sessions.js` untouched: engineering-os-16's).
- Slice 3 done, tests red first. pr-sync writes `_reviews.yaml`; the snapshot carries `reviews`; Tickets has Waiting review, whose play opens the start dialog on `pr-<repo>-<n>` with `pr-review` picked (ui/startdialog.js, so `main.js`, held by engineering-os-df, is untouched). pr-sync's test that counted every `pr list` call now counts the owner's own lists: the review search is a separate call. The flow board fixture's tracker gained its `key_prefix`, which ticket keys are matched by (plan 047 D7). On the real host (project `a`, Bitbucket): the owner's account is known, 7 PRs are open, the owner is a reviewer on none, so the list is a true empty one, written; the path with a review asked is proven by tests only. engineering-os-df pushed main (with slices 1 and 2) to the private origin on the owner's request.
- Served check (real Vault, syncs stubbed, one process for server and headless browser) at 1920, 1440 and 390 px on Work, project `a` and a story's page: no sideways scroll, no console error; at 1920 px `main` is the window less the rail (1668 of 1920); five columns.
- Review 1/5 (independent, over the three commits): nothing Critical or High; two Medium and three Low, each fixed with a test red first: work on a subtask filed in another project joins its story (ticket keys are global); a saved filter that names a subtask keeps its story; the review status matches a whole word and not a review that is over ("In Preview", "Review done"); a repository skipped leaves the reviews file as it was; a story made from its subtasks starts by its own title and link. Suite: 1148 tests, one failure, the known timing flake ("a huge message is cut").
