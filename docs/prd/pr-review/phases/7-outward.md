# P4 Outward

> Load this when you change how a review posts what the owner answered, handles a read-back mismatch, or resumes an unanswered sheet.

## Purpose

Post exactly what the owner approved, one item at a time, and check that the host stored what was approved. The shared rules are [outward-and-safety](../../_shared/outward-and-safety.md).

## How it runs

```flow
start: The sheet printed
owner: The owner answers | G4.1 | each item A, B or C
step: Post each A or confirmed B | through the host procedure
step: Read it back | same text, same path and line
check: Stored as approved? | | yes
  mismatch -> stop: Stop this PR's remaining items | show both; the owner edits or deletes it on the host
check: Head unchanged when resuming later? | | yes
  moved -> loop: Close this run and review again
end: Finish
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| REV-OUT-01 | Each inline comment, the summary, the verdict and a ticket comment needs its own answer in this session, kept word for word [R-OUT-01]. | The owner may agree with the review and still hold the verdict. | `SKILL.md` step 19 |
| REV-OUT-02 | A read-back mismatch stops that PR's remaining items, shows the stored and the intended body side by side, and offers a new item: the owner edits or deletes the stored comment on the host, because the host procedures define no edit or delete call. | A wrong post is fixed by the owner, never by an unapproved edit (RUN-OUT-09). | `SKILL.md` step 19 |
| REV-OUT-03 | The run never approves or merges on its own. | A verdict is the owner's (RUN-OUT-10). | `SKILL.md` step 19 |
| REV-OUT-04 | With several PRs, each sheet and its answers come before the next, or all sheets in one message when the owner asked for it, every item prefixed by its PR (`412/2A`). | An answer is never ambiguous about which PR it posts to. | `SKILL.md` step 20 |
| REV-OUT-05 | An owner who does not answer leaves the run waiting at the outward step; the next session on that PR resumes it when the head is unchanged, and closes it and reviews again when the head moved. | Drafts on an old head must never be posted (REV-S0-07). | `SKILL.md` step 20 |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G4.1 | human | every item answered A, B or C; every A and confirmed B posted with a matching read-back; a C goes to Next | an unanswered item waits; a read-back mismatch stops that PR's remaining items and becomes a new item | 1.n inline comments · 2 summary · 3 verdict (3a, 3b) · 4 ticket comment · 5 branch update · 6 next step |
