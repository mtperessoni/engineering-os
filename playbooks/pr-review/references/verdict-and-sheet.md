# The verdict and the review sheet (G3.1)

Read when the refutation ends and you draft the verdict and the sheet, with `shared/sheets.md` (contract §5a, §7); read `shared/outward.md` before rendering the first body.

## 1. The verdict proposal

- **Request changes** on a standing Critical or High, including one cited from an open thread and a conflicting base that would revert base work (`references/review-state-and-range.md` §3).
- A criterion `held by declared stub` is not a finding against the author, who declared it: when it is the only thing that would block, the verdict is a choice for the owner on the sheet (comment with the blocking question about the outside dependency, recommended, or request changes), never request changes on its own.
- **Comment only** on a blocking question (one whose answer could raise a finding to High), when the owner is the PR's author, or when only an outsider can answer.
- Otherwise **approve**, with comments when Medium or Low stand. A dependency that must merge first goes into the proposal ("approve once <PR> merges").
- **Post-merge**: no verdict item, because the host takes none after a merge.
- When the owner's current state already equals the proposal, the item is not offered (`already <state>, no change`); a different state splits it in two items, one action each (`shared/outward.md` §1): 3a withdraws the earlier review, and 3b, the verdict, runs only after 3a ran and its read-back matched.
- A condition stated in the request ("se não tem defeito pode aprovar") is quoted on the sheet with whether it holds; it pre-fills the items, it never answers them ([R-OUT-01]).

## 2. The sheet and its bodies

Fill `assets/review-sheet.md` into `sheets/review.md`. Every fact line, sub-bullet, criterion state, finding and adjacent observation carries its label at its end (contract §7), a finding's after its Suggest text.

Comments are in English ([R-LANG-01]), by default at most 10 inline, so the author is not flooded, and the rest in the summary; inline comments are anchored on lines of the diff (a finding outside the diff goes in the summary). Render each body to `ship/` (`C<n>.md` per inline comment, `summary.md`, `verdict.md` for a request-changes, `withdraw.md` for a dismissal (item 3a, on a host that dismisses a review), `ticket-comment.md`) and pass each to the G3.1 append's `--check`, whose render check is what would have caught the comment full of `undefined`.

**Round result.** The findings by severity, counted from the ledger's `evidence` lines, are one `evidence` line `E-P3.18-counts` (kind `check`, artifact `ledger.jsonl`), which the sheet's Findings line cites. The `review` line carries this round's standing Critical plus High; its result is `ok`, or `stop (<reason>)` when [R-REV-01] stops the loop (`worse`, or `5/5` with one standing), and a stop goes on the sheet as `round stop: <reason>`.

## 3. Stopping at the sheet

- Stop this run's processes by PID first ([R-OPS-01]; `SKILL.md`, Gotchas). Its worktrees stay and are listed on the sheet (contract §2a step 5).
- Write `sheets/review.md` and the summary in the same call as the waiting G3.1 append that checks them: the summary to the owner in the owner's language, written from `shared/final-message.md` to `sheets/message-G3.1.md`, every count the sheet's own, ending with the sheet's own item numbers to answer, never renumbered (contract §7). The append stamps the snapshot `E-G3.1-snap` (`shared/run-clock.md`; no separate line), which the summary's Time line and its "nothing has been posted" cite; with `--check` on `sheets/review.md` and on the summary it also prints the label check of contract §7: it reports each `label:` line and grades form only; fix what it names before printing (EFF-37).
- Print the sheet, then the summary. Set `status: waiting-human` and `next: P4`, and stop.

**G3.1** passes when the sheet is complete and each claim on it rests on a record: every slot filled or "none"; every standing Critical and High has its refutation line, and every Critical and probable High its refuter outcome with `by:`; every met, covered or delivered criterion cites a reference that proves it (a shared reference proves each criterion of its group); the `review` line is appended; every rendered body passed the render check; and every file the gate cites exists in `<run>`. The append's render check and the run's reading of the ledger grade it. A missing refutation or refuter outcome goes back to the refutation (`references/finding-and-refuting.md` §5); a missing slot, body or review line back to the sheet. Record: `E-G3.1`, `sheets/review.md`.
