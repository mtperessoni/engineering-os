# The round, the review state and the range

Read when the scope line is out, before the pin, and keep it until the lens passes start. What the PR already carries (threads, approvals, build, a paired PR) is read before any lens pass, so no finding repeats an open thread, and the two SHAs pinned here bound the local diff.

## 1. The round

The round N is 1 when `ledger.mjs new` printed no `previous:` run of this subject; otherwise it is the previous run's round plus 1, read from that run's `review` line, or from its `E-P1.7` line when it closed before its sheet (an old run named `<playbook>-r<N>` gives N in its name, `shared/resume.md` §5). The sheet shows it as `review: N/5` ([R-REV-01]). The round, the route and the previous run (or none) are one `evidence` line `E-P1.7` (kind `read`), which the sheet's Run line cites.

A follow-up (N > 1) reads the previous run's `state.yaml` (`repos.<key>.anchor` is the head it reviewed) and its ledger (the `evidence` lines with an `fp`, the `review` line, the `side_effect` lines with the posted comment ids). They are the list to re-check, never evidence for this round.

N past the cap of [R-REV-01], or a previous `review` line whose result starts with `stop`: read `shared/exceptions.md` and ask before the pin, in its form, with two choices: one more round, or one summary comment that hands the PR back.

## 2. The existing review state

Every comment with its thread state, each participant's approval state and the build status as the host procedure defines them (else `build: not read`), and `<method>extensions/pr-review/review-state.md` when it exists, go to `evidence/review-state.json` (contract §4a), cited as `E-P1.8`: per thread its id, `path:line`, state, `bot` and `by_pr_author` (true or false), and a redacted gist; no name, handle, alias or account id, since the review only needs to know whether a point is open and who must answer it.

- A point an open thread already raises is cited by its thread, never drafted again. An open thread whose reply claims a fix ("fixed in <sha>") is checked at the head and listed as `fixed at head` or `still open`: that tells the owner which threads can be resolved.
- **A Critical or High an open thread raises** still counts. It is checked at the head, recorded as a finding with `thread: <id>`, refuted like any other and drives the verdict, and the sheet cites the thread instead of drafting a comment (`SKILL.md`, Gotchas).
- **A wrong stated cause**, in a thread of any severity: when the code shows the point stands for another reason (or the thread's fix would not remove it), the sheet's thread line gives the corrected cause with its label, a finding records it when it is Critical or High, and the summary cites the thread with the correction, so the author does not fix the wrong thing.
- **Resolved by deletion.** An inline thread whose root is deleted while its replies remain (the host procedure) is listed under Existing review state with its replies' claims checked at the head (`fixed at head` or `still open`), and is never replied to.
- **The owner's own state.** When the host cannot tell who the owner is, the default is "the owner is not the author and has no review on this PR", listed under Defaults taken and marked `probable` wherever it matters (the verdict item, comment only for an author).
- **A paired or dependency PR:** named in the description or the ticket, or an open PR in another repository of the project whose branch carries the same ticket key.

## 3. The pin and the range

Fetch the source branch into the remote-tracking refs; never check it out (`SKILL.md`, Hard limits). A merged PR whose branch is gone: the head is the source commit the host recorded, reached through the base's history. The merge base is `repos.<key>.base` and the head `repos.<key>.anchor`; the pin, the range and the head comparisons below are the `E-P1.9` line. In a follow-up, say whether the head moved since the previous anchor; in a first round on a PR someone else already reviewed, compare with the head their newest review saw (the host's review commit, else the review's date in the log). That one line settles "were there really many changes?" before any reading.

- **Base drift**, in `evidence/drift.txt`, cited as `E-P1.9-2`: how far the head is behind its base and whether the two conflict, with the host's merge state when the host procedure reads one. Default (playbooks v0.4, c789ada): `git rev-list --count <merge base>..origin/<pr_base>` and `git merge-tree --write-tree origin/<pr_base> <head>`, which writes no ref. Behind by any commit, or a host state of conflicting, fills the sheet's Base slot. A conflict where the base changed lines this PR also changes, so a resolution on the branch side would revert base work, is a High finding (lens `correctness`, failure path naming the base commits at risk), and the verdict is request changes; plain drift (behind, no such conflict) is a Facts line plus the update choice on the sheet, never a finding.
- **Earlier pushed heads.** When an earlier head was force-pushed away (an earlier review's commit, the host's push events) and the host still serves it by SHA, the security lens also reads that head's diff against the merge base for secrets; what it finds is an adjacent security observation. Check each such secret in the base too (`git grep` at `origin/<pr_base>` for the same name or shape): when the base also holds it, the observation names both locations (the earlier head's SHA and the base's), as `shared/redaction.md` says.
- **Range rule.** The range is this PR's own work. Stacked (its history holds the head of an open PR it depends on): start at that dependency's head. Carried-in (it merged another PR's branch, or the description says it carries one): list each carried PR with its state, and review `git log <base>..<head> --not <carried head>` as this PR's own commits, since the carried commits have their own review. When the owner asked for a detailed or full pass, or a carried PR had no review, read the full range and name the PR whose commit introduced each finding. The sheet says which range and why.

## 4. The criteria

Read the ticket the PR names (a key in the title, branch or description) through the `tracker` binding, with its acceptance criteria, cited as `E-P1.12`. Each criterion gets one state:
- `met`, `unmet` or `unclear`;
- `covered by sibling PR <n>` when another PR of the same ticket carries it (named in the ticket, the description or the host's PR list for that key);
- `delivered by dependency PR <n>` when the code is in the stacked dependency below this range (§3), so a split story does not read as nine misses;
- `held by declared stub` when the PR says it is on hold and declares a stub for an outside dependency (a service, a vendor API) and the criterion is undelivered only because of that stub; the stub's dependency goes on the Outside the project line.

Every `met`, `covered` and `delivered` state cites the `path:line` at the head (or at that PR's head) or the evidence ID that shows it, with its label (contract §7). A range or group of criteria shares one reference only when that reference proves each criterion of the group (check each against it); otherwise each criterion gets its own reference or test line. No key: "no ticket: acceptance criteria not verified", judged against the description, else the commit messages, and the sheet says which; a key is never guessed from the PR number. Tracker unreachable: retry once, then "acceptance criteria not verified" under Not reviewed, and every claim about a criterion is `probable`.
