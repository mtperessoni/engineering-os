# Plan 017: an honest "done", in the conversation and on the cockpit, and replies from the cockpit

Status: approved by the owner on 2026-11-07 (session engineering-os-ed, "Crie um plano com tudo que conversamos e implemente as correções"). Slice 1, the cockpit correction, runs now; slices 2 and 3 each wait for the owner's yes (R-DEL-02).

## Goal

The owner can tell, without reading the transcript, what "done" means for a piece of work and whether it is done: the conversation states it up front and checks it at the end, and the cockpit never calls a task done while it is still being worked on. A session that waits for a short answer can get it from the cockpit in one click.

## Problem (2026-11-07, read-only; confirmed unless marked)

- **P1, cockpit.** The task page of plan 012 said "Partly done · confirmed by its closing note" on the event list and "Done" on the stepper, while its session was still running the final review. Two causes in `tools/cockpit/progress.mjs`:
  - `taskOutcome` keeps a closing note as the outcome when the same session goes on working after it: only a session *started* after the note reopens the task (D3 of plan 013). Plan 012's only note was written at 14:46 after slice 1 (`partial`, "left: slices 2-4"); slices 2 to 4 were committed by the same session afterwards (`7834b25`, `b324e1d`, `3f36307`).
  - The stepper labels its last step "Done" whatever the outcome; a `partial`, `failed` or `abandoned` close reads "Done".
- **P2, conversation.** Playbook runs check a definition of done at Finish (`docs/prd/_shared/finish-and-exits.md`, RUN-DONE-02, -03). Ad hoc sessions (14 of the 35 sessions of 2026-11-07) have none: "done" is implicit in the final message.
- **P3, cockpit.** About ten sessions a day wait for a short answer ("sim, siga", "2"). Answering means finding the VS Code tab and scrolling to the last message. The cockpit already shows the last message and builds the session link (`tools/cockpit/records.mjs`, `vscode://anthropic.claude-code/open?session=<id>`).

## Design

| # | Decision | Choice |
|---|---|---|
| D1 | A closing outcome followed by work | A closed outcome (run, note or tracker) is reopened when a worked session started after it (as today) **or, when the outcome is `partial`, committed more than `noteSlackMin` after it**: a partial note says work was left, and commits after it are that work going on. A done note says nothing was left, so a later commit of its session is a follow-up or housekeeping (plan 013's session committed an unrelated PRD 40 minutes after its `ok` note). The slack keeps the commit that follows its own note (plan 012's slice 1 commit came 20 s after its note). Live-but-idle sessions do not reopen: the session that wrote the note waits for the owner afterwards. |
| D2 | A `partial` note with nothing after it | Stays a closed outcome, "Partly done". Deviation from the decision sheet's item 1 ("partial never closes"): a slice that stopped for the owner with work left is truthfully partly done; the defect was that later work did not supersede it, which D1 fixes. |
| D3 | Stepper label | The last step, when reached, takes the outcome's word (Done, Delivered, Partly done, Failed, Abandoned); unreached, it stays "Done" as the goal. |
| D4 | Definition of done in the conversation (slice 2) | One clause in R-SCOPE-01 (`rules/core.md`): the decision sheet carries "Done when:" with two to four checkable items, and the hand-back repeats them, each ticked or not, with its evidence and its confirmed or probable label (R-EVID-01). No tool, hook or template (the owner prefers lean tooling). |
| D5 | Replies from the cockpit (slice 3) | The session row shows its last message and a reply box with quick answers from a numbered sheet (`1`, `2`, "siga"); the button opens `vscode://anthropic.claude-code/open?session=<id>&prompt=<text>`, so VS Code focuses the session with the text typed and the owner presses Enter. The cockpit stays read-only (CKP-PRIN-01): VS Code sends, not the cockpit. Reverses plan 016's out-of-scope line "acting on a session from the cockpit" for this one act only. |
| D6 | Sending from the cockpit's server | Rejected: `claude --resume <id> -p` against a session open in VS Code writes a second history the tab never shows, and its permission prompts have no one to answer them. |

## Slices

| # | Content | Files | Estimate |
|---|---|---|---|
| 1 | D1 to D3, tests first in `progress.test.mjs`; checked on the live snapshot of plan 012. | 3 | 30 min |
| 2 | D4: the R-SCOPE-01 clause; how a playbook's DoD and this line relate, said once. | 1 to 2 | 15 min |
| 3 | D5: first a 5-minute manual check that the extension honours `prompt=` (probable, unverified); then the reply box, quick answers and link, tests first; checked in a browser at 1440 and 390 px. Starts after plan 016 slice 2 commits, which edits the same page files. | ~5 | 60 min |

Final review over the plan's diff after slice 3 (R-REV-01).

## Out of scope

Writing plan 012's closing note (its session does that after its final review); whether a push of Core to its private remote counts as "Shipped" on the stepper (a separate question for the owner); sending messages from the cockpit's server (D6).

## Log

- 2026-11-07: plan written (session engineering-os-ed). Peers checked: `model.mjs`, `vocab.mjs` and the page files carry uncommitted edits of another session (plan 016 slice 2, probable); slice 1 touches only `progress.mjs` and its test.
- 2026-11-07, slice 1 done, tests first (red: 2 of 3 new tests; the guard test green by design). First version reopened on any later commit; compared old against new `taskOutcome` over the live Vault (155 tasks): it changed plans 012, 016, 011 and 013, and 013 was a false reopen (an unrelated housekeeping commit after an `ok` note); D1 narrowed to `partial` outcomes, with a test. Now only plans 012 and 016 change, both partial notes after slice 1 with later slices committed (confirmed). Plan 012 reads "open, running", stepper "Started > Implemented > Retested > Shipped > Done?" (confirmed, probe over `buildSnapshot`). Cockpit suite: 160 tests, 159 pass, 0 fail, 1 skipped (confirmed). The running cockpit server shows the change after its restart (not done here: it is not this session's process). Next: slice 2 on the owner's yes.
