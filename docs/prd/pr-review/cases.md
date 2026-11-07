# Cases and exits

> Load this when you want to know what the PR-review playbook does in an unusual situation, or you change one of those behaviours. Each row names the rules that decide it; the standard exits are in [_shared/finish-and-exits.md](../_shared/finish-and-exits.md).

## The PR and its history

| Case | What happens | Rules |
|---|---|---|
| The PR is merged | post-merge review by default: same passes, no verdict item, findings as follow-ups | REV-S0-06, REV-REFUTE-07 |
| The PR is declined or superseded | the superseding PR when the host names one, else stop | REV-S0-06 |
| The head moved since an open run | that run closes with its drafts marked not posted; the next round starts | REV-S0-07 |
| "Revisa de novo, ele subiu as correções" | a follow-up round: the delta since the previous head, every earlier finding re-checked | REV-STATE-01, REV-RANGE-07, REV-FIND-14 |
| Round 6, or the previous round stopped | stop before reading: one more round, or a summary that hands the PR back | REV-STATE-02 |
| The history was rewritten since the last round | the full range again, said on the sheet | REV-RANGE-07 |
| A branch with no PR | its open PR is found, else the branch is reviewed against the base | REV-S0-05 |
| A patch file | no anchors: every finding probable, in the summary | REV-S0-05 |
| The host cannot be read | the owner's pasted facts and branch; review state "not read" | REV-S0-04 |
| The PR or branch cannot be reached | probe, retry once, then ask for the branch name or a patch file | `SKILL.md` Exits |
| The owner is the PR's author | comment only; answering one's own PR is pr-feedback | REV-RT-06, REV-REFUTE-06 |

## The range

| Case | What happens | Rules |
|---|---|---|
| The PR is stacked on another open PR | the range starts at that PR's head; its criteria may be "delivered by dependency" | REV-RANGE-05, REV-INTENT-02 |
| The PR carries another PR's commits | own commits only, unless a full pass was asked or the carried PR had no review | REV-RANGE-05 |
| The branch is behind the base | a fact and an update choice, never a finding | REV-RANGE-03 |
| A conflict would revert base work | a High finding; request changes | REV-RANGE-03, REV-REFUTE-04 |
| A secret was force-pushed away but the host still serves the old head | read for secrets; both locations named, never the value; rotation is the owner's call | REV-RANGE-04, REV-FIND-12 |
| The diff is truncated | headers against numstat: rerun once, then file by file | REV-RANGE-06 |
| Over about 30 files | layer order, the rest under Not reviewed; a full pass when asked | REV-FIND-02 |

## Findings and verdict

| Case | What happens | Rules |
|---|---|---|
| An open thread already raises the point | cited, never drafted again; a Critical or High still counts | REV-STATE-04, REV-STATE-05 |
| A thread names the wrong cause | the corrected cause on the sheet and in the summary | REV-STATE-06 |
| A thread replies "fixed in <sha>" | checked at the head: fixed at head, or still open | REV-STATE-04 |
| No ticket key anywhere | criteria not verified; judged against the description or the commits; never a guessed key | REV-INTENT-05 |
| A sibling PR of the same ticket carries a criterion | "covered by sibling PR" | REV-INTENT-02 |
| The PR declares a stub for an outside service | "held by declared stub"; the verdict is the owner's choice when it is the only blocker | REV-INTENT-02, REV-REFUTE-05 |
| A loosened or skipped test | at least Medium; High when it guards changed logic | REV-FIND-05 |
| A candidate with no failure path | a question (at most 3) or dropped with its reason | REV-FIND-09 |
| The fresh refuter refutes a finding | dropped, unless a command of this run proves it | REV-REFUTE-03 |
| The fresh refuter is unclear | the finding becomes a question | REV-REFUTE-03 |
| "Se não tem defeito pode aprovar" | quoted with whether it holds; pre-fills the verdict item, never answers it | REV-REFUTE-08 |
| The owner already approved, and the proposal is request changes | 3a withdraw, then 3b the new verdict after 3a's read-back | REV-REFUTE-07 |
| A team reviewer agent is named in the request | used only through a read-only adapter, only for reading; one that posts is never dispatched | REV-RT-05 |
| "Pode paralelizar" | read-only readers, at most two at a time; refutation, sheets and posts stay with this session | REV-RT-04 |
| A posted comment does not match its draft | that PR's remaining items stop; the owner fixes it on the host | REV-OUT-02 |
| The budget runs out | `X-BUDGET`: stop and report | RUN-LIFE-16 |
