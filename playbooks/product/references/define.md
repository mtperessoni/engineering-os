# Define: from the narration to PRDs (G1.9)

Read when: the owner narrates a product, more of a context, or a change to a requirement. `prd.md` defines every format, limit and gate this file names.

## 1. Notes while the owner talks

Keep `docs/product/intake.md` in the target repository (`assets/intake.md`) while the owner talks; it stays untracked and is never committed. Restate and cluster only when the owner is done (SKILL.md Gotchas).

## 2. The decomposition sheet (G1.9)

Deciding how the narration becomes documents is your job, not the owner's, by the signals, caps and first-release limit of `prd.md` §1. Fill `assets/decomposition-sheet.md`, print it and stop: **G1.9 human**, passed only by the owner's own answer in this session. Its questions follow `prd.md` §4.

## 3. The documents

After the answer, create `vision.md` (no `REQ` text in it), `INDEX.md` and each PRD from `assets/vision.md`, `assets/index.md` and `assets/prd.md`; above 10 `REQ`, one file per journey step from `assets/prd-context.md` (`prd.md` §3 decides each row's home). A PRD is `in-review` when it passes `prd.md` §5, `draft` when it does not. Delete `intake.md` when the PRDs are written.

## 4. Gaps and the hand-back

List what each PRD still lacks (a `REQ` without a check, a metric without a number, a blocking question), and ask as `prd.md` §4 says. Hand back one table: each PRD, its status, its open questions, and either "ready for design" or the exact items missing, then the next stage.

## 5. An addition to a built context

It skips §1, §2 and the table: per `product-docs.md` §4 it is new `REQ` rows in the existing PRD (check first that the request is not already a row), each in the step file its trigger names with the ID the highest in the folder + 1, one decision-log line, and `INDEX.md` only if its topics changed.
