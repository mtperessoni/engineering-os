# Finding and refuting

Read when the run starts, and keep it until the refutation ends. A candidate counts only with a failure path. Facts you record for the sheet come from a command at the pinned SHAs, never from a skim; raw output goes to files under `<tmp>/eos/<run>/` or `evidence/`.

## 1. The request and the scope

- **Project.** The resolver with `--hint` set to the first PR URL of the request; exit 1 or 2 stops ([R-PROJ-01]). A PR whose repository is no `repos.<key>.remote` of the project is out of scope, with the reason. With `repo: ?`, the PR's repository decides.
- **The PRs, in the order asked:** a host URL, `#n` or a bare number, a branch name or a patch file. One run per PR, subject `pr-<repo key>-<n>`; open or resume it. A missing binding takes its default and never stops a review; it only lowers what the review can claim.
- **Intake.** Read the PR through the host procedure (`shared/host-<pr_host>.md`) and the project's EP-pr: repository, branches, title, description, state and head into `intake.md` (description redacted). A host that cannot be read is `X-DEP` for host calls only: take what the owner pasted, and the sheet says `existing review state: not read`. A branch without a PR is reviewed against `pr_base`; a patch file has no anchors, so every finding is `probable`.
- **A PR that is not open:** read `shared/merged-subject.md`. Take its first choice instead of asking and list it as a default: a merged PR gets the post-merge route (the same passes, no verdict item, findings as follow-ups); a declined or superseded one is replaced by the superseding PR when the host names one, else the run stops with that fact.
- **A moved head.** An open run of this PR whose anchor differs from the head just read is closed first with `node "$EOS_CORE/tools/run-state/ledger.mjs" close <run> partial --final <file>` (its unposted drafts listed as not posted in the file); this run is the next round, because drafts anchored on an old head are never offered again.
- **A team reviewer agent named in the request** is the owner's habit of asking for this playbook, not a request to run that agent. Dispatch it only when the `review` binding names it with an adapter that keeps it read-only.
- **Several PRs:** one run folder and one sheet each. When the owner asks for parallel work, the default is one `eos-investigator` reader per PR (`assets/reader-brief.md`; it writes its records and may make a worktree, so not the read-only `eos-reviewer`) after this session pinned each PR's SHAs and criteria; the refutation, the sheets and every outward item stay with this session. PRs that pair (the same ticket key, or one consumes what the other adds) get a boundary pass and a boundary line on each sheet.

## 2. The round and the review state

The round N is 1 when `node "$EOS_CORE/tools/run-state/ledger.mjs" new` printed no `previous:` run of this subject, else the previous run's round plus 1; the sheet shows `review: N`. A follow-up reads the previous run's `state.yaml` (`repos.<key>.anchor` is the head it reviewed), its sheet's findings (each with its `fp`) and its `side_effect` lines with the posted comment ids: the list to re-check, never evidence for this round. A previous round that ended in a stop, or a round the owner did not ask for, is asked about before the pin, with two choices: one more round, or one summary comment that hands the PR back.

Read every comment with its thread state, each approval and the build status as the host procedure defines them (else `build: not read`) into `evidence/review-state.json`: per thread its id, `path:line`, state, whether a bot or the PR's author wrote it, and a redacted gist, no name or handle.

- A point an open thread already raises is cited by its thread, never drafted again. A thread whose reply claims a fix is checked at the head: `fixed at head` or `still open`.
- A Critical or High an open thread raises still counts: refuted like any other, it drives the verdict, and the sheet cites the thread.
- A thread that states the wrong cause gets the corrected cause on the sheet, with its label, so the author does not fix the wrong thing. A thread whose root was deleted while replies remain is listed and never replied to.
- When the host cannot tell who the owner is, the default is "not the author, no review on this PR", marked `probable`.

## 3. The pin, the range and the criteria

Fetch the source branch into remote-tracking refs; never check it out. A merged PR whose branch is gone: the head is the source commit the host recorded. The merge base and the head are the pin; say whether the head moved since the previous anchor, or since the head the newest earlier review saw.

- **Base drift** into `evidence/drift.txt`: `git rev-list --count <merge base>..origin/<pr_base>` and `git merge-tree --write-tree origin/<pr_base> <head>`. A conflict where the base changed lines this PR also changes (a branch-side resolution would revert base work) is a High finding and the verdict is request changes; plain drift is a Facts line plus the update choice, never a finding.
- **Earlier pushed heads** the host still serves: the security lens reads that head's diff for secrets, and checks the base for the same one; an observation names both locations as `shared/redaction.md` says.
- **Range.** The range is this PR's own work: a stacked PR starts at its dependency's head; carried-in commits are listed with their PR and reviewed in that PR, unless the owner asked for a full pass, then each finding names the PR that introduced it. The sheet says which range and why.
- **Criteria.** Read the ticket the PR names (a key in the title, branch or description) through the `tracker` binding. Each criterion gets one state: `met`, `unmet`, `unclear`, `covered by sibling PR <n>`, `delivered by dependency PR <n>`, or `held by declared stub` (the stub's dependency goes on the Outside the project line). Every `met`, `covered` and `delivered` cites the `path:line` that shows it; a shared reference proves a group only when it proves each criterion of it. No key: "no ticket: acceptance criteria not verified", judged against the description. Tracker unreachable: retry once, then say so under Not reviewed, and every claim about a criterion is `probable`.

## 4. The diff, the reading and what to run

`git diff <base>...<head>` and the log go into `evidence/`, never the host's diff. Check it is whole (the count of `diff --git` headers equals the line count of `git diff --numstat`; a mismatch is rerun once, then the files are read one by one). A follow-up reviews `git diff <previous anchor>..<head>` when the previous anchor is an ancestor, else the full range, said on the sheet.

Read code with `git show <head>:<path>` and search callers with `git grep <pattern> <head>`, so every quote comes from the reviewed commit. Run a check only when it can change a finding: a Critical or High depends on runtime behaviour, or the diff changes tests and no passing build is read for this head. Then one detached worktree at the head (`shared/workspace.md`), used by this session alone: the related tests through `test_cmd`, the touched files through `lint_cmd` and `typecheck_cmd`, output to files. A suite that fails to load because an ignored file is missing is a setup fault: copy it, rerun, never a finding. Run at the merge base only for what fails at the head. An unbound check is listed as not run.

## 5. The change map and the passes

Write `evidence/change-map.txt`: files by layer, entry points touched, callers outside the diff that depend on changed behaviour, and the safety nets touched (a weakened one is a finding of High or above, [R-SAFE-01]). Read every non-generated file of the diff, whatever its size, beyond the hunk: the whole function, its callers, the test beside it. Not reviewed lists only a part that could not be read.

Cover each lens of `references/lenses.md` in one context, then the project's lens file when the `review.lenses` binding names one. A candidate is a finding when you can write its failure path: the input or state, and the wrong outcome. Record it in `work/findings.md`, one block per finding: id `F<n>`, a fingerprint `fp` (`<lens>/<path>/<symbol>/<root cause>`, never a line number, so it survives later rounds), severity and class (`bug`, `risk`, `improvement`, `convention`; the last two never block), the lines it rests on quoted at the head (at most 5, redacted), the failure path and a concrete suggestion. One finding per root cause. A pre-existing defect next to the change is an adjacent observation `A<n>` and never blocks, except a secret or exposure, which is always listed. A candidate with no failure path is a question or is dropped. A clean review is a valid result. In a follow-up, re-check each earlier `fp` at the new head.

## 6. Refuting

Try to disprove every Critical and High candidate: a guard upstream, a caller that never passes that input, a test that covers it, a flag that gates it; run a test when a worktree exists. The outcome is `confirmed` (a command of this run proved it), `probable` (traced by reading) or `dropped`, with the one line that decided it.

**The fresh refuter** sees only the claim and the hunk, so it cannot inherit your reasoning. Dispatch one read-only refuter per PR, of type `eos-reviewer`, for every Critical and High still standing as `probable` (a `confirmed` one, proved by a command of this run, goes to none), briefed with `assets/refuter-brief.md` filled and passed as the prompt. A cut return is continued by message for the claims it did not answer; a new refuter only when it cannot be continued. `refuted`: the finding is dropped unless a command of this run proves it; `unclear`: it becomes a question. Each outcome notes `by: self` or `by: fresh`.

[R-PROJ-01]: ../../../rules/core.md
[R-SAFE-01]: ../../../rules/core.md
