# S2 Verify and review

> Load this when you change how the PR-feedback playbook proves its fixes: related checks, the full suite, the e2e rerun, or the review of the fix diff.

## Purpose

Prove the fixes before anything is pushed: related checks and the full suite against the baseline, every touched e2e spec three times in a row, and a review of the fix diff only, because the reviewers already read the rest.

## How it runs

```flow
start: Fixes committed
step: Related checks | importers, lint, type check, build; failures only from the baseline
step: Full suite once | at HEAD, in the background, against the baseline
step: Environment probe | the map's health check
step: e2e rerun | each touched spec, headless, 3 passes in a row
check: Mixed passes and failures? | flaky | no
  yes -> loop: One retry with a named change | still mixed: "not verified" on the sheet
step: Review of the fix diff | PR head to HEAD only
check: Everything green, no open Critical or High? | G2.1 | yes
  no -> loop: Back to the fix | at most twice, then X-REPEAT
end: On to the replies
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FB-VERIFY-01 | Related checks run on the importers of touched files, and lint and type check on the changed files, with the build when bound; a failure counts only when it is not in the baseline. The full suite runs once at HEAD in the background and is compared with the baseline. | The fixes are judged only by the failures they introduce. | `SKILL.md` S2.3 |
| FB-VERIFY-02 | Before the e2e rerun, the environment map's health probe runs (without one, the app URL must answer); a probe that fails twice is `X-ENV`. | A run against a broken environment proves nothing. | `references/verify.md` (Before running) |
| FB-VERIFY-03 | Each touched spec reruns locally, at HEAD, before any push, headless, and counts as green after 3 passes in a row; a mix of passes and failures is flaky, gets one retry with a named change, and stays "not verified" if still mixed. | A flaky run never counts as evidence (RUN-EXIT-05). | `SKILL.md` S2.4; `references/verify.md` (The run) |
| FB-VERIFY-04 | A spec that no longer matches the changed behaviour is updated first, and the replies sheet says so; with no spec for the changed behaviour, the sheet says so. A rerun that did not happen is never reported. | Replies claim only the proof that exists. | `SKILL.md` S2.4; `references/verify.md` |
| FB-VERIFY-05 | The review brief is the project's PR-feedback extension, else its bug-resolution extension, else the default brief with the PR-feedback inputs; it reviews the diff from the PR head to HEAD only. | The reviewers already read the rest of the PR. | `SKILL.md` S2.5; `_shared/review-brief.md` |
| FB-VERIFY-06 | Review fixes go back through the fix step; when HEAD moves, the related checks and the e2e rerun run again. | What is pushed must be what was verified. | `SKILL.md` S2.5 |

## Gates

| Gate | Type | Passes when | On fail |
|---|---|---|---|
| G2.1 | evidence | every fix-defect and fixed-local test red at the PR head and green at HEAD; related-check and full-suite failures all in the baseline; each touched spec 3 of 3, or recorded none found, not verified, or skipped by its answer; no open Critical or High | back to the fix, at most twice, then `X-REPEAT` |
