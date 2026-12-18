# Finish: definition of done, report, learning

Read when: the run reaches Finish, or an exit ends the run. Replaces run-contract v0.2 §5 (the DoD gate, the learning gate, Close the run) and the run-hygiene items of the standard's gates-and-evidence.md §3, so Finish needs no file outside the skill.

## 1. Order

The run closes with `node "$EOS_CORE/tools/run-state/ledger.mjs" close <run> <done|partial|abandoned> --final <file>` (plan 102): one call writes `final-message.md` from the file, writes `report.md` from it when the run has none, runs the render and label checks on what it wrote, appends the closing step (`next: END`, the status), writes the run note, prints what validate still finds as warnings (exit 0) and names the records sync. It refuses a run already closed and a run without `intake.md`. Records are batched per owner stop (`shared/delivery-contract.md` §4, Records), so Finish is at most one `node "$EOS_CORE/tools/run-state/ledger.mjs" append --batch` call and the `close` call; no gate line is written at Finish. The owner sees the result when the final message is printed after `close` exits 0 (plan 073, principle 9). The **Kit retro** runs only when the owner asked for it (`/e2e-kit` retro, `e2e-kit/references/retro.md`); its line, when it ran, goes into `report.md`.

The tail (the report, the label fixes, the final message, the run-note draft) is written by the main thread when the run is short. A **closer** subagent from the run folder (`shared/closer-brief.md`, one `eos-executor`) is optional: dispatch it only when the run is long enough that reading its records at the main thread's context costs more than the brief, and a gap in its return (a refusal of `validate`, a label it could not fix) is the DoD row's `no:` or a question to the owner, never repaired by a second closer.

**Time and keeps.** Finish writes no snapshot line. The final message states time only when a sheet cited time (an estimate); it then cites the newest gate snapshot, and an absence claim cites that snapshot too (`shared/sheets.md`, Outward count).

Finish keeps the proof bars, the go-ahead and ship stops, every owner answer, the `side_effect` lines, the independent review, the labels, steps 1, 2 and 5, H-1 to H-5 and a `validate` that passes: `close` prints what validate still finds as warnings and exits 0, and each printed warning (an outward action with no answer, H-2; a fact with no label, H-3; any other) is fixed in the run's records or listed under Not done in the final message.

1. **Stop** every process the run started: each `process` line without a later `stopped` or `kept`, by its PID or task id ([R-OPS-01]); its `stopped` line goes in the batch of step 3. A machine-wide service gets its `kept` line instead (H-1).
2. **List** in the report the worktrees a `step` line marks `made: this run`, with path and branch or SHA; none is removed (run-contract §2a step 5: the owner's cleanup does that once the ticket is merged).
3. **Write** `report.md` (§3, from the playbook's DoD list and report template) and the final message (§5) in the owner's language, and run `node "$EOS_CORE/tools/run-state/ledger.mjs" validate <run>`; the one batch carries the `stopped` lines and `report.md` as a `file` block (its render and label checks run inside the append).
4. **Close** the run (§5); `close` writes the run note (§4).
5. **Sync the records.** `close` prints the command for this run (`records sync: ...`, or `none` and why); run it as printed. `external` mode, only when `project.yaml` says `remote: allowed`: `node "$EOS_CORE/tools/vault-sync.mjs" --vault <Vault> --paths <run> --message-file <run>/work/sync-message.txt --push`. A local-only project keeps its run on this machine. `in-repo` mode, always, abandoned and failed runs included: `node "$EOS_CORE/tools/artifacts/sync.mjs" sync <run>`, which commits the run and its subject's `logs/` to the `eos-artifacts` branch, leaves binaries and text over 100 KB on the machine, refuses a secret, and adds `--push` only when the owner asked for the push in this session ([R-OUT-01]). A push that would also carry another run committed here without one stops and names it; `--push-all` sends both only when the owner asked for those runs too. A restricted project is never synced. A refused sync or a conflict is reported, never forced.

## 2. Done and hygiene

**Evidence.** Done passes when every DOD-n of the playbook is shown by a record the report names (an evidence line, a file or a command's result) and H-1 to H-5 hold. `node "$EOS_CORE/tools/run-state/ledger.mjs" validate` grades H-1, H-2, H-3 and H-5 (it prints H-4 as the run's own judgement) and the DoD table in `report.md` the rest. An item not met is completed, or listed under Not done with outcome `partial`.

| ID | Run-hygiene item |
|---|---|
| H-1 | Everything this run started is stopped or removed: processes, containers, temporary files ([R-OPS-01], [R-DOCK-01]); its worktrees stay and are listed (§1 step 2). What else stays is listed in the report with why; a machine-wide service the run started but may not stop (a container runtime, say) gets a `process` line with `event: kept` and a `reason`, so it is not counted as an orphan. |
| H-2 | Every outward action had the owner's answer in the session that took it ([R-OUT-01]): each `side_effect` line of an outward action (push, PR, comment, reply, resolve, re-request, description, upload, verdict) has an `answer` line for its item; a commit cites the go-ahead answer. |
| H-3 | Every fact line of the report and the final message ends with its word label, `(confirmed)` or `(probable)` (`close` runs the label check of run-contract §7 on what it writes, and the batch on `report.md`), and every count they state equals its sheet's (run-contract §7, Labels). |
| H-4 | Every check whose result feeds a claim ran at the commit the report names; evidence older than a later commit that touched its files was rerun. |
| H-5 | `state.yaml` is closed with its final status and `next: END` by `close` (§5), and `intake.md`, `report.md` and `final-message.md` exist (run-contract §4, Layout). |

The DoD table in `report.md`: the playbook's DOD-n rows and the H-4 row, judged by the run, each naming what shows it. H-1 to H-3 and H-5 are not copied (`node "$EOS_CORE/tools/run-state/ledger.mjs" validate <run>` prints them); the report adds the worktrees, containers and temporary files the run left, or says none.

```markdown
| Item | What | Evidence | Met |
|---|---|---|---|
| DOD-1 | <the item, as the playbook words it> | <the record or command that shows it> | yes / no: <why> |
```

## 3. report.md

Written in English by the session that runs the playbook, or by the closer when one ran (`shared/closer-brief.md`). A playbook's own closing template, when it has one, fills these sections; without one, use them as headings:
- **Outcome**: `done`, `partial` or `abandoned`, and one sentence on what the owner has now.
- **DoD**: the table of §2.
- **Claims**: each labelled as run-contract §7 says.

The timeline and the deviations are not hand-written: phases and minutes are `node "$EOS_CORE/tools/run-log/log.mjs" phases <run>`, deviations the ledger's `deviation: true` lines, hygiene `node "$EOS_CORE/tools/run-state/ledger.mjs" validate <run>`. The report adds only the rework (review rounds, steps taken back, failed gates), when there is any.

Defaults, side effects and time are told once, in `final-message.md` (§5), never here, except the go-ahead record `closing.md` keeps (the defaults the owner could change, the bases and the planned outward actions as they stood at the go-ahead). Not done and Next are written here, as the `## Not done` and `## Next` sections the cockpit reads; the final message takes them from here.

## 4. Run note

A run writes no lessons and no `learning` entry ([R-LEARN-01]): `run-audit` reads the ledger's fails, exits and deviations itself. `close` writes the run note beside the run; `close` also writes the run's metrics line and takes the note's title from the final message's first heading or line; `--candidate <text>` and `--left <text>` on `close` carry one line when a gate failed, a deviation was taken or the owner corrected the run (from the closer's `work/run-note-draft.txt` when one ran), else none. `log.mjs note` stays for a session with no run. Under an evaluation override (`shared/resume.md` §5: a run name outside the contract's pattern, or a run under the `fixture` project) `close` writes no note and no metrics line, and the candidate goes to `<run>/learning-inbox.md`.

## 5. Close the run

On every exit that ends the run too: write `final-message.md`'s text to a file (from `shared/final-message.md`; its choices are `report.md` Next; its time, when it states one, cites its snapshot), then `node "$EOS_CORE/tools/run-state/ledger.mjs" close <run> <status> --final <file>`. The status:
- `done`: every DoD item of the playbook is met (or not applicable as the playbook says) and no exit fired. Not done may still hold out-of-scope findings, Lows left under the Lows-stop rule, and outward items answered C: those go to Next and leave the run done.
- `partial`: a DoD item is unmet, or an exit fired (`X-DEP`, `X-BUDGET`, a handoff, and the rest of `shared/exceptions.md`).
- `abandoned`: the owner stopped it.

A failed render check writes nothing: fix the lines it prints and run `close` again. Label lines print without refusing and the run is then closed, so run `node "$EOS_CORE/tools/run-state/checks.mjs" labels <file> --run <run>` on the final file first and fix each line it prints. An open run would be resumed by the next invocation instead of starting a new run, and `validate` fails a closed run that lacks a core file.
