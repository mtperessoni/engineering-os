# Finding and refuting

Read when the head is pinned, before the diff, and keep it until the refutation ends. A candidate counts only with a failure path.

## 1. The diff

`git diff <base>...<head>` and `git log` of the range go into `evidence/` (contract §1), never the host's diff, cited as `E-P1.10`. Check it is whole before reading it, into `evidence/integrity.txt` (default: the count of `diff --git` headers equals the line count of `git diff --numstat` over the same range; a mismatch is rerun once, then the files are read one by one). Every count on the sheet (files, tests, locales, threads) comes from a command over an evidence file, never from a skim. In a follow-up, review the delta `git diff <previous anchor>..<head>` when `git merge-base --is-ancestor <previous anchor> <head>` holds; otherwise the full range again, said on the sheet.

## 2. Reading at the head, and what to run

Read code with `git show <head>:<path>` and search callers with `git grep <pattern> <head>`, so every quote comes from the reviewed commit ([R-GIT-01]: no checkout in a shared tree).

Run a check only when it can change a finding: a Critical or High candidate depends on runtime behaviour, or the diff changes tests and no passing build is read for this head; it keeps the boundaries of `$EOS_CORE/docs/standards/working-defaults.md` §8. Then, after reading `shared/workspace.md` (contract §2a, §2c, §3): one detached worktree at the head, which is the session's own tree when §2a step 0 (commit form, the ticket's key) says `reuse`, run by the main thread only, for one PR only, and named in that PR's reader brief, never switched by a reader; else the `workspace` binding, else contract §2a. Prepare it as contract §2a step 3 says even when the project's recipe links the dependencies, so a suite that reads an ignored file at import loads (a load failure from a missing ignored file is a setup fault: copy, rerun, never a finding). Run the related tests through `test_cmd` and the touched files through `lint_cmd` and `typecheck_cmd`, output to `evidence/` ([R-TEST-02], [R-OPS-02]), each check cited as `E-P1.11-<n>`.

Run a check at the merge base only for what fails at the head, to tell a pre-existing failure from a new one; a pass at the head needs no baseline (`SKILL.md`, Gotchas). A check's own warnings that limit its coverage (a skipped rule, a missing cache) go beside its result. An unbound check is listed as not run, never guessed.

## 3. The change map

`evidence/change-map.txt`, cited as `E-P2.13`: files by layer, entry points touched, callers outside the diff that depend on changed behaviour, and the safety nets touched (guardrails, alarms, rollback switches, tenant configuration). Read beyond the hunk: the whole function, its callers, the test beside it. Look the area up in the project's knowledge index (contract §10; `shared/knowledge.md`). Read every non-generated file of the diff (by default in the layer order of the map, so a caller is read after what it calls), whatever its size, and say how long the pass took: the size limit of [R-DEL-01] is about writing code, not reading it, and no part is left unread for size (plan 073). Not reviewed lists only a part that could not be read, with its reason.

## 4. Lens passes and records

Cover each lens of `references/lenses.md` (the core passes and the open pass), in one context; the project's lens file (`<Vault>/` + the `review.lenses` binding) adds its own, each whose triggers match the changed paths. A safety net touched by the diff goes on the sheet's facts, and a weakened one is a finding of High or above ([R-SAFE-01]).

Each candidate is one `evidence` line as `references/finding-record.md` says: id `F<n>`, a fingerprint `fp` that stays the same across rounds, lens, severity, location at the head, the quoted lines in `evidence/F<n>.txt` (redacted, contract §4a), the problem, the failure path and a concrete suggestion. A candidate without a reachable failure path becomes a question or is dropped with its reason; a pre-existing defect next to the change is an adjacent observation `A<n>`. There is no quota: a clean review is a valid result. In a follow-up, re-check each earlier `fp` at the new head as `fixed`, `open` or `outdated`.

## 5. Refuting

Try to disprove every Critical and High candidate: a guard upstream, a caller that never passes that input, a test that covers it, a flag that gates it; run a test when a worktree exists. The outcome is `confirmed` (a command of this run proved it), `probable` (traced by reading) or `dropped`, with the one line that decided it ([R-EVID-01]); a candidate not tried is not reported.

**The fresh refuter** sees only the claim and the hunk, so it cannot inherit your reasoning. Dispatch one fresh read-only refuter per PR, of type `eos-reviewer`, for every Critical and every `probable` High still standing ([R-AGT-01], [R-AGT-02], [R-AGT-03]), briefed with `assets/refuter-brief.md`, filled when you dispatch and saved as `subagents/refuter-brief.md` in the same call as the dispatch's append, which is a `step` line with the dispatch fields (contract §4). A cut hand-back (contract §4b) goes to a new refuter for the claims it did not answer. `refuted`: the finding is dropped (status `refuted`) unless a command of this run proves it; `unclear`: it becomes a question. Each outcome records `by: self` or `by: fresh`.
