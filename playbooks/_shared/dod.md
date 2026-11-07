# Finish: definition of done, report, learning

Read when: the run reaches Finish, or an exit ends the run. Replaces run-contract v0.2 §5 (G-DOD, G-LEARN, Close the run) and the run-hygiene items of the standard's gates-and-evidence.md §3, so Finish needs no file outside the skill.

## 1. Order

1. **Stop** every process the run started: each `process` line without a later `stopped`, by its PID or task id ([R-OPS-01]), then append its `stopped` line.
2. **Remove** the worktrees a `step` line marks `made: this run` (run-contract §2a step 5), except a tree the playbook keeps (a fix tree with unpushed work, which the report lists).
3. Write `report.md` (§3), then append the **G-DOD** line (§2).
4. **G-LEARN** (§4).
5. **Close** the run (§5).
6. **Sync the Vault**, only when `project.yaml` says `remote: allowed`: `node "$EOS_CORE/tools/vault-sync.mjs" --vault <Vault> --paths <run> --message-file <file> --push`. A local-only project keeps its run on this machine. A refused sync is reported, never forced.

## 2. G-DOD

`G-DOD · evidence · pass: every DOD-n of the playbook has an evidence ID in the ledger, and H-1 to H-5 hold · on fail: complete the item, or list it under Not done with outcome partial · record: E-G-DOD, the DoD table in report.md`

| ID | Run-hygiene item |
|---|---|
| H-1 | Everything this run started is stopped or removed: processes, containers, worktrees, temporary files ([R-OPS-01], [R-DOCK-01]). What stays is listed in the report with why. |
| H-2 | Every outward action had the owner's answer in the session that took it ([R-OUT-01]): each `side_effect` line of an outward action (push, PR, comment, reply, resolve, re-request, description, upload, verdict) has an `answer` line for its item; a commit cites the go-ahead answer. |
| H-3 | Every fact line of the report and the final message carries its label, and every count they state equals its sheet's (run-contract §7, Labels). |
| H-4 | Every check whose result feeds a claim ran at the commit the report names; evidence older than a later commit that touched its files was rerun. |
| H-5 | `state.yaml` `next:` is G-LEARN: the run will be closed with its final status and `next: END` at the close step (§5), where `validate` checks it. |

The DoD table in `report.md`, one row per item, the playbook's DOD-n first, then H-1 to H-5:

```markdown
| Item | What | Evidence | Met |
|---|---|---|---|
| DOD-1 | <the item, as the playbook words it> | E-<id> (<file>) | yes / no: <why> |
| H-1 | Nothing left running | E-G-DOD-H1 | yes |
```

The gate passes only when `report.md` exists (run-contract §5, Honesty): write the report, then append the gate line.

## 3. report.md

Written in English by the session that runs the playbook. A playbook's own closing template, when it has one, fills these sections; without one, use them as headings:
- **Outcome**: `done`, `partial` or `abandoned`, and one sentence on what the owner has now.
- **DoD**: the table of §2.
- **Claims**: each labelled as run-contract §7 says.
- **Defaults taken and deviations** (run-contract §7).
- **Side effects**: each outward action with its host id; "none" when there were none.
- **Not done**: each item with where it goes (Next, a new delivery, a handoff).
- **Time**: estimate, `stop_at_min`, spent, the spent minutes citing the budget record made for the report (run-contract §6); the difference feeds `shared/estimating.md` calibration.
- **Next**: numbered choices for the owner (run-contract §7).

## 4. G-LEARN

`G-LEARN · evidence · pass: the ledger holds at most 3 learning candidates, or one learning line "nothing worth keeping: <reason>" with destination none, and every gate fail, exit and deviation of this run as a playbook-feedback learning line · on fail: complete it · record: E-G-LEARN`

- Each candidate goes where [R-LEARN-01] says (`destination: project` or `promotion`), written as run-contract §10 (Write back) describes; under an evaluation override (run-contract §4) both go to `<run>/learning-inbox.md`, and the gate cites that file.
- Playbook feedback (`destination: playbook-feedback`) does not count toward the 3: it is how the next version of the playbook gets written. Name the step, what happened and the proposed change.

## 5. Close the run

Right after G-LEARN, and on every exit that ends the run: set `status:` to `done` (every DoD item met), `partial` (an item under Not done, a handoff, an exit) or `abandoned` (the owner stopped it); set `next: END`; run `validate`. `validate` fails a run whose G-LEARN passed while its status is still open, because an open run would be resumed by the next invocation instead of starting `r<N+1>`.

Then send the owner the final message: outcome, the claims that matter, each with its label and every count as the sheet or report states it (run-contract §7, Labels), and the numbered choices of `report.md` Next, which end it.
