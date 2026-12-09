# P4 Fixes and P5 Recheck (steps 11 and 12; G5.1)

Read when the owner answers an item A, B or D; with none, go to Finish.

## P4 Fixes, answered items only

11. **Fix each item answered A or B**, in sheet order, as the smallest change that closes it ([R-DEL-03]); B uses the owner's wording. Before the first fix, write the files of the items answered A or B, and `tools/doc-audit/allow.tsv` when an item is answered D, to `<run>/approved-files.txt` (contract §2c), as paths from the tree root. Then write `git -C <tree root> rev-parse HEAD` to `evidence/p4-head-before.txt`, and the paths already changed to `evidence/p4-dirty-before.txt`: `git -C <tree root> diff --relative --name-only HEAD` plus `git -C <tree root> ls-files --others --exclude-standard`. Item D adds the allowlist row (check, file, message text, separated by tabs) to `tools/doc-audit/allow.tsv` in the audited tree. Item C changes nothing. Each fix appends a `step` line with the item and the files it changed.
    - Change only what the item names ([R-SCOPE-03]); a new problem found while fixing becomes a new item on a follow-up sheet, not part of this fix.
    - A rule or standard changes only with the today vs proposed the owner accepted ([R-DEL-06]); a safety net only on an explicit yes to that item ([R-SAFE-01]).
    - Edit Markdown directly ([R-EDIT-01]). Never edit a generated file; fix its source ([R-SSOT-01]).
    - Shared-tree git ([R-GIT-01]) is blocked by the guard hook (`tools/hooks/guard.mjs`). Commit only on the sheet's commit choice or the owner's request, with the message in a file; otherwise the fixes stay uncommitted, citing that answer line.
    - Nothing is pushed, posted or published ([R-OUT-01]).
    - Answered items beyond one slice (about 30 files or 2 hours, [R-DEL-01]): cut them into slices on the sheet and stop at each slice end ([R-DEL-02]).

## P5 Recheck (G5.1)

12. **Rerun the checker** with the same scope into `evidence/p5.jsonl`, and compare it with `p1.jsonl` by check, file and message: the findings of every fixed item are gone, and no touched file has a new error finding. Re-apply the judgment check of each fixed judgment item to the changed lines only. When the fix touched a script or its tests, run the tests of the touched files ([R-TEST-02]).
    `G5.1 · check · pass: every fixed item's findings are absent from evidence/p5.jsonl and no touched file has a new error finding · on fail: P4 for that item, at most twice, then X-REPEAT (shared/exceptions.md) · record: E-G5.1, evidence/p5.jsonl`
