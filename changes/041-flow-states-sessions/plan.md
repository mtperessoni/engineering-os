# Plan 041: true work states, the session on every card, and the ticket's chat

Status: built and reviewed (review 1/5), not committed: the commit waits for the owner's word. Owner yes: 2026-11-10, "crie um plano e siga em frente, implemente e me retorne o código pronto", on the decision sheet of this session, with its recommendations taken: red CI counts as PR feedback; a comment counts when it is newer than the PR's last commit or push and its author is neither a bot nor an author of the PR's commits; all slices in one run, stopping only on a blocker. Size L: four slices. The owner's review of the sheet is the design review.

## Why

On the flow board, `working` meant two things: an agent at work, or an open PR waiting for CI or a reviewer. Comments on a PR never changed a task's state. The session that worked on a task showed only while it was open, and the ticket page scattered its sessions across the runs and the timeline. Plan 038 built the chat as a page of its own (`#/live`), not inside the ticket. The ticket's tab bar showed a vertical scroll bar, and its Criteria tab repeats the Overview.

## Decisions

- D1. Three states instead of one: `working` only while an agent or the cockpit's process runs; `pr_waiting` ("PR waiting") while an open PR waits for CI or a reviewer; `pr_feedback` ("PR feedback") when the PR has red CI, requested changes, or comments to address. They are the shared work states (`shared/stages.mjs`, words in `shared/vocab.mjs`), so every board, list and count shows them. Probable rule for comments: a `comment`, `reviewed` or `changes_requested` event newer than the PR's last `commit` or `push`, by someone who is not a bot and not an author of its commits; an `approved` after it clears it.
- D2. The session that speaks for a task (its key session), first match wins: one at work (driven or live and busy), one that waits for the owner, one open, else the newest by last activity. Every card names it; the ticket's Sessions card lists all of the task's sessions, newest first, with the key one in bold.
- D3. The ticket's Chat tab (`#/ch/<project>/<subject>[/~<session>]`) has the Live tab's layout: the task's sessions on the side, the key one open by default, any other one a click away. The conversation is Claude's own transcript (plan 038's `/api/live`). The composer follows the one-writer rule: a driven session uses the drive panel; a session open in VS Code is followed read only, with the reply card that fills its box there; a closed one is resumed from the cockpit with a hand back.
- D4. The Criteria tab goes; `#/ac/...` opens the Overview, which shows the criteria. The tab bar no longer scrolls vertically.

## Slices

1. States: `workState`, `moveOf` (`address_comments`), the words, the boards' columns and edges, the project's header counts, the contract.
2. The session on every card and the Sessions card on the ticket.
3. The Chat tab.
4. The tab bar and the Criteria tab.

Out of scope: plan 038's slices 2 to 4, the flow board's columns, the PR sync, the playbooks.

## Done when

1. The tab bar shows no vertical scroll bar and has no Criteria tab (screenshots at 1440 and 390).
2. An open PR with nothing to address reads "PR waiting", one with a new comment, requested changes or red CI reads "PR feedback", and only an agent at work reads "working" (unit tests of `workState` and of the cards; checked on a client project's board).
3. Every card names its key session; the ticket's Sessions card lists them with the key one in bold (unit tests).
4. The Chat tab shows the key session's conversation, lets the owner pick another of the task's sessions, and answers or resumes it by its state (offline tests; a live check on a separate port).

## Log

- 2026-11-10: read-only investigation, decision sheet, owner yes. Owner's precision: the Chat tab is bound to the ticket, opens the last active session, and lists only the ticket's sessions on its side, like Claude's own layout.
- 2026-11-10, built: `commentsToAddress`, `address_comments` and the states `pr_feedback` and `pr_waiting` (`shared/stages.mjs`, `vocab.mjs`, the contract); the board's "PR waiting" column and edges, Needs you takes PR feedback, the project's header counts; `web/js/ui/sessions.js` (key session, the card's session line, the Sessions card on the Overview); `web/js/ui/chat.js` and the route `#/ch/...` (Chat tab); `#/ac/...` redirects to the Overview; the tab bar's fix. Baseline at 576b52a with the tree as found: 879 tests, 877 pass, 1 fail (the timing test "a huge message is cut before it is redacted", not this plan's). After: 888 tests, 886 pass, the same 1 fail.
- 2026-11-10, live check on a cockpit at port 4399 (confirmed), headless at 1440 light and 390 dark: one client project's header reads "1 working", "2 PR waiting"; 13 of its 14 cards name a session (the 14th has none); a ticket waiting on its PR lists its session in bold on its Overview, and its Chat tab opens that session's conversation, read only, "open in VS Code"; another ticket's Chat follows a working session live; no sideways scroll, no console error. The tab bar: with the old rules its nav overflowed 1 px with `overflow-y: auto` (the scroll bar), now 0. Found live and fixed with a test: a comment by `github-actions` (a GitHub app with no `[bot]` suffix) read as PR feedback on another client project's PR.
- 2026-11-10, review 1/5 (independent reviewer, read-only): 1 High, 2 Medium, 5 Low. High: on GitHub, `tools/pr-sync` wrote a commit's author by name and a comment's by login, so the owner's own replies on his PR read as feedback. Fixed with a test in `tools/pr-sync/sync.mjs` (a commit's author by login first): outside the plan's scope, taken as the review's High. PRs already synced keep the name until the next PR sync. Also fixed: the board's columns could overlap below about 1570 px (`.col` min-width); a driven session at work ranks first; the Sessions card picks a key session when none is on the task now, as the Chat tab does; the Chat tab no longer sets what `#/live` opens; the words of `address_comments`. Recheck: the High fixed, nothing new Critical or High. Left, reported: on Bitbucket the PR's opening push is not an event, so on a PR with one push its author's own comments read as feedback (Medium, probable); the Chat tab's header and side tiles redraw with the next render, not with the drive poll (Low); a driven idle session that the snapshot does not show live ranks below one open (Low). Suite: 910 tests, 908 pass, the same 1 fail as the baseline.
