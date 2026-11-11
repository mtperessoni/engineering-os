# Plan 047: Work as the tracker sees it, or as the sessions ran

Status: done, 2026-11-11 (committed locally, not pushed). Owner's yes, 2026-11-11: "agrega esses pontos no seu plano e vamos corrigir tudo de uma vez. me retorne a implementação completa e siga todas as suas recomendações", on the proposal of this session (two views, tracker categories as columns, a manual link, the state board kept, the layout defects). Size L: three slices. The owner's review of the proposal is the design review. Plan 045's cockpit part (called 046 there, not started) is folded in as items 1 to 5 with that session's agreement (engineering-os-71); its item 6 stays in `tools/pr-sync`.

## Why

Work mixes two things on one board: the tasks a project's source lists (its tracker or its plans) and every subject sessions made (pull requests, branches, ad hoc work). In project `a`, the tracker lists 39 open tickets, while the board also shows 31 pull request subjects and 2 branches as cards of the same weight, most of them "not listed" in the tracker. The owner wants to see the tracker's tickets with what the sessions say of each, and, as a second view, the sessions alone as they ran, grouped by state, as before.

Three data defects make the tracker view wrong today (found by engineering-os-71 on the live snapshot): a ticket's status comes from the newest session's own fetch, never from the tracker sync's fresher read (38 of 45 tickets of project `a` disagree with `_tracker.yaml`); a pull request whose branch names a ticket does not join it; a session counts only under the subject it was filed under, even where it wrote its closing note.

Layout defects seen in a headless browser at 1440 px: the ticket page's "Needs a look" card squeezes an alert row built for full width into its 320 px side column (title cut to "1 proces…", the project name one word per line); the card's repository line uses the class `.prob`, which `queue.css` also uses for the problem list's rows, so it draws a box with a left border; the ticket key on a card is `.tech`, so calm mode hides it; Work stacks four rows of controls above the board.

## Decisions

- D1. Work has two views, chosen at the top and kept per browser: **Tickets** (the default) and **Sessions**. A project page offers the same two.
- D2. Tickets: one card per task its source lists, plus the tasks of that source that sessions worked on and the list no longer holds (finished, or cited). Its columns are the source's own categories: To do, In progress, Done (a tracker's status category; a plan's status line, `categoryOf`). A card shows the source's status and the sessions' state side by side; their mismatch stays a sentence on the card. A task with no category (a plan with no status line, a ticket the tracker never categorised) takes the column of its work (`flowColumn`).
- D3. A subject no task claims does not show in Tickets for a project whose source was read. One line per project says how many there are and how many need the owner, and opens Sessions. A project with no source, or a source not read, keeps its sessions' cards in Tickets, as today, so nothing silently disappears.
- D4. Sessions is the board grouped by state that exists today (`taskBoard`), with Feature as its second grouping. The flow board (Pending, In progress, Code review, Merged / Done) is replaced by Tickets: the review and merge facts stay on each card (its stage line, its PR line). Named here because it removes a board layout.
- D5. Controls: one row (view, project, search, Filters, Start work). Repository, Recent only, Ad hoc work, History, the tracker's facets, Responsible and Role move into the Filters panel. The button shows how many picks are on, and "Clear filters" next to it drops them all; inside the panel each pick is its own pressed chip (changed in slice 2 from a chip per pick on the row, which brought the clutter back).
- D6. Manual link: a subject no task claims (Sessions view, and its own page) offers "Link to a ticket", which picks one of its project's tasks. The mark is written to `<Vault>/projects/<project>/tickets/<subject>/link.yaml`, like plan 043's owner mark (`owner-mark.mjs`): the folder must exist, nothing else is created, and an unlink deletes the file. The mark wins over every automatic join. It is a new write path, on the owner's yes above.
- D7 (item 1). A pull request subject whose branch, else title, names `<prefix>-<n>` of its project's tracker joins that ticket (`alias_how: 'branch'`). The prefix is `bindings.tracker.key_prefix`, and the regex is pr-sync's `subjectFor`. When the ticket has no subject yet, the read model makes it (as it does for a ticket a note names), and the pull request joins it.
- D8 (item 2). A session counts on every subject where it wrote a closing note stamped with its id, besides the subject it is filed under.
- D9 (item 4). A ticket's tracker status is the newest of the session's own fetch and the tracker sync's read (`_tracker.yaml` `tasks` at `synced`, `cited` at each `read`).
- D10 (item 3). The card head shows the ticket key, or `plan-NNN`, as a fixed tag in every mode; a pull request joined to a ticket shows the ticket key.
- D11 (item 5). The rail lists the projects again under the four sections (removed by ba3103b): sorted by name, with their live badge; Work's project tabs stay.
- D12. Layout: Needs a look in a narrow column stacks the alert's action under its text and lets its title wrap; the card's repository line gets its own class; the other defects the served check finds on Work, the project page and the ticket page are fixed in slice 3, each named in the log.
- D13. The three slices run in one go, as the owner asked ("corrigir tudo de uma vez"), with a progress report at each slice end. One review over the combined diff (R-REV-01).

## Slices

1. Data (D7, D8, D9): `model.mjs`, `shared/tasks.mjs`, their tests. About 90 minutes.
2. Views (D1 to D5, D10, D11): `views/work.js`, `views/project.js`, `views/rail.js`, `ui/flowboard.js`, `ui/tasklist.js`, `ui/taskboard.js`, `ui/taskfilters.js`, `ui/ownership.js`, `main.js`, `state.js`, CSS, their tests. About 120 minutes.
3. Link and layout (D6, D12): `link-mark.mjs` (new), `serve.mjs` (one POST route), `model.mjs` (read the mark), `views/ticket.js`, CSS, their tests. About 75 minutes.

Out of scope: pr-sync dropping a teammate's pull request (plan 045, engineering-os-71); card tooltips and the repository tag (engineering-os-16, waiting for the owner); an Agents tab and batch start (engineering-os-0a, waiting for the owner).

## Done when

1. In project `a`, Tickets shows no card for a subject no task claims, and its "outside" line counts exactly the cards Sessions adds; Sessions shows the cards today's board grouped by state shows.
2. A ticket's status on the card agrees with `_tracker.yaml` when that read is newer, and a pull request whose branch names a ticket shows under it (checked on the real Vault).
3. A subject linked by hand leaves the outside count and shows on its ticket's card after a reload; unlinking brings it back.
4. Each change has a test red first; the cockpit suite is green against its baseline, other sessions' failures named; the served check at 1440 and 390 px has no console error and no sideways scroll; one review with no Critical or High left open; committed locally, not pushed.

## Coordination

- engineering-os-71 (plan 045) holds `tools/cron`, `tools/tracker-sync`, `tools/pr-sync`, `tools/config-check*`, `tools/lib/secrets.mjs`, `docs/guides`, `README.md`; it starts item 6 after this plan's commit.
- engineering-os-16 and engineering-os-0a wait for this plan's commit hash before touching `taskboard.js`, `ownership.js`, `flowboard.js`, `rail.js`, `sections.js`, `main.js`.

## Log

- 2026-11-11: proposal, owner's yes; items 1 to 5 of engineering-os-71's cockpit plan folded in.
- Slice 1 done (D7, D8, D9), tests red first. On the real Vault (read-only): pull request subjects of project `a` not joined to a ticket went from 31 to 11; a ticket whose tracker read was newer shows the read's status; a PR branch naming a ticket joins it, the ticket made when missing; a session counts on the PR subjects where it stamped a note.
- Slice 2 done (D1 to D5, D10, D11). Process slip: its view code was written before its new tests (R-TEST-01 broken), so those tests were never seen red; slice 3 went back to test first. Existing tests were moved, not loosened: the flow board's column names became the tracker's categories, the filter assertions open the panel first, the Sessions board's tests set that view. A tooltip in place of the source line's credential names was reverted: the owner asked for those names on 2026-11-11.
- Slice 3 done (D6, D12). D6: `link-mark.mjs`, `readLinkMark`, `POST /api/link`, the pick on a Sessions card and on the subject's own page, "Linked by you" with Unlink on the ticket's page; a link to a subject that is itself linked never chains. D12, from the served check at 1440 px: Needs a look on a ticket's page stacks each alert over its action and drops the project and ticket the page already names; the run's time bar no longer touches the "Assumed for you" list. Checked and kept: the short blue bar beside "done" in a run's header is its phases in small (one phase, all done), asserted by `views/runs.test.mjs`; "Other work" lists a session that ran outside any playbook run, which the Sessions card also lists, by design.
- Suite: 1879 tests, 2 failures, neither from this plan: `tools/lib/terms.test.mjs` (plan 045's uncommitted term-check work in the same tree) and `message.test.mjs` "a huge message is cut" (the known timing flake under load). Served check (real Vault, syncs stubbed) at 1440 and 390 px on Work in both views, a project page and a ticket page: no sideways scroll, no console error.
- Review round 1 (independent reviewer over the combined diff): 1 High, 5 Medium, 5 Low. Fixed, each with a test red first: a session counted twice on a ticket when it noted on a PR joined to that ticket (High); a session D8 counts missing from its page's list; ClickUp ids with no custom id (`CU-…`) were no ticket key (`TASK_KEY`, shared); work named in words got no link pick; one select per card cluttered the Sessions board (now one "Link to a ticket" chip that opens the pick on that card only); the server linked a ticket away; chained links undone in an order-dependent way; a refused link said nothing on a page. Kept: D5's count plus Clear filters (above). Left, Low: the server does not check that the target is on the project's list (a direct call can make an empty ticket); D7 reads a key in any pull request title; `tfOpen` and the old Filters button are now unused; a subject named like `node-22` reads as a ticket key.
- Review round 2: the fixes hold, no Critical or High left (review: 2/5). Cockpit suite 948 of 950 (the message flake, which passes alone; one skipped). Served check again: the chip opens one pick of 47 tasks, 168 px wide, no console error.
