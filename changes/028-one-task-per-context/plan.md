# Plan 028: one task per context, and a work list the operator can read

Status: approved 2026-11-08 ("Faça o plano e enderece. Melhore a visualização para o operador"); slices 1 to 3 built, uncommitted (see the Log's last entry). Work and the project page went back to cards on the owner's word (see Log, D5 and D6).
Size: L (three slices over the read model, `tools/pr-sync` and the page). The design was reviewed by the owner in the session; no independent design review ran.

## Why

Owner request, 2026-11-08: why is PR feedback a card of its own, why does it say "nobody on it" when a conversation started it, what does the project's list actually list, and how do "bug fix", "ticket test" and "branch work" help the operator? Group by the context of the work, and show the detail inside the view.

A read of the code and of a live `buildSnapshot` on 2026-11-08 (project `a`, 14 days, 31 cards; confirmed unless marked):

- **A card is a Vault subject folder, not a piece of work.** One live session gave three cards: its ticket (1 session, "your move") and that ticket's two PRs, one per repository (0 sessions, "nobody"). A session is filed by its transcript (`log.mjs` `subjectOf`); the pr-feedback playbook must file its run under `pr-<repo key>-<n>`; `aliasOf` joins only branch subjects, on purpose, because a repository name can spell a key.
- **"Nobody" was false for those two.** `moveOf` reads the lights of the card's own sessions, and the run's `session_ids` are not read.
- **Of 15 "nobody" cards:** 2 are that bug, 10 stopped with no result, 2 are delivered, 1 is a branch with no outcome.
- **Of 14 "your move" cards, 10 are merged PRs** asking for a closing note.
- **14 cards have no title** and show the folder name.
- **One repository has two names.** `pr-<repo key>-*` comes from the playbook and `pr-<repo name>-*` from the run log. `pr-sync` looks up only the second.
- **The labels name the mechanism.** "Bug fix" and "Ticket test" are the last playbook that ran; "Branch work" is a folder name prefix.
- **The operator is left to organise it.** Now, Board and Topics list the same work; the board offers six groupings.
- One ticket is closed by a note while its PR is open.

## Design

**A task is a ticket or a plan; its PRs, runs, sessions and branches sit inside it.** This extends the existing `alias_of` / `aliases` join, so the totals, the ticket page, Now and the analytics follow without a new store or a moved folder. A PR subject joins a task by the first rule that applies:

1. **Host fact (confirmed).** A task's `remote.yaml` holds that PR. The subject name is `pr-<repo key>-<n>` or `pr-<repo name>-<n>`, using the project's repositories.
2. **Run link (probable).** The subject's run names sessions (`session_ids`) that are all filed under one ticket or plan.

`alias_how` records which rule applied. `aliasOf` stays as it is: names alone never join a PR.

**A session can serve two tasks.** A session keeps one subject, which owns its tokens, commits and story. A run's linked sessions show on the run's task's page. While the run is in use (not closed, and waiting or touched within `dormantHours`) they also count as working on the task: they feed its lights and its activity, and one busy or asking now reopens a closed outcome. They add nothing to its totals or milestones.

**A joined PR is an activity, not the task's result.** Its run and notes move the task's last activity and show on its page. The outcome comes from the task's own runs, notes and branches, so a finished feedback run never closes a ticket whose PR is red, and a feedback run left open never undoes a closing note.

**Three sections, by what the task asks of the operator** (`workState`, `shared/stages.mjs`):

| Section | Rule, first match |
|---|---|
| `active` (In progress) | states asks, review, working: a live session that works, asks or finished its turn; a run at a gate; a move only the owner can make; a PR the code host says is open |
| `stalled` (Stalled) | work left, abandoned or failed with no merge after it, or nothing moves and nothing was delivered |
| `done` (Done) | the stage is `merged` or `closed`, or the outcome is delivered or done |

**One board** (D5, D6). Work and the project page show one card per task: a state mark, the title, one sentence, then the stage, PR, run steps, open sessions, activities and last move. Columns: Working, Needs you, Stalled, Done; Resolved folds. Group by State or Feature. Filters: project, text, ad hoc, History. The five states came from a1's plan 025 slice 4, which plan 028 supersedes.

**Activities on the task's page.** A run is an activity with its playbook name, status and sessions. Sessions outside any run form "Other work". Sessions from another task are marked as such. Plan 026's `runsCard` (`ui/runs.js`) draws them, so the page has one list of runs.

## Slices

1. **Defects** (30 min). A run's linked sessions count for the task's lights and activity; a merged task no longer asks for a note; `pr-sync` finds `pr-<repo key>-<n>`; a PR subject takes its title from the host, else reads "PR #n in <repo>". Done when tests show each, and no live-session task on the live snapshot says "nobody".
2. **One task** (30 min). The two join rules, `alias_how`, `workState`, and the run's sessions on the task's page. Done when model tests show both rules, a PR on no task stays a task of its own, and the live snapshot no longer lists on their own the three PRs that had joined a ticket by then.
3. **The list** (90 min). `ui/tasklist.js`, Work and the project page on it, the project's analytics under the list, the runs on the task's page through plan 026's `runsCard`, Topics and the board's groupings removed, and `#/work/topics` redirected to `#/work`. Done when render tests show the sections and folds, and a headless check at 1440 and 390 px, light and dark, shows no horizontal scroll and no console error.

## Decisions

Taken from the recommendations put to the owner, approved 2026-11-08:

- D1: a session that worked on two tasks shows on both, each with its activity. Its tokens count once, under its own subject.
- D2: a merged PR moves the task to Done without asking for a note. The close command stays on the task's page. `merged` and `closed` remain different stages. Two readings from the review: an unfinished outcome older than the merge does not hold the task back, and a newer one does; a run waiting at a gate still asks after a merge, as on Now.
- D3: Board and Topics become one list; Group by keeps State and Feature. CKP-WRK-01, 02 and 04 change. The resolve mark stays, on the row.
- D4: a separate section for reviews of other people's PRs waits. It needs a check that those PR subjects are reviews.
- D5 (owner, 2026-11-08, replaces D3 on the project page): "antes estava muito mais visual". The project page is a board of cards again, under its analytics summary, on this plan's tasks and states. Work keeps the list until the owner says otherwise.
- D6 (owner, 2026-11-08, "Implemente o que ficou faltando e siga em frente"; replaces D3 on Work): Work is the same board, spanning projects. The list code is gone; `taskLine` stays for plan 027. Under the same word, on the recommendations of review 2: a task marked closed whose open PR has red CI or requested changes asks for that move, because the code host's fact outranks the note, and a PR waiting on others stays "working".
- D7: a session busy since before a closing note leaves the task closed. A session writes its own closing note while busy, so reading that light as "back at work" would reopen every task at its close. Only a turn that began after the note reopens it.
- Out of scope: moving Vault folders, renaming run subjects, plan 027's tracker tasks, and Now beyond its link to Topics.

## Log

- 2026-11-08: plan written; the busy sessions and a1 (plan 025 owns the Work, Topics and ticket views) were told which files this plan edits.
- 2026-11-08: slices 1 to 3 built. The ticket page's Activities card merged into d7's `runsCard` (plan 026 slice 5), which then owned `miniSteps`.
- 2026-11-08: review 1/5: 3 High, 4 Medium, 4 Low. Fixed: a session stopped on a prompt counted as stalled; a resolve mark did not hold with a tab open (`state.moved`); a joined PR's run decided the task's outcome (`decides`); a failed outcome read as done; a linked session counted after its run closed (`linked_live`); a merged task with an older partial stayed stalled; join and waits depended on subject order; the header counted resolved tasks.
- 2026-11-08: review 2/5: no Critical or High, 5 Medium, 2 Low. Fixed: a stale run reopened a closed task (`runInUse`); a moved-on session spoke on the line and on the task's page (`sessionsOnTask`); analytics let a joined PR's run decide the outcome (`decidingMembers`); a merged task still said what was left. Open for the owner: a closed task with a live PR that needs a move shows "working" with no `fix_ci` or `answer_review`; a session busy since before a closing note leaves the task closed. Reported: a linked session's `waits` from its own task's partial outcome can make the run's task ask.
- 2026-11-08: session a1 relayed the owner's reaction to `#/p/a`: the earlier view with cards was better and more visual. The data rules are not in question in that message. Handed back with the choice open: keep the data rules and draw them as cards, or keep the list. Nothing committed.
- 2026-11-08: the owner said the same directly. `ui/taskboard.js` draws the board; the analytics summary is back above it, and the four status pills are back.
- 2026-11-08: the owner asked for what was left. Work moved to the board (D6); a closed task with a live PR that needs a move now asks for it (D6); a busy session older than its closing note stays as it is (D7); a linked session's `waits` from its own task no longer makes the run's task ask.
- 2026-11-08: review 3/5, over the board: 1 High, 2 Medium, 5 Low. Fixed: a slice stopped partly done with its session still waiting read as Stalled, while Now counted it as a need; a PR's update did not lift a resolve mark set before it (`state.moved`); an idle session with nothing to say gave "<name>: "; a done or stalled card named a holder; a card's run steps could show an older run; the `merged` help still asked for a note. Kept on purpose, pinned by a test: a session that stopped a joined PR's slice partly done makes the ticket ask, because it does wait for the owner; `state.column` still calls that task stalled and the board does not read it. Open, Low: the text filter does not find a joined PR's subject; Feature merges parents with the same title across projects; `linked` has no `mentioned` filter; `rowSays` takes the last alias's run. Open for the owner: the same ticket filed under two projects shows as two cards on Work.
- 2026-11-08: Plan 029 (session c4) began changing the same lines (`sessionWaits`, `WORK_STATES`) in the shared tree, so plan 028's lines could no longer be separated. On the owner's word, 8e8d9b9 commits plans 028 and 029 and session f8's lines together. Plan 029 replaces Stalled and the partly done rule of review 3.
- 2026-11-08: review 3's Low findings closed. Fixed: the text filter finds a task by its joined PR; Feature keeps apart two parents with one title; `rowSays` and the card take the newest run (`newestRun`). Not changed: `linked` has no `mentioned` filter, because `relation` says how a session relates to the subject it is filed under, and a run's ledger naming it is a direct fact.
- 2026-11-08: review 4/5, over the board and plan 029's states: 1 High, 4 Medium, 7 Low, more than round 3 because the scope grew, so the rounds stop here (R-REV-01). Fixed: a run at a gate on a task with an open PR read "working" (plan 029 moved the line; a test pins it); Recent only dropped a task that moved under a history column; an unconcluded task printed an empty session name. Plan 029's own findings went to its session. Open: review 3's PR rule does not hold when CI turns red without `updated` moving, because `remote.yaml` holds no time for the check; any later `updated` on a merged PR lifts a resolve mark; "#123" does not find a joined PR. Open for the owner: a gate older than `recentHours` stays on Now and leaves the board under Recent only.
- 2026-11-08 (session f8, owner: "Implemente todas as melhorias e reinicie o servidor"): "Recent only" is back on Work and the project's board, on by default; plan 028 had removed it with the list and no one had asked for that. A run that failed or stopped now says why, from its report and finding records (CKP-WRK-05; `sources/runs.mjs` `reportOf`, `shared/verdict.mjs`), and `evidence` left the snapshot. Review 1/5 of that delivery: 1 High, 2 Medium, 4 Low. Fixed: a closing report's `Outcome:` line above the first heading was not read; a Fail from the progress line alone had no reason; a closed or fixed finding still counted; the file cap dropped findings; other wording of the same sections; a storage event left History and Recent only both on. Open, Low: editing a closed run's report does not change the snapshot's version unless its line changes, so an open page keeps the old detail until the next change.
