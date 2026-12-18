# Plan 101: lean run records

**Status:** done (2026-12-17). Owner's yes in session ("Siga em frente ... pode implementar"), after the plan 099 A/B.

## Diagnosis

The A/B of 2026-12-17 (plan 100's shelf-app B1 case, one trial per arm, run as subagents) gave the new bug-resolution 3.0 min and 29 calls, against 1.9 min and 11 calls with no playbook and 23.9 min and 80 calls for the playbook before plan 099. Of the new arm's 29 calls, about 9 were run records: lines written one call at a time, a `process` line refused for a missing `pid`, stray logs moved under `work/`, and 3 calls lost at the close, because nothing told the agent that a closed run needs `final-message.md`, `report.md` and `next: END` (confirmed, the trial's transcript).

## Goal

A delivery run writes its records in one call per owner stop and closes in one call.

## Plan

1. `ledger.mjs close <run> <done|partial|abandoned> --final <file>`: writes `final-message.md`, `report.md` when the run has none, and the closing step line, then validates; a refused close restores the files.
2. `delivery-contract.md` §4 Records: one `append --batch` per owner stop, `process` lines only for a process left running, notes under `work/`, the close command.

## Out of scope

The other playbooks' Finish (`shared/dod.md`), the cockpit, the derivation of records from transcripts.

## Done when

1. `tools/run-state/ledger-close.test.mjs` fails before the change and passes after it (confirmed: 2 of 3 failed before; 5 of 5 pass with the review's cases).
2. The touched folders' tests pass, one file at a time.
3. An independent review leaves no Critical or High open.
4. The A/B's new arm is run again on the same case, its calls and time compared with the first run.

## Log

- 2026-12-17: A/B rerun of the new arm on the same case (one trial, subagent): 7 of 7 checks, 2.6 min, 21 calls, 81k tokens, against 3.0 min, 29 calls and 86k before this plan, and 1.9 min, 11 calls with no playbook (confirmed, the trial's transcript and `grade.mjs`). Its run closed without `intake.md`, so `close` now refuses before writing anything when `intake.md` is missing, and the contract puts the request in the first batch.
- 2026-12-17: independent review, 0 Critical, 0 High, 3 Medium, 4 Low. Fixed: the close runs the render and label check on the files it writes; it refuses an already-closed run and restores its files on a refused line (tested); the contract splits a stop into the sheet with its waiting gate before the stop and the answer with the passing gate after it. Left as Low: `report.md` copied from the final message when the run wrote none (the cockpit's `## Not done` reading may show no reason on a partial run), and the label check counting the same text twice.
