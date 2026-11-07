# P3 Verify and review

> Load this when you change how the feature playbook builds the AC matrix (AC-V) or runs its review between the two verifications.

## Purpose

Verify every acceptance row at HEAD, then have the change reviewed. Review comes between the two verifications because the reviewer needs the matrix, and its fixes move HEAD; the final verification then proves the HEAD that ships. The shared loop is [review-and-verification](../../_shared/review-and-verification.md).

## How it runs

```flow
start: Last slice built
step: AC-V | every row at HEAD; e2e rows red at start, N of N at HEAD
check: Every row met? | | yes
  unmet -> loop: Back to the build | acv-return, at most twice, then X-REPEAT
step: Review round | read-only, with work/acceptance.md and the matrix
check: Any fix needed? | | no
  yes -> loop: Fix through the build, then one more round | over the fix diff
end: The HEAD the last round read is recorded
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FEAT-VERIFY-01 | AC-V writes the matrix at each repository's HEAD: each row names the D-rows it covers, and each e2e row cites its red run at the start commit and its N-of-N headless result at HEAD. | Each criterion's proof is traceable from the red run to the shipped HEAD. | `SKILL.md` step 15; `_shared/ac-verify.md` §4 |
| FEAT-VERIFY-02 | A row under the "unit + manual check" default gets "probable: manual check pending" with what the owner checks. | The owner's check is asked on the ship sheet, where only the owner can make it. | `SKILL.md` step 15 |
| FEAT-VERIFY-03 | A row is confirmed only by a test that reaches the state it names; one that renders only the final state proves no loading or error row, which goes back to the build. | A transient state is the one most often broken and least often tested (RUN-VER-07). | `SKILL.md` step 15 |
| FEAT-VERIFY-04 | A team AC verifier, when bound, is used through its adapter. | Teams keep their own tooling; the gate stays the playbook's. | `SKILL.md` step 15 |
| FEAT-VERIFY-05 | An unmet row goes back to the build, at most twice, then `X-REPEAT`. | A third identical failure needs the owner's decision. | `SKILL.md` step 15 |
| FEAT-VERIFY-06 | The review brief is the project's feature extension when it exists, else the default brief with `work/acceptance.md` and the matrix as inputs; its fixes go through the build and related checks. | The reviewer checks each criterion and its states against the change, not only the code. | `SKILL.md` step 16; `_shared/review-brief.md` §2 |
| FEAT-VERIFY-07 | Each round waits for its hand-back, a fix of any severity gets one more round over the fix diff, a Low found on the fix of a Low goes to Not done, and the HEAD each round read is recorded. | G3.4 checks that no fix reached the shipped HEAD unreviewed (RUN-REV-05 to RUN-REV-08). | `SKILL.md` step 16 |
