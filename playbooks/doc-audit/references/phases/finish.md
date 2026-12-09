# Finish (step 13)

Read when the run closes.

## Finish

13. Run `shared/dod.md` with this playbook's items, the record of SKILL.md Done when:
    - DOD-1: G1.1 passed over the whole scope.
    - DOD-2: G2.1 passed, or the documents not reached are under Not checked.
    - DOD-3: no file changed without an item answered A, B or D. With none answered A, B or D, DOD-3 is `n/a: nothing fixed`, citing E-G3.1. Otherwise, with `evidence/p4-dirty-before.txt` empty, run `node "$EOS_CORE/tools/run-state/checks.mjs" files --approved <run>/approved-files.txt --repo <tree root> --base <the SHA in evidence/p4-head-before.txt>` into `evidence/`, which computes the changed set itself. With paths dirty before P4, write the changed set (`git -C <tree root> diff --relative --name-only <that SHA>` plus `git -C <tree root> ls-files --others --exclude-standard`, minus `p4-dirty-before.txt`) to `evidence/p4-changed.txt` and pass `--changed` instead. DOD-3 cites that output. In a shared tree, a path outside the list that another session changed is named in the report as such, with the `git log` or status line that shows it.
    - DOD-4: G5.1 passed for every fixed item, and Done when 4's proof for a fix that touched a script.
    - DOD-5: Done when 5.

    `report.md`: counts by check before and after, items fixed, left open, answered C and allowlisted, the No-fix rows, the per-document scores, what was not checked, time and spend.

    **Closing message**, written from `shared/final-message.md` (read it and `shared/sheets.md` Labels now), labelled as that Labels section says, with the label check of contract §7 before printing. A finding keeps its record's label (a reading stays `probable` unless its quoted line was checked), and a finding the message names is on the sheet as an item or a No-fix row. Its record holds each stated value: the time is the value of `E-Finish-snap` and cites it (`shared/dod.md` step 3), each count as the sheet or `p5.jsonl` states it. The message points to the sheet's Defaults taken line instead of repeating it. It ends on the numbered choices, keeping the sheet's item numbers when it repeats them (contract §7), with a commit choice while fixes are uncommitted.
