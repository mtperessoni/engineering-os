# Verdict, final sheet and the owner's answers (P5)

Read when the proof returns, and again for the fix HEAD after a fix (`references/fix-to-green.md` §6). The main thread does this part, and writes the sheet, the report and the message in one response wherever it can: this is the part of the run a long context makes most expensive.

## 1. Re-read before the sheet

Re-read the status and last update of the ticket and each subject branch's head; when the last update is later than `intake.md`'s, read the criteria too and compare them with it. A new commit makes every row proven before it stale (`shared/ac-verify.md` §4); a changed criterion is a fact on the sheet, with "re-test" as a choice. Say whether the base branch moved since the anchor, and by how many commits, because the rows were proven against the PR head, not against what would merge.

## 2. The verdict

`checks.mjs verdict <run>` computes it from the matrix, the verify block in `evidence/final.md`, the findings as the judge settled them, the `D-n` rows and `verification/design-parity.md` (`references/checks-and-proofs.md` §5), and prints the reason for each step down from PASS. That is the verdict; a gate line that states another is refused. While a `D-n` row is open the verdict is `provisional`; a partial run adds `(partial: <phases not run>)`. A record the tool reads wrong is fixed in the record, never overridden on the sheet.

## 3. The final sheet

- Read `shared/outward.md`, then fill `assets/final-sheet.md` into `sheets/final.md`; read `references/example-final-sheet.md` before the first one of a session.
- Its first line says whether the ticket can move on and counts the `probable` rows, the assumed readings and the states not covered, whenever there are any.
- Each finding says whether it is a defect, whether the change causes it (the judge's `caused` or `already there`) and the fix recommended, and the recommendation follows that attribution.
- Its Facts carry what each answer rests on (the rest of `assets/report.md` Facts waits for the report), the requirement sources that disagreed and the reading taken (`references/test-plan.md` §0), whether the subject had an independent review (a pr-review run, a host approval, or none; read, never run), and on a re-test each previous finding as fixed, still failing or not re-tested (§7 there).
- With a tracker bound, render `ship/ticket-comment.md` as the recommended `0.n` answers would leave it.
- The specs the run wrote go to Next as their own delivery; the run never commits them, except those P6 promotes as regression tests.
- Before printing, in one call: write the summary from `shared/final-message.md` to `sheets/message-G-REPORT.md`, and append the waiting G-REPORT line with `verdict` set to the bare verdict the tool printed, the snapshot `E-G-REPORT-snap` (`shared/run-clock.md`), and `--check` on the finished sheet, the summary and `ship/ticket-comment.md` when rendered (a body under `ship/` gets the render check only: `shared/outward.md`, Render check). Set `status: waiting-human`, `next: 24`, and stop.

The `waiting` and `pass` lines of G-REPORT carry the verdict in a `verdict` field, which the ledger compares with `checks.mjs verdict`, and a `summary` (`shared/gates.md`, Story): the verdict shown, then what the owner decided.

## 4. The answers · outward

In this order, because a design answer can change the verdict the comment reports, and nothing leaves the machine on a body the owner has not seen:
1. The `0.n` design rows: an accepted row becomes a deviation with the owner's answer in `work/layout/d-rows.md`; run `checks.mjs verdict` again.
2. The ticket comment: the sheet showed it rendered with the recommended `0.n` answers; when the actual answers change it, render it again, run the render check, show it and wait for a new yes (`shared/outward.md` §2).
3. Item 1 (the comment), and on a sheet after a fix item 4 (the push, `references/fix-to-green.md` §6), each on its own answer, as `shared/outward.md` §5 says, through `checks.mjs outward` first.

**Re-entry:** an item whose `side_effect` line is in the ledger already ran; read it back, never post or push it again.

Item 2 answered A or B opens P6 for the findings it names; C sends every `FAIL` finding to Next. A finding P6 cannot take (`references/fix-to-green.md` §1) goes to Next as a bug-resolution run with `evidence/F<n>.md` as its input.

**G-REPORT (human).** Passes when the owner settled the final sheet: every `D-n` row accepted or rejected, every offered item answered, and item 1 A (or B after its re-shown body was confirmed) and item 4 A each ran with its `side_effect` line and a matching read-back; a C goes to Next. Graded by the owner's answers; the ledger checks the line's `verdict` against `checks.mjs verdict`. On a fail, an unanswered item waits; an action that did not run is read back and reported. Record: `E-G-REPORT`, the answer lines.
