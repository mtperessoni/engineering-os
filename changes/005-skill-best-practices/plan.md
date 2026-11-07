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
| D7 | The four run-audit questions, answered 2026-11-07, verbatim: (1) run folders "Only playbook runs (Recommended)"; (2) artifact record "A ledger line (Recommended)"; (3) the folder outside the contract "Leave it, audit flags it (Recommended)"; (4) binaries "Machine-local, hash in ledger (Recommended)". Slice 3 splits: part A, `audit.mjs`, now; part B, the `artifact` kind in `ledger*` and the run contract §4 row, after plan 004's session (engineering-os-3d) reports its ledger commit, which it agreed to on 2026-11-07 |
| D8 | Slice 8, approved 2026-11-07 ("Perfeito, faça uma última revisão do plano … Depois implemente todas as correções"), with both recommendations: (a) the description warning stays at 300 characters, and the playbooks' trigger phrasings are cut when 004 closes; (b) a playbook's S0 load is budgeted at 6,000 tokens. Size budgets are counted in tokens (bytes ÷ 4), defined once in context-loading §1. The `skill-size` error at 300 lines becomes the LC-03 warning (500 lines, body tokens): a change to a pre-commit check that the owner approved on the sheet ([R-SAFE-01]) |

## 2a. Change note (C0, [R-DEL-06])

- **Today:** the skill-authoring standard teaches no wording ("models know it"); no standard names Anthropic's guide; the lint table has no row for description tags, reference contents, path separators or date-bound text.
- **Proposed:** [best-practices.md](../../docs/standards/skill-authoring/best-practices.md) maps each recommendation of the guide (BP-01..BP-27) to a lint row or to review, and names where we differ (BP-03, BP-22, BP-23). Candidate rows LC-24..LC-27 are added; nothing new runs until slice 2 builds them. ADR-0012 A-D2's status records the amendment (D5).
- **Risk:** the checklist drifts from the guide as the guide changes; reviewers treat R items as rules that override our standards. Each row links its guide section, and the "Here" column defers to our standards.
- **Rollback:** delete the file, the two pointers and the four candidate rows, and restore A-D2's status. No tool reads them.

## 2b. Change note, slice 7 docs part (C0, [R-DEL-06])

The owner's go-ahead (2026-11-07) was "Siga em frente", which took both recommendations: a dated note for ADR-0003, not a rewrite in place, because ADRs are append-only ([governance.md](../../docs/architecture/governance.md#decision-records-adrs)); and `playbook-authoring/README.md` §1 becomes a pointer.

| File | Today | Proposed |
|---|---|---|
| `docs/architecture/taxonomy.md` | Skill has only a table row and tree item 4. Playbook is "a gated process … to a defined outcome". Runbook is used elsewhere and defined nowhere | A Skill card: a method for one kind of activity that signs no run contract. A Playbook card: a skill that signs the run contract, with one line mapping it to the SRE terms. A Runbook card: a team's operational document, held as project Knowledge, not a component type |
| `docs/decisions/ADR-0003-six-component-types.md` | The alternative "fold Playbook into Skill entirely" is rejected because it "loses the gate/DoD standard" | A dated "superseded in part" note: a playbook already is a skill (ADR-0004), and what sets it apart is that it signs the run contract. The types stay six |
| `docs/decisions/ADR-0013-packaging-option-note.md` (new) | No ADR weighs Claude Code plugins. Installed skills run scripts from the Core working tree (audit F07) | `Status: proposed`. Three options: A) a local plugin, B) scripts copied into each installed skill, C) as is. The owner chooses |
| `docs/decisions/INDEX.md` | ADR-0003 "accepted"; no ADR-0013 | ADR-0003 "accepted; superseded in part"; an ADR-0013 row, "proposed" |
| `docs/glossary.md` | No runbook row | A Runbook row linking to the taxonomy card |
| `docs/standards/playbook-authoring/README.md` §1, §3 | Its own playbook definition ("one kind of verifiable outcome"); the §3 table compares the three without the run contract | §1 points to the taxonomy card and keeps the package layout; §3 opens with a pointer and gains a "Run contract" row (review round 1) |
| `docs/standards/skill-authoring/best-practices.md` line 3 (plan 005's own file, added at review round 1) | "a playbook is a skill with `eos-kind: playbook`", a third definition | A pointer to the taxonomy |

- **Not in this slice:** the third F14 term, the overloaded "workflow" (left, §6). Added later (2026-11-07, the owner's "Finalize sua run, implemente o que ficou pendente"): `docs/architecture/taxonomy.md`. Today: "workflow" means four things and none is defined. Proposed: a "Workflow (four senses, none a component type)" card (the executable workflow artifact, the brief's folded category, a harness's multi-agent feature, the skill guide's steps and routes), plus a `docs/glossary.md` row pointing to it. Rollback: delete the card and the row.
- **Risk:** a reader who knows the SRE meaning of "playbook" still expects a response-level guide; ADR-0013 reads as decided.
- **Mitigation:** the SRE mapping sits in the Playbook card itself. ADR-0013's status and its INDEX row both say "proposed", and `check.mjs` warns when an INDEX row calls a proposed ADR decided.
- **Rollback:** delete ADR-0013 and revert the other six files. No tool reads the new text.

## 3. Audit

| Record | Scope | High / Medium / Low |
|---|---|---|
| [audit/playbooks-bug-feature.md](audit/playbooks-bug-feature.md) | bug-resolution, feature-development, the shared files they read | 1 / 11 / 21 |
| [audit/playbooks-pr-doc.md](audit/playbooks-pr-doc.md) | pr-review, pr-feedback, doc-audit, with proposed descriptions | 4 / 22 / 14 |
| [audit/project.md](audit/project.md) | the project against principles P1 to P6 | 3 / 8 / 5 |
| Vault `projects/personal/audits/2026-11-07-skill-best-practices/` | 14 personal skills (8 of the 9 `my-*` are disabled in the settings) | 6 / 31 / 31 |
| [audit/bp-scan.mjs](audit/bp-scan.mjs) | the mechanical scan used for the M items (becomes lint in slice 2) | — |
| [audit/slice1-rerun.md](audit/slice1-rerun.md) | slice 1's rerun of the two playbook records at `d8ae8b5` (High and Medium only) | 18 open, 5 fixed, 15 deferred |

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
| 3 Run audit | `tools/run-state/` (planned `audit.mjs` and an `artifact` ledger kind), run contract §4 | Precondition: the owner's answers to the four run-audit questions. (1) Do only playbook runs open a run folder, or every delivery? (2) Is an artifact a ledger line or a per-run manifest? (3) Is the one run folder outside the contract left as it is (flagged by the audit) or migrated? (4) Do binaries stay machine-local, with their hash in the ledger? The `audit.mjs` part can start after slice 2; the `artifact` kind touches `ledger*` and waits for 004. Failing tests first; `validate` refuses an `artifact` line whose file or hash does not match; `audit.mjs` lists open runs, folders outside the contract, failed gates, processes with no `stopped` line, side effects and missing artifacts (missing artifacts with part B) | 100 | done (§5) |
| 4 Context cost | `playbooks/_shared/run-contract.md`, new `playbooks/_shared/workspace.md`, `sheets.md` and `knowledge.md`, the playbooks' step-0 reads and trigger steps, `tools/doc-audit/check.mjs` and its test | Revised 2026-11-07 on the owner's "pode seguir com o que você achar melhor" (run before slice 1 and 006 slices 2–3; 006's owner agreed to rebase). The contract splits by the moment a run needs each part, not by topic: a core read at S0, and parts read on their trigger that keep their section numbers (§2a, §2b, a new §2c, §3 in `workspace.md`; a new §5a and §7 in `sheets.md`; §10 in `knowledge.md`), so every "contract §n" still resolves. Text moves verbatim. The failing test comes first: `check.mjs` check `contract-ref` fails a "contract §n" that is no heading of the core or of a part that declares it. Each playbook's S0 load drops by at least 4,000 tokens (bytes ÷ 4; baseline 9,665 for the contract at `4266427`). The core's further cut to about 2,000 tokens (scripts for the S0 mechanics and the ledger table, shorter §1, §4, §6 wording) is left to 006 slices 2–3 and a slice 4b (audit S1, doc-audit and pr-review BP-09) | 150 | done (§5) |
| 5 Evals | `evals/fixtures/*/cases/`, the eval standard | A `without` arm on the three shelf-app cases, one run on a smaller model tier, script graders where the assertion is mechanical (exit code, ledger order, nothing pushed), a third bug and feature case (audit F08, F09, BP-23, BP-24) | 120 | after 004 |
| 6 Scripts for prose | planned `tools/run-state/redact.mjs`, planned `tools/run-state/review.mjs`, planned `tools/host/<host>.mjs`, `checks.mjs` (label lint, checkout snapshot and compare), `term-check.mjs --worktree` | Each script has offline tests, and the prose it replaces becomes "Run …" (audit S2, S3, B3, R11 and S1 of the PR record, doc-audit term check) | 150 | after 004 |
| 7 Structure | `docs/architecture/taxonomy.md`, ADR-0003, the ADR-0013 option note, the playbooks' opening block | "Runbook", "playbook" and "skill" are defined once. ADR-0003's reason becomes "a playbook signs the run contract". A plugin-packaging option note. A "Never / Done means / Owner supplies" block opens each playbook, each "never" naming what enforces it (audit F07, F14, F15, F11) | 60 | docs done (§5); playbooks after 004 |
| 8 Budgets and guides | `tools/doc-audit/check.mjs` and its test, context-loading §1, eval-types §1 (LC-03, LC-25, status line), the standards INDEX, both authoring READMEs, best-practices.md, the playbook template, `docs/designs/playbook-references.md`, rules/index.md, contents sections in six docs | Review of the guides themselves (G1–G8, D8). Failing tests first. One token budget, canonical in context-loading §1; `skill-size`, `s0-load` and `doc-size` count tokens; LC-25 covers `docs/` and `rules/`; "which checks run today" is stated only in rules/index.md; the playbook standard says how to split an over-budget core; BP-28..BP-30 added. Every overrun shows as a warning, none as an error | 75 | done (§5) |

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
| 2026-11-07 | coordination | Peer sessions restarted under new names; plan 004 is now engineering-os-3d. No collision with slice 7's files (3d, b2/0a, ff/a9 replied). b2's post-commit and post-merge hooks (`75b4b21`) install the committed playbooks, which ADR-0013 records |
| 2026-11-07 | 7 docs | Go-ahead "Siga em frente" (§2b). Taxonomy Skill, Playbook and Runbook cards; ADR-0003 dated note; ADR-0013 proposed option note, its plugin facts checked against the Claude Code plugin docs by a docs subagent (one finding changed option A: a local-path marketplace loads in place, so it does not pin scripts); glossary row; two pointers. `check.mjs --no-terms` on the 8 files: 0 findings; default scope: 0 errors. Term scan (`tools/lib/terms.mjs`, 71 rows, control hit 1): 0 hits |
| 2026-11-07 | 7 review | round 1: 0 Critical, 0 High, 3 Medium, 6 Low, all fixed: README §3 and best-practices.md:3 still defined the terms; tree item 3 contradicted ADR-0003's note; option A's `${CLAUDE_PLUGIN_ROOT}` route did not reach the shell (now `bin/`, with the import-bundling caveat on A and B); the count (8 files, 15 references); the runbook sense; the Consequences wording; the rollback; "workflow" recorded as left |
| 2026-11-07 | 7 review | round 2: all 9 fixed; 2 new Lows fixed (the `bin/` PATH is the Bash shell's, a `.cmd` shim on Windows (P); §6 now lists "workflow"). review: 2/5, 0 Critical or High open |
| 2026-11-07 | 7 docs | Committed as `2c93eee` on the owner's "Siga em frente" and pushed to Core's private remote (`gh`: PRIVATE) |
| 2026-11-07 | 3 sheet | The owner answered the four questions (D7) and approved the part A sheet ("go ahead"). engineering-os-3d agreed to part A and asked part B to wait for its ledger commit |
| 2026-11-07 | 3 part A | Tests first (8 red: the module did not exist; then green). `tools/run-state/audit.mjs` imports `validateRun`, `CLOSED` and `STATUS` from `ledger.mjs` without editing it. On the real Vault: 1 run, 1 problem, the one folder outside the contract (no state.yaml, no ledger, name outside the pattern), as D7 (3) expects. README tools row updated |
| 2026-11-07 | 3 review | round 1: 0 Critical, 0 High, 5 Medium, 3 Low, all fixed test-first (7 new tests, then 15/15): a stop matches its start by pid or task id; failed gates are notes everywhere and an unstopped process is a problem only in a closed run (decision: a run may be abandoned after a failed gate; R-OPS-01 applies at hand-back); `runs/fixture/` skips the name check (the graders' evaluation location); the name must equal date-playbook-subject-run from state.yaml with a real date; validate runs without a ledger; an unreadable run is a problem naming it, not an abort; unknown flags exit 2; symlinks followed |
| 2026-11-07 | 3 review | round 2: all round-1 findings fixed; 1 new Medium (a null subject skipped the name check) and 1 Low (extra positional argument) fixed test-first, 16/16. 3 Lows left as known (§6). review: 2/5, 0 Critical or High open. Tools suite 281/281 |
| 2026-11-07 | 8 | Guide review (G1–G8) and the D8 sheet. Coordination: 3d, f5 and 67 hold none of the files; f5 asked plan.md to wait for `cfc292f`. Tests first (5 red, then green). Done: one token budget in context-loading §1 (L2 by kind, S0 load, docs/ in L4), estimate bytes ÷ 4; `skill-size` (LC-03, warn), `s0-load` (tokens, cap 6,000), `doc-size` (+ 5,000 tokens); LC-25 on `docs/` and `rules/`; the status of running checks only in rules/index.md; the split rule in the playbook standard and template; BP-02, BP-08, BP-11 notes and BP-28..BP-30; contents sections in six docs. G8 (renumber the playbook README) dropped: sibling standards keep stable section numbers and link by them. Default scope: 0 errors, 29 warnings (5 S0 loads at 14,440–18,903 tokens, 4 playbook bodies at 5,491–6,841, 4 docs, 1 frozen doc without contents). Tools suite 240/240 |
| 2026-11-07 | 8 review | round 1: 0 Critical, 0 High, 2 Medium, 5 Low. Fixed: the BP-08 row lost a cell separator; the docs/ budget lived only in code (now the L4 row); playbook-references claimed the S0 load fits; the S0 message's number format. Left as known (§6): the 300-line test, the doc-audit example's 400 lines, the docs over budget. review: 1/5, 0 Critical or High open; `check.test.mjs` and the hooks tests 34/34 |
| 2026-11-07 | 3 part A | Committed as `cfc292f` on the owner's "sim commit e push" and pushed |
| 2026-11-07 | 3 part B | engineering-os-3d's ledger commit `350e815` freed `ledger*` and the run contract; the owner's "sim" took the part B sheet. Tests first (4 red, then green). A new `artifact` kind (`path`, `sha256`) in `ledger.mjs`: `append` refuses a missing file, other bytes or a path leaving the run; `validate` reports a pinned file changed or deleted later; the audit shows it through validate; one run contract §4 row and the validate line. Plan 004's deviation ids and `E-<gate>-outward` lines are untouched |
| 2026-11-07 | 3 part B review | round 1: 0 Critical, 2 High, 3 Medium, 4 Low. Fixed test-first: the newest line of a path counts, so pinning again corrects; `local: true` for a machine-local binary, absent there without an error, a note in the audit; `ledger.jsonl` and `state.yaml` refused; the real path must stay inside the run; the hash read in 1 MiB chunks, a read error on its own line; the contract row's indentation; path aliases refused; `append` computes `sha256` when left out |
| 2026-11-07 | 3 part B review | round 2: 8 of 9 fixed; round-1 High #2 partly (gate honesty still demanded an absent local binary), 1 new Medium (`local: true` on any file), 3 Lows. Fixed test-first: gate honesty accepts an absent file whose newest artifact line is local; `local: true` only for the extensions in `tools/vault/templates/gitignore` (read, not copied; none when unreadable); the mutable-file refusal through a link; the auto-hash read errors; two comments |
| 2026-11-07 | 3 part B review | round 3: no High left; 1 new Medium (case spellings of `ledger.jsonl` and `state.yaml` passed) and 2 Lows, fixed test-first: the refusal compares file identity (device and inode) and the lower-cased path; the extension check is case-sensitive, as git matches; the last unwrapped read. review: 3/5, 0 Critical or High open. run-state 57/57, tools suite 298/298; `check.mjs` on playbooks/ 0 errors (the 20 warnings as before; the row adds about 90 tokens to the S0 load); term scan 0 hits. Case aliasing of other paths stays a known Low |
| 2026-11-07 | 8 follow-up | Plan 004 closed and handed over `tools/install-skill.test.mjs`. The owner's answers: fix the 300-line test now; next wave in a fresh session; 006 slices 2–3 before slice 4. The test's cap becomes the spec's 500 lines (LC-03), and playbook-references says so. `install-skill.test.mjs` 17/17 |
| 2026-11-07 | 4 | engineering-os-8f, on the owner's "pode seguir com o que você achar melhor" (run before slice 1 and 006 slices 2–3; 006's owner engineering-os-67 agreed to rebase on it; 37 and 1e hold their plan.md and playbooks/ edits until this commit). Test first (`contract-ref`, red, then green). The core keeps §1, §2 with its defaults, §4, §4a, §5, §6, §8, §9 and a short "Before the first sheet"; `workspace.md` holds §2a, §2b, a new §2c (approved files, plan location, checks) and §3; `sheets.md` a new §5a (standing answers, outward count) and §7; `knowledge.md` §10. Moved text checked verbatim by script (25 of 27 removed lines; the other two are the header and contents). Trigger sentences at the steps that need each part, with "when this session has not" on the steps a resumed session reaches first. S0 load (`check.mjs`, bytes ÷ 4): bug 18,318 → 14,291, doc-audit 14,579 → 10,519, feature 17,428 → 13,395, pr-feedback 17,772 → 13,751, pr-review 19,042 → 14,997; the contract 9,665 → 5,595 |
| 2026-11-07 | 4 review | round 1: 0 Critical, 0 High, 3 Medium, 4 Low. Fixed: 9 citations renumbered to §5a and §2c (and `state.yaml`); resume triggers on bug step 16 and feature step 11 and verify-only; the §10 look-up before the first human sheet gets its trigger back (sheets.md, knowledge.md, §9); `contract-ref` also reads `.yaml` and fails a section declared in a part that is also a core heading, with the code-block case tested; the design note no longer overstates the check. Left as a known Low: feature's pre-go-ahead detached worktree relies on the core's §9 trigger, because naming `workspace.md` inside S0 would count it in the S0 load; a bare §n after a hyphenated word inside the contract is not checked. review: 1/5. `check.test.mjs` 31/31, tools suite 299/299, `check.mjs` 0 errors (the 29 warnings as before), term scan exit 0 |
| 2026-11-07 | 7 docs | The "workflow" term (F14's last), on the owner's "Finalize sua run, implemente o que ficou pendente": the taxonomy card and the glossary row (§2b). `check.mjs --no-terms`: 0 findings; term scan: 0 hits. Committed as `29bbc27` and pushed |
| 2026-11-07 | 7 review | round 1: 0 Critical, 0 High, 2 Medium, 3 Low, all fixed: the card no longer defines playbook in passing, nor claims a §7 rule for the harness feature; the feature inside `workflows/` is the first sense; the guide's sense covers skills and routes; sense 1 points to the table. round 2: all fixed, 2 optional Lows applied. review: 2/5, 0 Critical, High or Medium open |
| 2026-11-07 | 1 rerun | Read-only, on the owner's "Termine tudo que ficou pendente" (engineering-os-37, one subagent). The 38 High and Medium findings of the two playbook records, checked against `d8ae8b5`: 18 open plus the known `400 lines` item, 5 fixed (BF-S1, BF-S3, PD-F7, PD-R9, PD-D6), and 15 deferred (slice 6: 7; slice 5: 4; slice 4b: 3; 006 slice 2: 1). Four cited lines were rechecked by hand. `check.mjs --no-terms playbooks`: 0 errors, the same 20 warnings. No playbook edited: the slice 1 sheet (§6) waits for the owner's yes. File split agreed with engineering-os-8d (plan 006): slice 1 holds `playbooks/**` SKILL.md and `references/`; `run-contract.md`, `sheets.md` and `playbooks/*/assets/` are taken in turn |

## 6. Handoff

- **Done:** slices 0, 2, the docs part of 7 (`2c93eee`, and the "workflow" card `29bbc27`), slice 3 (part A `cfc292f`, part B `78a38c9`), and slice 8 (`ad71a8b`, with its 300-line test follow-up).
- **Left:** slices 1, 5 and 6, and a slice 4b after 006 slices 2–3 (the core's cut to about 2,000 tokens; slice 4 itself is done, §5); the playbooks part of 7.
- **Next step:** plan 004 is closed (`350e815`, engineering-os-3d, 2026-11-07). The owner chose (2026-11-07): the next wave runs in a **fresh session** from this section ([R-CTX-01]), slice 1 first, then 4, 6, 5 and the playbooks part of 7, each with its own sheet; **plan 006's slices 2–3 run before slice 4**, and slice 4 rebases on 006's commit (006 D3). Slice 4 keeps every pointer to `checks.mjs labels`, the single label check that run contract §7 and each playbook's sheet gate and final-message step name (engineering-os-3d's request). No playbook writes `artifact` lines yet: adding them to the steps that capture screenshots and traces belongs to slice 1 or 6.
- **Slice 1 sheet (proposed 2026-11-07, waiting for the owner's yes):**
  1. Diagnosis: [audit/slice1-rerun.md](audit/slice1-rerun.md) leaves 18 High or Medium findings open at `d8ae8b5`, plus the known `400 lines` item. 5 are fixed and 15 belong to slices 4b, 5 and 6 or to 006 slice 2.
  2. Plan, in two parts:
     - 1a, defects (about 80 minutes): BF-B1, BF-B2, BF-B4, BF-F1 (the ID form only), PD-S2, PD-R3, PD-R4, PD-R6, PD-F3, PD-F4, PD-F5, PD-F6, PD-D5 and the known item.
     - 1b, descriptions and text cuts (about 50 minutes): PD-R1, PD-R2, PD-F1, PD-F2 and PD-D2. 1b runs before the playbooks part of 7, because both edit the top of each SKILL.md.
  3. Goal: each open row is fixed as the record proposes, with its grep test and `check.mjs` at 0 errors. PD-R1 and PD-F1 must pass the install test. The cuts must lower the measured `s0-load`.
  4. Files: 17, listed in the record. Three lines are in `assets/` templates that 006 slice 3 holds in turn (PD-R3, PD-F5, PD-F6), so they wait for that slice's agreement.
  5. Out of scope: Lows; the deferred rows; the gate rename in BF-F1; a version bump.
  6. Estimate: 130 minutes against the planned 60. That covers 100 of edits, 10 of checks and 20 for one review round.
  7. Choices for the owner, each with a default:
     - BF-F2 and PD-D4 are not in slice 6's list. Default: add them to it.
     - PD-R10 and PD-F10 go to slice 1 (about 40 more minutes) or stay in 4b. Default: 4b.
- **Open decisions:**
  - the slice 1 sheet above;
  - the hooks sheet (D4);
  - ADR-0013: option A, B or C.
- **Known issues reported, not fixed here ([R-SCOPE-03]):**
  - fixed by slice 8: `check.mjs` failed a SKILL.md over 300 lines while LC-03 warned at 500;
  - fixed after 004 closed (the owner's yes, 2026-11-07): `tools/install-skill.test.mjs` held SKILL.md to 300 lines; it now holds the spec's 500 (LC-03), and the token budgets warn through `check.mjs`;
  - for slice 1: `playbooks/doc-audit/references/example-findings-sheet.md:21` still says the S0 cap is 400 lines;
  - over budget (warnings): the five playbooks' bodies and S0 loads (slices 1 and 4 now have the split rule to follow); `docs/architecture/stores-and-layout.md`, `docs/roadmap/INDEX.md` and `docs/roadmap/phase-0-walking-skeleton.md` over 5,000 tokens, `docs/designs/bug-resolution/README.md` over 300 lines; `docs/brief/requirements.md` has no contents section because it is frozen;
  - `--staged` reads working-tree content (rules/index.md);
  - `audit.mjs` Lows from review round 2: a `ledger.jsonl` folder skips the state's validate errors; a dangling link under `runs/<id>/` is skipped silently; an unreadable project folder aborts with exit 2, untested;
  - `artifact` Low from review round 3: on a case-insensitive file system two spellings of one path are two keys (pinning again with the same spelling corrects it).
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
