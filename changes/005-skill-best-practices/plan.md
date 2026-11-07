# 005 Skill best practices: audit and improvement plan

Status: approved 2026-11-07. The owner's answer was "siga em frente, implemente o plano de melhoria". Size L ([R-DEL-05]). Baseline: commit `3090280`, with plan 004's uncommitted playbook edits in the tree.

## 1. Goal and out of scope

**Goal:**
- **Rules:** Anthropic's [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) become our review checklist, [best-practices.md](../../docs/standards/skill-authoring/best-practices.md). Each item maps to a lint row or to review.
- **Playbooks:** the five playbooks pass that checklist.
- **Project:** the improvement points found against the external sources (Anthropic's agent and Claude Code docs, SRE and SOAR playbook practice, Devin's playbook format) are fixed in order, defects first ([R-DEL-03]).

**Out of scope:**
- editing the owner's personal skills under the user-level skills folder (their findings are in the Vault; the owner decides);
- wiring hooks in the harness settings ([R-SAFE-01]: a separate sheet);
- any push, PR or tracker write.

## 2. Decisions (2026-11-07)

| ID | Decision |
|---|---|
| D1 | Order: the waves of §4, which put the run-audit plan (slice 3) after the enforcement slice and hold every slice that touches plan 004's files until 004 closes. These were the recommendations the owner approved |
| D2 | Plan 004 owns `playbooks/**`, `tools/run-state/ledger*` and `evals/fixtures/**` until it closes. Its session agreed on 2026-11-07 to take two findings into its iteration-4 pass: the pr-feedback S0.3 base becomes a SHA, and the pr-review and pr-feedback descriptions drop under 1,024 characters. Every other playbook finding waits for 004 to close (slice 1) |
| D3 | The personal-skill findings live in the Vault at `projects/personal/audits/2026-11-07-skill-best-practices/` (local-only), not in Core |
| D4 | Hooks in the harness settings (`guard`, `session-context`, `route-hint`; audit F02) need their own owner sheet ([R-SAFE-01]) |
| D5 | The owner asked to save the guide as our rules: "Salve estas regras para nos auxiliar na revisão e criação das skills". This amends ADR-0012 A-D2 (standards keep only lint, gates and formats): a standard may hold a review checklist that links an external guide, one line per item, without restating it |
| D6 | The pre-commit runs `tools/doc-audit/check.mjs --staged` and blocks on its errors, warnings printed only. The owner's answer at slice 2's go-ahead was "Yes, block (Recommended)" ([R-SAFE-01]); slice 0 was committed on the answer "Commit slice 0 now (Recommended)" |

## 2a. Change note (C0, [R-DEL-06])

- **Today:** the skill-authoring standard teaches no wording ("models know it"); no standard names Anthropic's guide; the lint table has no row for description tags, reference contents, path separators or date-bound text.
- **Proposed:** [best-practices.md](../../docs/standards/skill-authoring/best-practices.md) maps each recommendation of the guide (BP-01..BP-27) to a lint row or to review, and names where we differ (BP-03, BP-22, BP-23). Candidate rows LC-24..LC-27 are added; nothing new runs until slice 2 builds them. ADR-0012 A-D2's status records the amendment (D5).
- **Risk:** the checklist drifts from the guide as the guide changes; reviewers treat R items as rules that override our standards. Each row links its guide section, and the "Here" column defers to our standards.
- **Rollback:** delete the file, the two pointers and the four candidate rows, and restore A-D2's status. No tool reads them.

## 3. Audit

| Record | Scope | High / Medium / Low |
|---|---|---|
| [audit/playbooks-bug-feature.md](audit/playbooks-bug-feature.md) | bug-resolution, feature-development, the shared files they read | 1 / 11 / 21 |
| [audit/playbooks-pr-doc.md](audit/playbooks-pr-doc.md) | pr-review, pr-feedback, doc-audit, with proposed descriptions | 4 / 22 / 14 |
| [audit/project.md](audit/project.md) | the project against principles P1 to P6 | 3 / 8 / 5 |
| Vault `projects/personal/audits/2026-11-07-skill-best-practices/` | 14 personal skills (8 of the 9 `my-*` are disabled in the settings) | 6 / 31 / 31 |
| [audit/bp-scan.mjs](audit/bp-scan.mjs) | the mechanical scan used for the M items (becomes lint in slice 2) | — |

Confirmed in this session by direct reads:
- the two descriptions over 1,024 characters;
- `<...>` tags in four playbook descriptions;
- the pr-feedback S0.3 base field;
- `hooks/pre-commit` running only gitleaks and the term check, never `tools/doc-audit/check.mjs`;
- no `guard`, `session-context` or `route-hint` hook in the user settings.

The other findings carry the reviewer's own confirmed or probable label.

## 4. Slices

| Slice | Owns | Acceptance | Est. | When |
|---|---|---|---|---|
| 0 Rules and records | `docs/standards/skill-authoring/best-practices.md` (new), the skill-authoring README pointer, the standards INDEX row, eval-types rows LC-24..LC-27 (candidates), the ADR-0012 A-D2 status cell (D5), this folder | the checklist maps BP-01..BP-27 to a lint row or to review, with our deliberate differences; `check.mjs` is clean on the new files; the term scan is clean on the audit records | 30 | done (§5) |
| 1 Playbook findings | `playbooks/**` | After 004 closes: rerun the scan and the R items on the committed v0.4. Each remaining High or Medium finding of the two playbook audit records is fixed with its test where one applies, or closed as "fixed in 004" or "no change" with a reason | 60 | after 004 |
| 2 Enforcement | `hooks/pre-commit`, `tools/doc-audit/check.mjs` and its test, the status lines that say only LC-06, LC-07 and LC-23 run (eval-types §1, standards INDEX, skill-authoring README, rules index, context-loading) | The failing test comes first. `check.mjs` gains the candidate rows LC-24..LC-27 (ported from `bp-scan.mjs`) and the description length of LC-02. The pre-commit runs `check.mjs` on the staged documents. Every status line names what really runs (audit F01, F03). `hooks/pre-commit` is a safety net: the owner reconfirms that edit at the slice's go-ahead ([R-SAFE-01]) | 90 | done (§5) |
| 3 Run audit | `tools/run-state/` (planned `audit.mjs` and an `artifact` ledger kind), run contract §4 | Precondition: the owner's answers to the four run-audit questions. (1) Do only playbook runs open a run folder, or every delivery? (2) Is an artifact a ledger line or a per-run manifest? (3) Is the one run folder outside the contract left as it is (flagged by the audit) or migrated? (4) Do binaries stay machine-local, with their hash in the ledger? The `audit.mjs` part can start after slice 2; the `artifact` kind touches `ledger*` and waits for 004. Failing tests first; `validate` refuses an `artifact` line whose file or hash does not match; `audit.mjs` lists open runs, folders outside the contract, failed gates, processes with no `stopped` line, side effects and missing artifacts (all planned) | 100 | after 2; needs `_shared/` after 004 |
| 4 Context cost | `playbooks/_shared/run-contract.md` and the playbooks' step-0 reads | The contract splits into a core and parts read on their trigger (worktree, baseline, specs, eval answers, PR authors). Each playbook's step-0 read drops by at least 1,000 tokens against the baseline, both counted as bytes ÷ 4 (2026-11-07: `run-contract.md` is 30,998 bytes, about 7,750 tokens, read in full at step 0 by all five playbooks) (audit S1, doc-audit and pr-review BP-09) | 90 | after 004 |
| 5 Evals | `evals/fixtures/*/cases/`, the eval standard | A `without` arm on the three shelf-app cases, one run on a smaller model tier, script graders where the assertion is mechanical (exit code, ledger order, nothing pushed), a third bug and feature case (audit F08, F09, BP-23, BP-24) | 120 | after 004 |
| 6 Scripts for prose | planned `tools/run-state/redact.mjs`, planned `tools/run-state/review.mjs`, planned `tools/host/<host>.mjs`, `checks.mjs` (label lint, checkout snapshot and compare), `term-check.mjs --worktree` | Each script has offline tests, and the prose it replaces becomes "Run …" (audit S2, S3, B3, R11 and S1 of the PR record, doc-audit term check) | 150 | after 004 |
| 7 Structure | `docs/architecture/taxonomy.md`, ADR-0003, a planned ADR-0013 option note, the playbooks' opening block | "Runbook", "playbook" and "skill" are defined once. ADR-0003's reason becomes "a playbook signs the run contract". A plugin-packaging option note. A "Never / Done means / Owner supplies" block opens each playbook, each "never" naming what enforces it (audit F07, F14, F15, F11) | 60 | docs now; playbooks after 004 |

Waves:
1. Slice 2.
2. Slices 3 and 7 (docs part).
3. When 004 closes: slice 1, then 4, then 6, then 5, then the playbooks part of 7.

## 5. Log

| When | Slice | Result |
|---|---|---|
| 2026-11-07 | audit | 5 read-only reviewers (about 800k tokens); scan over 5 playbooks and 14 personal skills |
| 2026-11-07 | coordination | engineering-os-7a (plan 004): no collision with slice 0's files; took the S0.3 base and the description length into its pass |
| 2026-11-07 | 0 | checklist, pointers, LC-24..LC-27, records. `tools/doc-audit/check.mjs` over the 8 new or edited files: 0 findings. Term scan (`tools/lib/terms.mjs`, since the hooks see only tracked files) over the records and the checklist: 0 hits; the same scan finds 2 on a control file that holds registered terms |
| 2026-11-07 | 0 review | round 1: 0 Critical, 2 High, 8 Medium, 9 Low. All Highs and Mediums fixed: BP-23 and BP-22 claims corrected, BP-26 and BP-27 added, BP-01 split, D5 and the change note added, slices 2 to 4 gated |
| 2026-11-07 | 0 review | round 2: all 10 round-1 Highs and Mediums confirmed fixed (one partly); 1 new Medium (ADR-0012 edit missing from the slice's scope) and 2 Lows, all fixed. review: 2/5, 0 Critical or High open. Committed as `2f8076f` |
| 2026-11-07 | 2 | Tests first (5 red, then green): `check.mjs` gains `description` (LC-02 limits, LC-24), `ref-contents` (LC-25), `path-sep` (LC-26), `date-bound` (LC-27) and `--staged`; `hooks/pre-commit` runs it; the status lines updated. Full scope today: 3 errors, the `<...>` placeholders in three playbook descriptions owned by plan 004, whose session will word them in its next pass (agreed 2026-11-07) |
| 2026-11-07 | 2 review | round 1: 0 Critical, 3 High, 3 Medium, 8 Low. Fixed: `--staged` keeps to the default scope (the tracked `changes/` records hold 17 historical path errors), reads whole playbook bundles for context and reports only staged files; D6 records the blocking policy in eval-types §1; rules/index.md links `--list-checks` instead of copying it and names the working-tree gap; the Lows on units, nested Old patterns, Markdown escapes, drive paths, curly apostrophes, `--relative`, deleted files and test line numbers. The hooks integration test copies `check.mjs` and gains a dead-link case (written after the hook change) |
| 2026-11-07 | 2 review | round 2: every round-1 High and Medium confirmed fixed (M2 stays a recorded gap). 1 new Medium, fixed test-first: `--staged` reports the whole bundle of a staged or deleted playbook path plus `_shared/`, so a dropped pointer or a deleted reference still blocks. 1 new Low fixed: `allowed` no longer counts the hidden context findings. review: 2/5, 0 Critical or High open. Tools suite 248/248 |

## 6. Handoff

- **Done:** slices 0 and 2.
- **Left:** slices 1, 3 to 7.
- **Next step:** in a fresh session ([R-CTX-01]), the docs part of slice 7, or slice 3 once the owner answers its four questions. Slices 1, 4, 5 and 6 wait for plan 004 to close.
- **Open decisions:**
  - the four run-audit questions (slice 3);
  - the hooks sheet (D4).
- **Known issues reported, not fixed here ([R-SCOPE-03]):**
  - `check.mjs` fails a SKILL.md over 300 lines, while LC-03 warns at 500;
  - `--staged` reads working-tree content (rules/index.md).
- **Read first:**
  - this plan;
  - [audit/project.md](audit/project.md) (F07, F11, F14, F15);
  - `docs/architecture/taxonomy.md`;
  - ADR-0003.

[R-DEL-03]: ../../rules/delivery.md
[R-DEL-05]: ../../rules/delivery.md
[R-CTX-01]: ../../rules/delivery.md
[R-SAFE-01]: ../../rules/core.md
[R-DEL-06]: ../../rules/index.md
[R-SCOPE-03]: ../../rules/core.md
