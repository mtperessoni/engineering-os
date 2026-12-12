# Finish: definition of done, report, learning

Read when: the run reaches Finish, or an exit ends the run. Replaces run-contract v0.2 §5 (G-DOD, G-LEARN, Close the run) and the run-hygiene items of the standard's gates-and-evidence.md §3, so Finish needs no file outside the skill.

## 1. Order

The tail of a run (the report, the label fixes, the final-message draft, the run-note draft) is done by one **closer** subagent from the run folder (`shared/closer-brief.md`, plan 077), so the main thread, at its largest context, makes only the calls that are its decisions: steps 1 and 2 and the Kit retro first, then `E-Finish-snap`, the closer's dispatch (the brief rendered into `subagents/closer-brief.md`, one `eos-executor`) and its return of at most 15 lines, then G-DOD, G-LEARN and the close, and **the owner sees the result** (plan 073, principle 9) when the final message is printed, at the end of the close (§5). The **Kit retro** comes before the dispatch, because its line goes into `report.md`: when the run wrote or ran a browser spec through a bound `e2e_kit` (`shared/workspace.md` §2b), the agent that wrote the specs, continued by its ID (the main thread when it wrote them), follows `e2e-kit/references/retro.md`, and its line goes into `report.md`. The steps below still close the session after it: processes stopped ([R-OPS-01]), `validate` ([R-ART-01]) and the run note ([R-LEARN-01]). Skip it otherwise, and also when the owner stopped the run or an `X-BUDGET` exit fired: then the report lists what the kit lacked, for the harvest. A run that closes `partial` or parks at its ship sheet still runs the retro's spec-commit and catalog parts; a change that needs the code gate waits as a harvest item.

**Depth.** Finish runs at the depth that the Depth line of the go-ahead or plan sheet proposed with its reason and the owner's answer to the go-ahead or plan sheet settled (a bare 'ok' to the Route choice takes the proposed depth; depth follows risk; proof never follows size); without that line it is standard, as below. **Light** (a size-S run, `$EOS_CORE/docs/standards/working-defaults.md` §1) differs in three places, because at that size the closer's brief and dispatch cost more than the tail they take off the main thread:
- no closer: the main thread writes `report.md` (§3, from the playbook's closer inputs: its DoD list, report template and proof check) and `final-message.md` itself, after running `validate` and the proof check as the closer would;
- no `E-Finish-snap` unless a sheet cited time (an estimate): the final message then has a Time line that cites it; else it states no time, and an absence claim cites the newest gate snapshot (`shared/sheets.md`, Outward count);
- G-LEARN folded into the run note: one `append` carries `report.md` and `final-message.md` as `file` blocks (`shared/run-records.md` §4b), the G-DOD and G-LEARN lines and the close (§5), then `log.mjs note` takes the candidate.

Nothing else changes at any depth: the proof bars, the go-ahead and ship stops, every owner answer, the `side_effect` lines, the independent review, the labels, the Kit retro, steps 1, 2 and 6, H-1 to H-5 and a `validate` that passes.

1. **Stop** every process the run started: each `process` line without a later `stopped` or `kept`, by its PID or task id ([R-OPS-01]), then append its `stopped` line; a machine-wide service gets its `kept` line instead (H-1).
2. **List** in the report the worktrees a `step` line marks `made: this run`, with path and branch or SHA; none is removed (run-contract §2a step 5: the owner's cleanup does that once the ticket is merged).
3. At standard depth, append `E-Finish-snap` (run-contract §6a), the one Finish snapshot that `report.md`, the close and the final message cite; dispatch the closer, which writes `report.md` (§3), `final-message.md` (§5) and `work/run-note-draft.txt`, and read its return; a gap in it (a refusal of `validate` or the proof check, a label it could not fix) is the DoD row's `no:` or a question to the owner, never repaired by a second closer. Then append the **G-DOD** line (§2). Without a closer (its dispatch failed, or it hit its ceiling twice), the main thread writes `report.md` itself, as §3 says, and the rest of this order stands.
4. **G-LEARN** (§4).
5. **Close** the run (§5).
6. **Sync the records.** `external` mode, only when `project.yaml` says `remote: allowed`: `node "$EOS_CORE/tools/vault-sync.mjs" --vault <Vault> --paths <run> --message-file <run>/work/sync-message.txt --push`. A local-only project keeps its run on this machine. `in-repo` mode, always, abandoned and failed runs included: `node "$EOS_CORE/tools/artifacts/sync.mjs" sync <run>`, which commits the run and its subject's `logs/` to the `eos-artifacts` branch, leaves binaries and text over 100 KB on the machine, refuses a secret, and adds `--push` only when the owner asked for the push in this session ([R-OUT-01]). A push that would also carry another run committed here without one stops and names it; `--push-all` sends both only when the owner asked for those runs too. A restricted project is never synced. A refused sync or a conflict is reported, never forced.

## 2. G-DOD

**G-DOD (evidence).** Passes when every DOD-n of the playbook has an evidence ID in the ledger and H-1 to H-5 hold. Graded by `ledger.mjs validate` for H-1, H-2, H-3 and H-5 (it prints H-4 as the run's own judgement) and the run's DoD table for the rest. On a fail, complete the item, or list it under Not done with outcome `partial`. Record: `E-G-DOD`, the DoD table in `report.md`.

| ID | Run-hygiene item |
|---|---|
| H-1 | Everything this run started is stopped or removed: processes, containers, temporary files ([R-OPS-01], [R-DOCK-01]); its worktrees stay and are listed (§1 step 2). What else stays is listed in the report with why; a machine-wide service the run started but may not stop (a container runtime, say) gets a `process` line with `event: kept` and a `reason`, so it is not counted as an orphan. |
| H-2 | Every outward action had the owner's answer in the session that took it ([R-OUT-01]): each `side_effect` line of an outward action (push, PR, comment, reply, resolve, re-request, description, upload, verdict) has an `answer` line for its item; a commit cites the go-ahead answer. |
| H-3 | Every fact line of the report and the final message carries its label (the final message passes the label check of run-contract §7 when it is written, §5), and every count they state equals its sheet's (run-contract §7, Labels). |
| H-4 | Every check whose result feeds a claim ran at the commit the report names; evidence older than a later commit that touched its files was rerun. |
| H-5 | `state.yaml` `next:` is G-LEARN: the run will be closed with its final status and `next: END` at the close step (§5), where `validate` checks it; `intake.md` and `report.md` exist, and `final-message.md`, written at the close before the status is set (§5), completes the core files (run-contract §4, Layout); so the G-DOD line never cites `final-message.md`. |

The DoD table in `report.md`: the playbook's DOD-n rows and the H-4 row, judged by the run with an evidence ID. H-1 to H-3 and H-5 are not copied (`ledger.mjs validate <run>` prints them); the report adds the worktrees, containers and temporary files the run left, each with an evidence ID, or says none.

```markdown
| Item | What | Evidence | Met |
|---|---|---|---|
| DOD-1 | <the item, as the playbook words it> | E-<id> (<file>) | yes / no: <why> |
```

The gate passes only when `report.md` exists (run-contract §5, Honesty): write the report, then append the gate line.

## 3. report.md

Written in English by the closer (`shared/closer-brief.md`), or by the session that runs the playbook when no closer ran. A playbook's own closing template, when it has one, fills these sections; without one, use them as headings:
- **Outcome**: `done`, `partial` or `abandoned`, and one sentence on what the owner has now.
- **DoD**: the table of §2.
- **Claims**: each labelled as run-contract §7 says.

The timeline and the deviations are not hand-written: phases and minutes are `node "$EOS_CORE/tools/run-log/log.mjs" phases <run>`, deviations the ledger's `deviation: true` lines, hygiene `ledger.mjs validate <run>`. The report adds only the rework (review rounds, steps taken back, failed gates), when there is any.

Defaults, side effects and time are told once, in `final-message.md` (§5), never here, except the go-ahead record `closing.md` keeps (the defaults the owner could change, the bases and the planned outward actions as they stood at the go-ahead). Not done and Next are written here, as the `## Not done` and `## Next` sections the cockpit reads; the final message takes them from here.

## 4. G-LEARN

**G-LEARN (evidence).** Passes when the run note's candidate is chosen: one line with its evidence ID when a gate failed, a deviation was taken, the owner corrected the run or the Kit retro found a gap in Core's kit, else none. Graded by the run's reading of its ledger. On a fail, choose it. Record: `E-G-LEARN`.

A run writes no lessons and no `learning` entry ([R-LEARN-01]): `run-audit` reads the ledger's fails, exits and deviations itself. A fact the run proved by execution is kit memory instead, already committed to the run's kit worktree when it was learned (`shared/knowledge.md` §11), which the Kit retro merges. Under an evaluation override (`shared/resume.md` §5) the candidate goes to `<run>/learning-inbox.md`, which the gate cites.

## 5. Close the run

Right after G-LEARN, and on every exit that ends the run: `final-message.md` (below, drafted by the closer, which also ran its label check, or at light depth by the main thread, §1), then set `status:` and `next: END` (as `state: {status: <status>}` and `next: END` on a line of the append that carries `final-message.md` as a `file` block or `--check`, so the file exists first and `state.yaml` needs no edit), run `validate`, write the run note from `work/run-note-draft.txt` (at light depth from the candidate G-LEARN chose) ([R-LEARN-01], with `--candidate` when chosen; none under an evaluation override), then print the message. `validate` fails a run whose G-LEARN passed while its status is still open, because an open run would be resumed by the next invocation instead of starting a new run, and a closed run that lacks a core file.
- `done`: every DoD item of the playbook is met (or not applicable as the playbook says) and no exit fired. Not done may still hold out-of-scope findings, Lows left under the Lows-stop rule, and outward items answered C: those go to Next and leave the run done.
- `partial`: a DoD item is unmet, or an exit fired (`X-DEP`, `X-BUDGET`, a handoff, and the rest of `shared/exceptions.md`).
- `abandoned`: the owner stopped it.

The final message is written from `shared/final-message.md` (its choices are `report.md` Next; its time, when it states one, cites `E-Finish-snap`), with the label check run on it (run-contract §7), before the status is set.
