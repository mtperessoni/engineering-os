# Plan 029: states that say what is true, and starting work from Work

Status: approved 2026-11-08 ("Siga em frente com todas as melhorias", on the decision sheet: 1A, 2A, 3A, token later). Slices 1 and 2 built. Most of it went into `8e8d9b9` and `fe51827` by engineering-os-14 on the owner's request; the review fixes are uncommitted on top.
Size: L (the read model, the page and a new skill). The design was reviewed by the owner on the decision sheet; no independent design review ran.

## Why

Owner request, 2026-11-08: Work should show what there is and what has to be done, start a task's flow from the cockpit, and follow it; any problem is solved in Claude Code or the interface. The statuses must be real: when a session finished its purpose, when it still has work left, and which problems it has.

A read of a live `buildSnapshot` on 2026-11-08 (confirmed):

- Of 52 "done" tasks moved in 14 days, 3 have a note saying nothing is left. 28 have a note `ok` with text under `left`, 1 is `partial`, 20 have no note.
- Of 25 "stalled", 11 declare work left and 14 never said anything. One word for two situations.
- Of 34 open sessions, 6 never ran a turn and read "finished its turn" or "asleep".
- In 7 of the other 28 the last message answers another session. It hides the real hand-back and restarts the idle clock (six sessions read 13.8 h together, after one peer's question).
- A session the owner interrupted (`83273a`, last record `[Request interrupted by user for tool use]`) read "check the result". The first reading of it as waiting on a test suite was wrong: it has no open job.
- `6d9052` says "Tudo finalizado", reads "asleep", and its task "working".
- 21 of 117 sessions ended in 14 days have a note of their own, so a note cannot be the only signal, and no note must read as unknown, not as done.
- 12 unrelated sessions share one ad hoc task, and one `partial` note speaks for all of them.
- 37 alerts sit on 17 tasks; the row says "3 alerts". "Last check was red" does not say which check. 17 of the 37 are ALR-CONTEXT, which blocks nothing.
- `#/new` puts text in a chat tab, with the playbook chosen by hand. Nothing reads the ticket to choose.

Transcript facts behind the new states (read on real transcripts):

- A turn another session started has a `user` record with `origin.kind === 'peer'`. A message that arrives mid-turn writes no such record, so it does not count.
- A background job starts with a `tool_use` holding `input.run_in_background`, or a result holding `toolUseResult.backgroundTaskId`, and ends with a `<task-notification>` naming its `<tool-use-id>`.
- An interruption is a `user` record whose text starts `[Request interrupted`.

## Design

**What a session concluded** (`conclusionOf`, `progress.mjs`) comes from its own note only (decision 1A, no model reads a message): `ok` with nothing left is `done`; `ok` with text under `left`, `partial` or `abandoned` is `pending`; `fail` is `failed`; none, or the owner wrote since, is `none`.

**Session lights** (`lightOf`, `shared/orchestrate.mjs`), one meaning each:

| Light | When | Replaces |
|---|---|---|
| `problem` | its note says it failed, or a background job is past `processWaitMin` with no news | "finished its turn" |
| `pending` | `conclusion.value === 'pending'` | "wants your decision", "closed" |
| `report` | it stopped and never said whether it finished, or it was interrupted | same code, new words: "no conclusion" |
| `process` | a background job is open, within `processWaitMin` | "check the result", "finished its turn" |
| `dormant` | same rule, new words: "quiet" | "asleep" |

An open tab that never ran a turn is not listed. A peer's turn does not move `last_text`, `ask` or the idle clock, unless it asks the owner something. A job started before the session's current process is dead and not counted.

**Task states** (`workState`, `shared/stages.mjs`), most urgent first:

| State | When |
|---|---|
| `working` | an agent is at work |
| `problem` | a critical or high problem, or a failed outcome |
| `asks` | a move only the owner can make |
| `review` | a result to check |
| `process` | it waits on a background job |
| `pending` | work declared left and no merge after it |
| `unconcluded` | nothing was declared: delivered by a push, no result, or nobody on it |
| `done` | merged, or a run, a note with nothing left or the tracker closed it |

`stalled` is gone. A task's `problems` (`taskProblems`, `shared/stages.mjs`) are its alerts in words, without ALR-CONTEXT and ALR-WAITING, which are not problems; a card shows them in place of a count. An ad hoc task with an open session takes its state from its sessions, so a shared note no longer speaks for all of them.

**Start on Work** (decisions 2A, 3A). A box on Work takes a ticket, a URL or plain text and a VS Code window, and puts `/start-work <text>` in a new chat tab through the existing `/api/launch`. The owner presses Enter there. The `start-work` skill reads the request, says in one line which playbook fits and why, and hands over; the playbook's own go-ahead sheet is unchanged. The cockpit does not classify. A card of an unfinished task with no open session fills the box with its key.

## Slices

1. **States and problems** (120 min). Done when:
   - a test written first covers each state and each light;
   - on the real data, a table of the open sessions with state and last message has each divergence reported;
   - no task with a problem shows only a count, and a red check names its command;
   - a headless check at 1440 and 390 px, light and dark, shows no horizontal scroll and no console error.
2. **Start** (90 min). Done when:
   - the box on Work puts `/start-work <text>` in a chat tab over the fake VS Code of `dev/compose.e2e.mjs`;
   - `playbooksOf` lists `start-work`, and a test holds the skill's route table to playbooks that exist;
   - a card fills the box with its key, and the window of its last session is picked;
   - the render test passes on every route.

## Decisions

- D1 (owner, 2026-11-08, 1A): only a declared conclusion counts; no model classifies a message.
- D2 (owner, 2026-11-08, 2A): a VS Code tab and the owner's Enter, not a hidden `claude -p`.
- D3 (owner, 2026-11-08, 3A): a router skill chooses the playbook, not a table in the cockpit.
- D4 (open): the Atlassian token and `tracker:jira-api` in project `a`'s egress (plan 027 D4, D7, R-SAFE-01). Without them Work lists no ticket that has not been started.
- Out of scope: writing to a tracker, the tracker list of plan 027, moving Vault folders, the layout of Work beyond one more column. Also left: the same ticket in two projects (plan 027 holds that open) and splitting an ad hoc task per session.

## Log

- 2026-11-08: plan written. engineering-os-14 (plan 028) and engineering-os-f8 were told which files this plan edits, by exact-string edits.
- 2026-11-08: slices 1 and 2 built. Reading the states against the real sessions found four more defects, each now with a test: a request blob (`api-request-blob`, a timeless copy of older messages) reopened ended background jobs; an open PR read "working" on a session that stopped without a word; a red check stayed a problem after the task's closing note, because the alert carried the session's last time instead of the check's; the alert quoted the `cd` and variables in front of the command; a request's metadata quoting `<task-notification>` ended a peer's turn, so three sessions kept showing their reply to a peer.
- 2026-11-08: review 1/5 over the diff, independent. Fixed with tests: a bare key or URL could reach `pr-feedback`, whose request is the yes to push (High); work declared left and a gate were hidden by an open PR (High, Medium); an ad hoc task whose open sessions had all said their own read "never said"; `leftOf` took "Nothing pushed yet; slice 2 to do" for nothing left; the owner's answer to a question did not end a peer's turn; Start on a project's page did nothing; a closed task hid a session's failure or running job; an open tab that never ran a turn moved a task (from engineering-os-14's review). Left as Low or a question: a `pending` session quiet past `dormantHours` leaves the review count; ALR-STUCK fires on a session with a done note; a question addressed to a peer reads as one to the owner; a session linked by a run can move another task's state; a question unanswered past `dormantHours` reads "quiet"; a run ended `partial` with no note reads differently on Now and Work; dead `outcome` argument and stale comments on the partial rule in `sessionWaits`. `start-work` is `eos-kind: skill`: it signs no run contract, so `install-skill.test.mjs` names it beside `pr-feedback`.
