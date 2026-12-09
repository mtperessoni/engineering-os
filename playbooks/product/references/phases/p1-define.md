# P1 Define (steps 3 to 6; G1.9)

Read when step 3 is next. Read `references/prd.md` now; it defines every format, limit and gate.

## P1 Define (G1.9)

3. **Listen and take notes.** The narration can be long and arrive in pieces. Keep `docs/product/intake.md` in the target repository (`assets/intake.md`) while the owner talks: one line per item under Actors, Capabilities, Rules, Constraints and Unclear. It stays untracked and is never committed. Analyze nothing while the narration is still coming, because a half-heard product clusters wrong; by default acknowledge each turn briefly. When the owner says they are done, or a turn brings no new capability, restate briefly (about ten lines) the product, its users and the walking skeleton you heard.
4. **Organize, and the decomposition sheet (G1.9).** Deciding how the narration becomes documents is your job, not the owner's:
    - Cluster the capabilities in the notes into contexts with the signals of `references/prd.md` §1, and estimate the `REQ` count of each cluster.
    - One PRD when everything fits under the cap and is one journey; otherwise one PRD per cluster. Say which signal justifies each split and show the expected `REQ` count and files per PRD.
    - Write PRDs only for the walking skeleton, scoped and grouped as `references/prd.md` §1 (At scale) says; for example, a buyer who cannot pay breaks the end-to-end path, a seller payout or a notification does not.
    - Fill `assets/decomposition-sheet.md`, print it and stop: **G1.9 human**, passed only by the owner's own answer in this session. Its questions follow `references/prd.md` §4.
5. **Write the documents.** After the answer, create `vision.md`, `INDEX.md` and each PRD, one at a time in skeleton order, from `assets/vision.md`, `assets/index.md` and `assets/prd.md`. Write each PRD as a folder: `README.md` from `assets/prd.md`; above 10 `REQ`, one file per journey step from `assets/prd-context.md` (`references/prd.md` §3 decides each row's home). After each PRD, check it against `references/prd.md` §5 and set its status: `in-review` when it passes, `draft` when it does not. Delete `intake.md` when the PRDs are written.
6. **Close the gaps and hand back.** List what each PRD still lacks (a `REQ` without a check, a metric without a number, a blocking question), and ask as `references/prd.md` §4 says. Before handing back, check each PRD against `references/prd.md` §5, its cap (`references/product-docs.md` §1; the counts on the sheet match) and SKILL.md Done when 1, and that `vision.md` holds no `REQ` text. Hand back one table: each PRD, its status, its open questions, and either "ready for design" or the exact items missing, then the next stage.

**An addition to a built context** skips steps 3 to 4 and the table: per `references/product-docs.md` §4 it is new `REQ` rows in the existing PRD (check first that the request is not already a row), each in the step file its trigger names with the ID the highest in the folder + 1, one decision-log line, and `INDEX.md` only if its topics changed.
