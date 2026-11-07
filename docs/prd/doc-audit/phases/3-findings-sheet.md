# P3 Findings sheet

> Load this when you change how a doc audit turns findings into items, which fix it proposes, what it refuses to invent, or the sheet's choices.

## Purpose

One sheet that stands alone: each item says what is wrong, where, what the fix is and what it touches. Findings that share one fix are one item; a gap only the owner can fill is a No-fix row, never an invented fix.

## How it runs

```flow
start: Judgment lines written
step: Group findings into items | one item per fix, not per finding
step: Propose the smallest fix | from the fix patterns
check: Does a document name the missing part? | | yes
  no -> note: A No-fix row | "only the owner can name it"
check: Every failure on an item or a No-fix row? | count before printing | yes
step: Sheet | per-document scores, items, No-fix, Not checked, commit choice
owner: The owner answers | G3.1 | per item A, B, C or D
end: On to the fixes
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| DOC-SHEET-01 | Findings are grouped into one item per fix, not per finding (24 links to one moved file are one item), ordered High, Medium, Low by the checklist's priority table. | The owner answers fixes, not symptoms. | `SKILL.md` step 9; `references/judgment-checklist.md` §5 |
| DOC-SHEET-02 | Each item states its findings with evidence, the proposed smallest fix worded so it could be applied as written, the files it touches, its estimate, and its class: a rule or standard change shows today against proposed [R-DEL-06]; a safety net names [R-SAFE-01]. | The owner decides from the item alone. | `SKILL.md` step 9; `assets/findings-sheet.md` |
| DOC-SHEET-03 | The proposed fix follows the fix patterns: point a dead link at what exists, use the rule ID the rules hold, keep a duplicated sentence in its canonical file and link it from the others; never recreate a file only to satisfy a link, add a rule to make a citation valid, or reword copies so the checker stops seeing them. | Each pattern is the smallest change that closes the finding without hiding it. | `references/fix-patterns.md` |
| DOC-SHEET-04 | Every judgment failure maps to one item or to a No-fix row with its reason; the counts are checked before printing (failures = findings on items + No-fix rows). | A failure on neither never reaches the owner, who decides from the sheet alone. | `SKILL.md` step 9 (Coverage) |
| DOC-SHEET-05 | A fix states only what the documents already hold: a missing failure path, owner, channel or policy no document names becomes a No-fix row ("only the owner can name it"); when another document names it, the fix cites that `file:line`. | An invented policy reads as an agreed one. | `SKILL.md` step 9 (Never invent the missing part) |
| DOC-SHEET-06 | The sheet carries the per-document table with scores, the items, the No-fix rows, "mechanical only", Not checked and Defaults; every fact line is labelled with an evidence ID, a checker finding confirmed, a reading probable until its quoted line is checked. | The owner sees what was proven and what was only read. | `SKILL.md` step 10; `assets/findings-sheet.md` |
| DOC-SHEET-07 | Each item is answered A (fix as proposed), B (fix with the owner's edits), C (leave it, report only) or D (false positive: add the allowlist row). | Four answers cover every outcome, including a checker that was wrong. | `assets/findings-sheet.md` |
| DOC-SHEET-08 | The sheet's choices include whether to commit the fixes, recommending to leave them uncommitted unless the request asked for a commit. | An uncommitted fix is a default the owner should see, and a standing "take the recommended option" must never commit. | `SKILL.md` step 10; `assets/findings-sheet.md` |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G3.1 | human | the owner answered the items, each A, B, C or D | an unanswered item stays open, is never fixed and goes to the report | 1 answer the items · 2 fix every High as proposed · 3 stop · 4 commit: A one commit per item, B leave uncommitted |
