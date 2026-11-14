# Plan 051: proofs that prove, and records that cost less

Status: approved 2026-11-14, building. Owner yes: 2026-11-14, "Implemente as correções e siga em frente, rodo em modo automatico", on the design's choices; an answer naming no item takes each recommended option (D1 as written, D2 A, D3 A, D4 A, D5 the revised order, D6 A, D7 A: the pilot is planned after the next audit, not built here). Owner's request: 2026-11-14, after the run audit of that day ("cria um plano para corrigir e melhorar ... toda essa infraestrutura, esse harness que a gente tem"). Size L: six slices, each stopped and reported at its end ([R-DEL-02]). The owner's review of this plan is the design review.

Source: `run-audit-r3` in the audited project's Vault (`tickets/run-audit/runs/run-audit-r3/`): `sheets/findings.md`, `report.md`, `work/analysis.md`, `work/cost-classes.txt`, `work/ledger-metrics.txt`, `work/vault-weight.md`, and one case draft per finding in `work/cases/`. Numbers below are that audit's; this file names no project, ticket or client.

## Why

The week held 24 delivery runs. After plan 050 the bug runs got cheaper and cleaner (median 31.2M tokens against 47.1M, no judge fail in 4 of 8 against 2 of 11, the failed skill call gone), on smaller tickets. Four things did not move, and each has a cause this repository owns:

1. **A proof that does not prove.** In 3 of the 8 later runs a `confirmed` claim was not shown by its evidence; in the two newest the owner's question found it after the run said done. One run passed final verification with its own reproduction still red. Plan 050 took this as its first finding and the judged rate stayed (5 of 11, then 3 of 8).
2. **Records cost a third of a run.** Over the 8 later runs (101.91 dollars), ledger calls were 15 % and run documents 18 % of the cost. Plan 036 measured 16 % and 19 %. EFF-06 and EFF-27 already say what to do; text did not move the number. The design's measurement (`design.md` §1) corrected this plan's first reading: the cost is about 30 calls a run that only keep books, several of them ordered by the contract itself, not the small evidence files, which are 0.3 % of the re-read tokens and stay.
3. **Review rounds that recheck nothing serious.** 37 rounds in 15 bug runs, 22 after the first, and no first round found a Critical or High. The cause is one bullet: `p5-review.md` orders "a fix of any severity gets one more round", against [R-REV-01] and EFF-11.
4. **The owner undoes or repairs by hand.** Hyper opens the PR as a draft and the owner marked it ready in every shipped hyper run (4 runs); 8 runs sit open in the Vault; 38 lessons were written in a week and none triaged; the cockpit's "last check was red" fires on 7 of 8 runs, 6 of which the judges accept.

Playbook, rule and map reads are 11 % of the main thread's tokens but 4 % of the cost, so they are not in this plan (EFF-29).

## Decisions

Each waits for the owner; the recommended option is what the slices below assume.

- D1. Scope. The audit's findings 1 to 9 and 11 are planned; finding 10 (an owner decision taken by the agent: one later run) is watched, with no change. Recommended: as written.
- D2. Hyper's PR. A) ready when the owner's request asked for a ready PR or every AC is `confirmed`, draft when an AC is `probable` (recommended: it keeps the draft where a human check is still owed). B) always ready. C) keep the draft. The draft is a safety default, so this is the owner's call ([R-SAFE-01]).
- D3. Lessons. A) the write at G-LEARN stays, and run-audit's Finish offers the inbox for triage in one sheet, each entry promote or drop (recommended: the loop of [R-LEARN-01] gets a place where it closes). B) a run writes a lesson only when a gate failed or a deviation was taken. C) leave as is, triage by hand.
- D4. The audit's own tooling. A) the code pass prints cost by class from the measure that plan 036 already wrote, and phase minutes from the ledger, so an audit writes no one-off script (recommended; two audits in a row wrote them). B) leave the audit as is.
- D5. Order: 1, 2, 4, 3, 3b, 5, 6 (recommended after the design: the wrong-result failure, then the review rounds and the owner's turns, whose gain is certain, then the two small cost slices). Slice 6 can run any day: it touches no Core file, and its context print is worth doing first.
- D6. Phase files. A) a small tool prints a phase's files in one call (recommended: the sentence that asks for it is already in the contract and did not hold). B) text only. C) drop slice 3b.
- D7. After these slices: a pilot on three bug runs that continues in a second session at the go-ahead, resuming from `state.yaml`, so the fix, review and verification phases start near the start context (`design.md` §3: an estimated 20 % of the main thread's tokens, not measured). A) plan it after this plan's next audit (recommended) B) no.

## Slices

Every change goes through the loop of `docs/standards/evaluation/eval-driven-development.md` §2: the case exists and is red before the change. A slice says which grader holds it. No slice adds a rule where a script can check (the promotion queue's lesson of 2026-11-07: an every-line rule needs a mechanical check, not a reminder).

1. **Proof that proves** (bug-resolution P6, `evidence-records.md` §3 and §4, `checks.mjs` or `validate`). The reproduction of G1, rerun at HEAD, becomes a row of `evidence/final.md` and part of G4's predicate; a promoted test whose assertion differs from G1's leaves AC-1 `probable` and puts an item on the ship sheet; a "none" line labelled `confirmed` must cite the check that found none (the label check reads it). Graders: a code check that fails a G4 `pass` line when the final record lacks a green reproduction row; one eval case from the audit's case draft 3, red in 3 trials first; rubric J3 in the field. Estimate 90 minutes.
2. **Review closes when nothing serious is open** (bug-resolution P5). Delete the "Recheck after any fix" bullet; a Critical or High keeps its recheck, a Medium or Low fix is proven by steps 17 and 18. Grader: a text test that no playbook file orders a recheck for every severity, red first. Replay: 22 of 37 rounds, each a reviewer dispatch of about 6 minutes plus a fix continuation. Estimate 45 minutes.
3. **Fewer calls that only keep books** (`ledger.mjs`, run contract §4 and §6, `evidence-records.md` §2; `design.md` §2.3). No record is removed: `append` validates and prints the budget itself, `append --check <file>` runs the label check in the same call, and the contract loses the sentences that ordered those calls alone. The replay this slice owed is done (`design.md` §1): about 4 of a run's 121 calls, 3 % to 4 % of the re-read tokens. Graders: `ledger.test.mjs`, `lean-records.test.mjs`, the contract's byte ceiling. Estimate 60 minutes.
3b. **A phase's files in one call** (`tools/playbooks/phase.mjs`, bug-resolution's `SKILL.md`; `design.md` §2.4; decision D6). The same text, loaded by one call per phase instead of about 14 calls a run that only read: about 4 % of the re-read tokens. Estimate 75 minutes.
4. **Hyper ships what was asked; intake opens the ticket's attachments** (`shared/hyper.md`, `shared/sheets.md` §5a, bug-resolution P0). D2's answer, in the two hyper lines that say "draft PR"; the intake lists each attachment as read, or not read with its reason, before the scope line (two later runs led with a cause the ticket's own captures refute). Graders: a contract check on the `side_effect` lines; a contract check on `intake.md`. Estimate 45 minutes.
5. **Tools that tell the truth** (`tools/run-log/log.mjs`, `tools/eval/collect.mjs`, run-audit, `shared/estimating.md`). The digest orders known checks by time before it takes the last, so `last_check_red` stops firing on a subagent's earlier red; D4's answer; run-audit carries the verdicts of a run with no ledger line since its last audit, by rule, and its first read becomes an offer, not a gate (unanswered in three audits); the estimating rows are set again from the week's actuals (elapsed passed the estimate in 12 of 14 bug runs). Graders: unit tests red first. Estimate 90 minutes.
6. **Vault upkeep, by hand, on the owner's word** (no Core file; a session opened in the audited project, [R-PROJ-01]). Close or abandon each of the 8 open runs; one housekeeping pass (C8 to C10, which exist since plan 039 and have not run there: a tool cache of 568 KB inside a run, 152 kept ledger inputs, 30 groups of identical copies, 7 folders under `runs/` that are not runs); triage the inbox's 38 entries; print one session's context split, to learn what the 90k tokens a session starts with are made of. That number decides whether a later plan on the start context is worth writing. Estimate 75 minutes.

Out of scope: restructuring a playbook; feature-development (no run of it since plan 050, so nothing here is measured on it); a schedule or hook for upkeep (maintenance stays manual); the start context itself, until slice 6 measures it; any push beyond Core's private remote.

## Done when

Per slice:

1. Its case or test is recorded red before the change, then green; `tools/playbooks` and the touched tools' suites are green against their baseline, the contract's byte ceiling included.
2. One review round over the slice's diff, no Critical or High left open ([R-REV-01]).
3. The plan as a whole removes more playbook text than it adds; slice 3 shows its replay number in this file's log before its first edit.

For the plan, counted by the next run audit over at least 8 new runs:

4. A confirmed claim its evidence does not show: at most 1 of 8 (now 3 of 8). Review rounds after the first with no Critical or High: 0 (now 8 of 14). Calls that only record or only read documents: at most 33 of a run's calls (now 43 of 121). Owner turns spent marking a PR ready: 0 (now 3). A target missed is reported with its number, and its slice is reopened or reverted, never left as text that did not work.

Total estimate: 510 minutes over seven slices (`design.md` §4 has the table; slice 1 is 120 minutes there, with its three checks).

## Coordination

- Another session works in this tree (engineering-os-fb, idle when this was written). Slices 1 to 5 touch `playbooks/bug-resolution/`, `playbooks/_shared/`, `playbooks/run-audit/`, `tools/run-state/`, `tools/run-log/`, `tools/eval/`: tell it before the first edit, and commit by explicit path.
- Runs in flight read the playbook at their own start; a slice lands between runs, never under one.

## Log

- 2026-11-14: written from the owner's request, after run-audit-r3 closed. Not committed: the owner has not asked for a commit.
- 2026-11-14, design (`design.md`), on the owner's request: three measurements over the 8 later runs and an independent read of the three runs whose proof failed. Slice 3 redesigned (its first target, the small evidence files, is 0.3 % of the re-read tokens and stays); slice 3b, D6 and D7 added; the third target changed. Expected for the whole plan: about 10 % to 15 % of a bug run's tokens and about 10 minutes on the runs that had a recheck round; the start context (96k a session, 32.5 % of the re-read tokens) and the context of late calls are the larger levers and are outside these slices.
- 2026-11-14: the owner's yes (Status). Build: slices 1 and 3 in one executor chain and 3b and 5 in another, each in its own worktree ([R-AGT-01]); slices 2 and 4 on the main thread; one review over the combined diff. Slice 6 is the Vault's and waits for a session opened in that project. The eval case of slice 1 (three trials) is not run in this build: its code checks are held by unit tests, red first, and the case stays a draft in the audited project's Vault.
