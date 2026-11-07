# P4 Fixes

> Load this when you change how a doc audit applies the answered items.

## Purpose

Change exactly what the owner answered, item by item, as the smallest change, and nothing else. Every change can be traced back to an answer.

## How it runs

```flow
start: G3.1 answered
step: Record the starting point | approved files, HEAD, paths already dirty
step: Each item answered A or B | in sheet order, the smallest change
step: Each item answered D | the allowlist row
  new problem found while fixing -> note: A new item on a follow-up sheet
check: Beyond one slice? | | no
  yes -> owner: Slice the fixes | stop at each slice end
end: On to the recheck
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| DOC-FIX-01 | Each item answered A or B is fixed in sheet order as the smallest change that closes it, B with the owner's wording; C changes nothing; D adds the allowlist row; each fix is a step record naming its item and files [R-DEL-03]. | Every change traces back to an answer. | `SKILL.md` step 11 |
| DOC-FIX-02 | Before the first fix, the files each answered item touches go to `approved-files.txt`, and the HEAD SHA and the paths already dirty are recorded. | The end of the run proves that only answered files changed, even in a shared tree. | `SKILL.md` step 11 |
| DOC-FIX-03 | A fix changes only what its item names [R-SCOPE-03]; a new problem found while fixing becomes an item on a follow-up sheet. | The owner approved a list. | `SKILL.md` step 11 |
| DOC-FIX-04 | A rule or standard changes only with the today-against-proposed the owner accepted [R-DEL-06]; a safety net only on an explicit yes to that item [R-SAFE-01]. | Rules and safety nets are the owner's. | `SKILL.md` step 11 |
| DOC-FIX-05 | Markdown is edited directly [R-EDIT-01]; a generated file is never edited, its source is [R-SSOT-01]. | A generated file is overwritten by the next build. | `SKILL.md` step 11 |
| DOC-FIX-06 | In a shared tree there is no stash, reset, checkout, restore or amend [R-GIT-01]; a commit happens only on the sheet's commit choice or the owner's request, with the message in a file; otherwise the fixes stay uncommitted, citing that answer. | Other sessions work in the same tree. | `SKILL.md` step 11 |
| DOC-FIX-07 | Nothing is pushed, posted or published [R-OUT-01]. | An audit's output is local until the owner says otherwise. | `SKILL.md` step 11 |
| DOC-FIX-08 | Answered items beyond one slice (about 30 files or 2 hours) are cut into slices on the sheet, and the run stops at each slice end [R-DEL-01] [R-DEL-02]; the budget stops the run even mid-item. | A large clean-up is reviewed in parts. | `SKILL.md` step 11, Exits |
