# Define: from the narration to PRDs (G1.9)

Read when: the owner narrates a product, more of a context, or a change to a requirement. `prd.md` defines every format, limit and gate this file names.

## 1. Notes while the owner talks

The narration can be long and arrive in pieces. Keep `docs/product/intake.md` in the target repository (`assets/intake.md`) while the owner talks: one line per item under Actors, Capabilities, Rules, Constraints and Unclear. It stays untracked and is never committed. Analyze nothing while the narration is still coming, because a half-heard product clusters wrong; by default acknowledge each turn briefly. When the owner says they are done, or a turn brings no new capability, restate briefly (about ten lines) the product, its users and the walking skeleton you heard.

## 2. The decomposition sheet (G1.9)

Deciding how the narration becomes documents is your job, not the owner's:
- Cluster the capabilities in the notes into contexts with the signals of `prd.md` §1, and estimate the `REQ` count of each cluster.
- One PRD when everything fits under the cap and is one journey; otherwise one PRD per cluster. Say which signal justifies each split and show the expected `REQ` count and files per PRD.
- Write PRDs only for the walking skeleton, scoped and grouped as `prd.md` §1 (At scale) says.
- Fill `assets/decomposition-sheet.md`, print it and stop: **G1.9 human**, passed only by the owner's own answer in this session. Its questions follow `prd.md` §4.

## 3. The documents

After the answer, create `vision.md`, `INDEX.md` and each PRD, one at a time in skeleton order, from `assets/vision.md`, `assets/index.md` and `assets/prd.md`. Write each PRD as a folder: `README.md` from `assets/prd.md`; above 10 `REQ`, one file per journey step from `assets/prd-context.md` (`prd.md` §3 decides each row's home). After each PRD, check it against `prd.md` §5 and set its status: `in-review` when it passes, `draft` when it does not. Delete `intake.md` when the PRDs are written.

## 4. Gaps and the hand-back

List what each PRD still lacks (a `REQ` without a check, a metric without a number, a blocking question), and ask as `prd.md` §4 says. Before handing back, check each PRD against `prd.md` §5, its cap (`product-docs.md` §1; the counts on the sheet match) and SKILL.md Done when 1, and that `vision.md` holds no `REQ` text. Hand back one table: each PRD, its status, its open questions, and either "ready for design" or the exact items missing, then the next stage.

## 5. An addition to a built context

It skips §1, §2 and the table: per `product-docs.md` §4 it is new `REQ` rows in the existing PRD (check first that the request is not already a row), each in the step file its trigger names with the ID the highest in the folder + 1, one decision-log line, and `INDEX.md` only if its topics changed.
