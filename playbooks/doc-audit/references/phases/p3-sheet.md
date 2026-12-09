# P3 Findings sheet (steps 9 and 10; G3.1)

Read when step 9 or 10 is next.

## P3 Findings sheet (G3.1)

The sheet stands alone: each item says what is wrong, where, what the fix is and what it touches.

9. **Group findings into items**: one item per fix, not per finding (24 links to one moved file are one item). Order: High, then Medium, then Low, as the checklist's priority table defines them. For each item: the findings with their evidence, the proposed smallest fix ([R-DEL-03]) worded so it could be applied as written, the files it touches, its estimate, and its class: a change to a rule or standard shows today vs proposed ([R-DEL-06]); a safety net names [R-SAFE-01]. Read `references/fix-patterns.md` before proposing the first fix.
    - **Coverage.** Every failure line of `evidence/judgment.jsonl` maps to one item, or to a row of the sheet's "No fix" list that says `no fix: <reason>` (a part only the owner can name, SKILL.md Hard limits; a finding already covered by another item). A failure on neither never reaches the owner, who decides from the sheet alone. Count before printing: failures = findings on items + No-fix rows.
    - A proposed fix states only what the documents already hold; when another document of the scope names the missing part, the fix cites that `file:line`.
10. **Write the sheet.** Read `shared/sheets.md` (contract §5a, §7) first. Fill `assets/findings-sheet.md` into `sheets/findings.md`; `references/example-findings-sheet.md` shows a filled one, read it before the first sheet of a session. Every fact line ends with its label (contract §7, Labels), which cites an evidence ID, never a file path: a checker finding is `confirmed` with E-P1, a reading is `probable` until the quoted line is checked. The commit choice is the template's. Append the waiting G3.1 line, which is the snapshot `E-G3.1-snap` (contract §6a), with `--check sheets/findings.md`, which runs the render and label checks of contract §7 in that call; fix every line it prints. Print the sheet, summarise it to the owner from `shared/final-message.md` (by default two or three lines, the choices last), set `status: waiting-human` and `next: P4`, and stop.
    `G3.1 · human · pass: the owner answered the items, each A, B, C or D · on fail: an unanswered item stays open, is never fixed and goes to the report · record: E-G3.1, the answer lines`
