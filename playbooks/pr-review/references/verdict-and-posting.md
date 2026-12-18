# The verdict, the sheet and the posting

Read when the refutation ends and you draft the verdict and the sheet, and again when the owner answers. `shared/sheets.md` holds the owner-message rules and `shared/outward.md` the outward rules; read the second before rendering the first body.

## 1. The verdict proposal

- **Request changes** on a standing Critical or High, including one cited from an open thread and a conflicting base that would revert base work.
- A criterion `held by declared stub` is not a finding against the author: when it is the only thing that would block, the verdict is a choice on the sheet (comment with the blocking question about the outside dependency, recommended, or request changes), never request changes on its own.
- **Comment only** on a blocking question (one whose answer could raise a finding to High), when the owner is the PR's author, or when only an outsider can answer.
- Otherwise **approve**, with comments when Medium or Low stand. A dependency that must merge first goes into the proposal ("approve once <PR> merges").
- **Post-merge:** no verdict item, because the host takes none after a merge.
- When the owner's current state already equals the proposal, the item is not offered (`already <state>, no change`); a different state splits it in two items, one action each: 3a withdraws the earlier review, and 3b, the verdict, runs only after 3a ran and its read-back matched.
- A condition stated in the request ("se não tem defeito pode aprovar") is quoted on the sheet with whether it holds; it pre-fills the items, it never answers them ([R-OUT-01]).

## 2. The sheet and its bodies

Fill `assets/review-sheet.md` into `sheets/review.md`, with each fact line, criterion state and finding ending with its label (`(confirmed)` or `(probable)`). Comments are in English ([R-LANG-01]), by default at most 10 inline, the rest in the summary; inline comments are anchored on lines of the diff (a finding outside it goes in the summary). Render each body to `ship/` (`C<n>.md`, `summary.md`, `verdict.md` for a request-changes, `withdraw.md` for a dismissal, `ticket-comment.md`) and pass each to the G3.1 append's `--check`, whose render check catches a comment full of `undefined`.

The round result is the findings by severity, counted from `work/findings.md`; a round that is worse than the one before (more Critical and High over the same scope) or that the delivery contract's loop brake stops goes on the sheet as `round stop: <reason>`.

**Stopping at the sheet.** Stop this run's processes by PID first; its worktrees stay and are listed on the sheet. In one batch, write `sheets/review.md`, the rendered bodies and a summary to the owner in the owner's language (`sheets/message-G3.1.md`, from `shared/final-message.md`: every count the sheet's own, ending with the sheet's own item numbers to answer), with the waiting G3.1 gate. Print the sheet, then the summary; set `status: waiting-human` and `next: P6`, and stop.

G3.1 is complete when every slot is filled or "none", every standing Critical and High has its refutation line and every Critical and High still `probable` its refuter outcome with `by:` (a `confirmed` one has none), every met or covered criterion cites a reference that proves it, and every rendered body passed the render check.

## 3. Posting the answered items (G4.1)

The items are each inline comment, the summary comment, a withdraw (3a), the verdict and a ticket comment. Each needs its own answer in this session ([R-OUT-01]); the call is the host procedure's (`shared/host-<pr_host>.md` §4). In this order, so nothing leaves the machine on a body the owner has not seen:

1. Keep each answer verbatim as an `answer` line.
2. On a B, re-render that body, run the render check, show it and wait for a new yes.
3. Post one A or confirmed B item at a time as `shared/outward.md` says (`node "$EOS_CORE/tools/run-state/ledger.mjs" outward <run> <action> <target>` first), one `side_effect` line per posted item.
4. Read that item back from the host into `evidence/` and compare it with what was approved before the next item. A mismatch stops the PR's remaining items, shows the stored and the intended body side by side and offers a new item: the owner edits or deletes the stored comment on the host (the host procedures define no edit or delete call).

**Re-entry:** an item whose `side_effect` line is in the ledger was already posted; read it back, never post it again.

G4.1 passes when every item is answered A, B or C, every A and confirmed B is posted with a matching read-back, and a C is sent to Next. An unanswered item waits and blocks only itself.

## 4. Several PRs, and no answer

Print each sheet and take its answers before the next, or all sheets in one message when the owner asked for it, with every item prefixed by its PR (`412/2A`). An owner who does not answer leaves the run `waiting-human`; the next session on that PR resumes it when the head is unchanged, and closes it and reviews again when the head moved (`references/finding-and-refuting.md` §1).

## 5. Close

Write `report.md` in the run folder, then `node "$EOS_CORE/tools/run-state/ledger.mjs" close <run> done --final <file>` (`shared/review-contract.md` §2) and run the records sync it prints. `report.md` per PR adds the round and its result, the verdict proposed and posted, the findings by severity with status, what was run versus only read, what was not reviewed, and the lenses applied. The final message points to the sheet for the defaults taken, states each count only as the sheet does, and ends with the sheet's numbered choices: answer the open items, review again after the author pushes, or close without posting.

[R-OUT-01]: ../../../rules/core.md
[R-LANG-01]: ../../../rules/core.md
