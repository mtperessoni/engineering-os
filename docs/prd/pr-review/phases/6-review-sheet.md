# P3 Review sheet

> Load this when you change what the review sheet states, how the comments are drafted, how a round's result is recorded, or what is cleaned up before the sheet is printed.

## Purpose

One sheet per PR that stands alone: what the change does, what is wrong with it, the verdict proposal and every body that would be posted, each rendered and checked. The gate here is an evidence gate: the sheet is complete and honest before the owner sees it.

## How it runs

```flow
start: Verdict proposed
step: Fill the sheet | every slot filled or "none"; every fact labelled
step: Render every body | inline comments, summary, verdict, ticket comment
step: Round result | counts by severity; ok, worse, or 5/5
step: Clean up first | remove trees, stop processes
check: Complete and labelled? | G3.1 | yes
  missing refutation -> loop: Back to refute
  missing slot or body -> loop: Back to the sheet
end: Print the sheet and a short summary; wait
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| REV-SHEET-01 | Every slot is filled or says none, and every fact line ends with its label: the run, defaults, Outside the project, verdict, stated condition, run versus read, tracker, time and Not done lines, each sub-bullet, each criterion state, finding and adjacent observation (the label after its suggestion). | The owner decides from the sheet alone; an unlabelled line reads as confirmed (RUN-GATE-14). | `SKILL.md` step 18; `assets/review-sheet.md` |
| REV-SHEET-02 | The sheet shows the range reviewed and why, the base drift, the existing review state, what ran against what was only read, and what was not reviewed. | A reviewer's confidence is only as good as what they actually covered. | `assets/review-sheet.md` |
| REV-SHEET-03 | Comments are in English, at most 10 inline, the rest in the summary; inline comments anchor on lines of the diff, and a finding outside the diff goes in the summary. | The host rejects anchors outside the diff, and ten comments is what an author can absorb. | `SKILL.md` step 18 |
| REV-SHEET-04 | Each body is rendered to its own file and all pass the render check. | It is the check that would have caught the comment full of `undefined`. | `SKILL.md` step 18 |
| REV-SHEET-05 | The round's findings are counted by severity into one record, and the round's review line says stop (worse) when Critical plus High exceeds the previous round's, stop (5/5) when round five still has one, else ok; a stop goes on the sheet. | Convergence is measured, not assumed [R-REV-01]. | `SKILL.md` step 18 (Round result) |
| REV-SHEET-06 | Before printing, the trees this run made are removed and every process it started is stopped. | An unanswered sheet often never reaches Finish. | `SKILL.md` step 18 (Clean up first) |
| REV-SHEET-07 | The sheet is followed by a short summary in the owner's language: a labelled headline, two or three labelled lines, the defaults line as the sheet states it, and last the sheet's own item numbers with the recommended answer; nothing follows them. | The owner answers in chat by the sheet's numbers. | `SKILL.md` step 18 |
| REV-SHEET-08 | Choices: 1.n each inline comment (with a group line), 2 the summary, 3 the verdict (or 3a and 3b, or 3.1 and 3.2 for a stub), 4 a ticket comment when the ticket needs one, 5 asking for a branch update when the base drifted, 6 the next step, which is not outward. | Every post is its own item, with the review's own follow-ups offered. | `assets/review-sheet.md` |

## Gates

| Gate | Type | Passes when | On fail |
|---|---|---|---|
| G3.1 | evidence | every slot filled or none; the label check passes on the sheet and the summary; every standing Critical and High has its refutation, every Critical and probable High its refuter outcome; every met, covered or delivered criterion cites a reference that proves it; the review line is appended; every body passed the render check; every cited file exists | a missing refutation goes back to refute; a slot, body or review line back to the sheet |
