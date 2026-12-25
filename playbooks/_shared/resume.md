# Resume: pick a run up in a new session

Read when: the start finds an open run of this playbook and subject, or the previous run closed `partial` or `abandoned`, or the opening request names a run folder for an evaluation, or the subject has a run named `<playbook>-r<N>`. An ordinary fresh run never reads it.
Pointed to by the Re-entry rule of `shared/run-contract.md`, which holds the rest of the contract.

A session can end at any moment, so nothing waits for a handoff written at the end: what the run left is its ledger, its files at their layout paths and git. Read only what they point to, by range; never the whole run folder or ledger. The run state and git win over recollection.

## 1. Where it stands, in one shell call

- `state.yaml`: `status`, `next`, `repos`, `handoff`.
- `grep -E '"kind":"(gate|answer|side_effect|review|process)"' <run>/ledger.jsonl`, plus `step` where the playbook keeps step lines.
- For each `repos.<key>` whose `worktree` and `base` are set (skip a `~`): `git -C <worktree> status --short` and `git -C <worktree> log --oneline <base>..HEAD`.
- `ls <run>/sheets <run>/subagents`.

## 2. What it means

- **A run another session may still hold.** The last ledger line is under 10 minutes old and carries another session's ID: ask the owner before taking it over, because two sessions on one run repeat its work (run-audit r2: a duplicate API proof, about 20 % of a run's tokens). With nobody to ask (`--hyper`, a scheduled job), leave the run and stop with that fact as the blocker ([R-ASK-01]).
- **Resume point.** `next` when it names a step or phase of this playbook. When it does not (a run stopped before its first line kept the template's value), the files say it: the last phase whose file exists (`intake.md`, a subagent's report, a sheet) is done, and the run resumes at the phase after it.
- **A gate waiting.** Print its sheet as recorded and wait; rewrite it only when the ticket or the code moved since it was written. Never write a second sheet over an unanswered one.
- **Commits and changes on a branch this run created.** A `side_effect` commit is done, and `git log` must show it. A recorded commit git lacks, or a commit there that neither this run's ledger nor a `previous:` run's has: ask now ([R-ASK-01]). Uncommitted changes there are this run's work in progress: keep them, rerun the test of the criterion they belong to, and go on from what it shows. Never discard them.
- **A tree the run did not create** (a PR's head, the owner's checkout, a shared tree): its commits and changes belong to their author, and the playbook's own rule says what to do with them.
- **A subagent.** A brief with no report, or a report with no closing line, was cut (`shared/subagents.md` §4d). Continue it by the `agent_id` of its dispatch `step` line (`node "$EOS_CORE/tools/run-state/ledger.mjs" has "$RUN" --kind step --agent <name>`) when the harness can; when the session that dispatched it ended, a new subagent takes the same brief, its report, its progress file, the answer and the next report's name, and a playbook with step lines appends a `step` line with `deviation: true` and the id `E-<step>-dev-<n>`. A review round with no `review` line was never counted: it runs again as the same round.
- **A process** (`node "$EOS_CORE/tools/run-state/ledger.mjs" open "$RUN"` lists them with pid and command) with a `started` line and no `stopped` one: stop it by its PID only when that PID is alive and still runs the recorded `command` (its command line shows it; a PID can be reused overnight); otherwise append its `stopped` line ([R-OPS-01]).
- **A standing answer** recorded in another session counts only where the playbook does not limit it to its own session.

## 3. Say it, then go on

The first progress line says `resumed at <phase>`, what is reused and what runs again, each with its label ([R-EVID-01]). Then continue the phase.

## 4. A previous run closed partial or abandoned

It hands over its record, never its authority: read its `handoff` and, when it wrote one, the Not done of its `final-message.md`; its `side_effect` lines count, so before an action is repeated `has` runs on its ledger too and, following `previous:` while each run closed the same way, on theirs; its `handoff.decisions` go under Defaults taken and answer no gate of this run; its results stand until a tracked file they reach changes ([EFF-40](../../docs/standards/playbook-authoring/efficiency.md)): a result at the same state is reused, never rerun.

## 5. What `node "$EOS_CORE/tools/run-state/ledger.mjs" new` looks at, old run names, an evaluation

- **What it looks at**: `<artifacts>/<subject>/runs/<playbook>-*/state.yaml`, old `-r<N>` and new ids alike. Status `active`, `waiting-human`, `waiting-review` (the environment forced a hand-back while a reviewer was running) or `blocked` is open; `done`, `partial` and `abandoned` are closed. An open run is resumed only while it is live; one idle more than 7 days, or written under an older run layout, is closed `abandoned` by `new` with a line that says why, and a fresh run starts (plan 104; its `side_effect` lines still count through `previous:`).
- **Old run names**: runs of the old form `<playbook>-r<N>` (with `run: r<N>`) stay readable everywhere; nothing renames them.
- **Evaluation override**: when the opening request names the run folder for an evaluation, that folder is `<run>` (its name need not follow the contract's pattern; `state.yaml` still carries `playbook`, `subject` and `run`), and the run writes no Vault file outside it (contract §10, `shared/dod.md` §4). The standing answers of such a request are `shared/delivery-contract.md` §5's.

## 6. Ship and Finish on a resume

Read when: a new session resumes a run whose `next` is its Ship or Finish phase. Context size never forces a new session (working-defaults §4); a fresh session is the owner's choice, and the phases read records, never the conversation, so they run as well from one.

Every push, PR and comment still runs on the main thread, on its own answer ([R-OUT-01]); no subagent takes one. A standing answer for the push and the PR holds only in the session that recorded it (`shared/delivery-contract.md` §5), so a fresh session asks for each outward item again on its ship sheet.

What Ship and Finish read, each by range:
- `state.yaml`: `repos.<key>` (`branch`, `base`, `worktree`, `anchor`), `estimate_min`, `elapsed_min` and `handoff`.
- `ledger.jsonl`, through `node "$EOS_CORE/tools/run-state/ledger.mjs" has` and `node "$EOS_CORE/tools/run-state/ledger.mjs" open`: the `answer` lines (the go-ahead's or the plan's; a standing answer among them does not carry over, as above); the `side_effect` lines, so nothing runs twice; the `review` lines for `review: N/M`; the `process` lines still open; the `agent_id` of the agent a Kit retro continues (from another session it cannot: a fresh one takes its brief and report, §2).
- `intake.md`: the ticket key, its criteria and its last update, so the ticket is read again before the sheet.
- The approved scope: `sheets/go-ahead.md` or `sheets/plan.md`, and `approved-files.txt`.
- The proof: whatever records the run kept of `shared/delivery-contract.md` §2 at the shipping SHA (no file format is required since plan 099).
- What the bodies say: `work/diagnosis/options.md` (the cause and the fix), and the review's and the QA judge's reports under `subagents/`.
- What these phases write, read back on a resume: `sheets/ship.md`, the bodies under `ship/` (`ship/pr-<repo>.md`, `ship/ticket-comment.md`), `report.md` and `final-message.md`.

The know-how is the playbook's own Ship and Finish lines; nothing from the earlier phases is read again.
