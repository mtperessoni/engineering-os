# Posting and finishing (G4.1, Finish)

Read when the owner answers the sheet, or when the run closes without an answer.

## 1. Posting the answered items · outward

The items are each inline comment, the summary comment, a withdraw (3a), the verdict and a ticket comment. Each needs its own answer in this session ([R-OUT-01]), and the call is the host procedure's (`shared/host-<pr_host>.md` §4 Writes). In this order, because nothing leaves the machine on a body the owner has not seen, and a verdict must never land beside the review it replaces:
1. Keep each answer verbatim as an `answer` line.
2. On a B, re-render that body, run the render check, show it and wait for a new yes (`shared/outward.md` §2).
3. Post one A or confirmed B item at a time as `shared/outward.md` §5 says, through `checks.mjs outward` first, one `side_effect` line per posted item; 3b only after 3a ran and its read-back matched.
4. Read that item back from the host into `evidence/` and compare it with what was approved, before the next item is posted. A mismatch stops the PR's remaining items, shows the stored and the intended body side by side, and offers a new item: the owner edits or deletes the stored comment on the host (the host procedures define no edit or delete call).

**Re-entry:** an item whose `side_effect` line is in the ledger was already posted; read it back, never post it again.

**G4.1** passes when the ship gate of `shared/outward.md` §1 holds: every item answered A, B or C, every A and confirmed B posted with a matching read-back, a C sent to Next. It is graded by the owner's answers and one `side_effect` line per posted item. An unanswered item waits; a read-back mismatch stops that PR's remaining items and becomes a new item. Record: the answer lines, the `side_effect` lines, the read-back file in `evidence/`.

## 2. Several PRs, and no answer

Print each sheet and take its answers before the next, or all sheets in one message when the owner asked for it, with every item prefixed by its PR (`412/2A`). An owner who does not answer leaves the run `waiting-human` at `next: P4`; the next session on that PR resumes it (contract §4) when the head is unchanged, and closes it and reviews again when the head moved (`references/request-and-scope.md`, A moved head).

## 3. Finish

Read `shared/dod.md` and follow its order: the run closes with `ledger.mjs close` after one batch. The DoD rows are the Done when of `SKILL.md`, one row each. `report.md` per PR adds to the dod.md sections: the round and its result, verdict proposed and posted, findings by severity with status, what was run versus only read, and not reviewed, and the record the sheet leaves out: the bindings (`E-S0.3`), the diff's integrity check (`E-P1.10`) and the lenses applied. The final message is written from `shared/final-message.md`; it points to the sheet for the Defaults taken line, states every count only as the sheet does, and ends with the sheet's numbered choices under the sheet's own numbers, for example: answer the open items, review again after the author pushes, or close without posting.
