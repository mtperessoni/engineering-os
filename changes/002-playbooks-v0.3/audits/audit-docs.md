# Doc audit: Engineering OS Core documents

Date: 2026-11-06. Read-only audit of every tracked `.md` under `docs/` (archive excluded) and `changes/001-phase-0/`: 78 files, about 4,660 lines. Checked against `rules/core.md`, `rules/delivery.md` and `rules/bootstrap.md`. Projects are written as A, A-BFF, B, C. No client, company, ticket or people names appear in this report; where a document leaks one, the finding names the location only.

Method:
- every file read in full;
- a prototype script for links, anchors, rule IDs, header line, accents, sizes and duplicate sentences (`scratchpad/check.mjs`, not part of Core);
- greps for numeric facts, cited IDs, section references, Portuguese words and inbound mentions;
- Glob over `tools/` and `playbooks/` to check that referenced files exist (no tool or playbook code was read).

What the script found: 1 broken link (the known `file.md` example placeholder, `docs/standards/knowledge-entry.md:74`), 0 broken anchors and 0 unknown rule IDs. Every other finding below needed a targeted grep or a reading.

## Legend

**Scores, 1 to 5.**
- **(a) Rule compliance:** R-SSOT-01, R-LANG-01, no client names, no stale references, no edited generated file.
- **(b) Process clarity:** the 7 elements are trigger, inputs, ordered steps, decider at each decision point, done condition, outputs and their location, and the failure or exit path. n/a when the document defines no process.
- **(c) Signal:** 1 means mostly generic or narrative text.

**Finding tags** (counted in the summary):

| Tag | Meaning |
|---|---|
| `[SSOT]` | A fact or rule copied instead of referenced (both places named) |
| `[LANG]` | Non-English text (R-LANG-01) |
| `[CONF]` | A client, user or person identifier, or a domain hint, in Core |
| `[STALE]` | A cited path, ID, section, tool or condition that no longer holds or does not exist |
| `[GEN]` | An edited generated file |
| `[PROC]` | A process element is missing |
| `[BLOAT]` | Generic teaching or history narration that no reader acts on |
| `[STATUS]` | The document's status contradicts `docs/INDEX.md`, the decisions, the slice log or the repository |
| `[MECH]` | A mechanical contract miss: header line, numbering, size, orphan file |

No `[GEN]` finding: no document under audit carries a `GENERATED` header, and the indexes are hand-written until `eos index` exists (`docs/INDEX.md:28`).

## 1. Per-document table

### Router, glossary, brief, research

| Path | a | b | c | Findings |
|---|---|---|---|---|
| docs/INDEX.md | 4 | n/a | 4 | `[MECH]` :3 and :28 say every document starts with "Load this when…", but `docs/research/use-case-scan.md:1` and `docs/standards/INDEX.md:3` do not |
| docs/glossary.md | 3 | n/a | 4 | `[SSOT]` :16 copies the 6,000-token sum (canonical: `architecture/context-loading.md:9`). `[STALE]` :49 lists R1…R4-Dn but not `A-Dn` (`decisions/ADR-0012-plan-decisions.md:86`). `[STALE]` :39 is a partial prefix list: GP-, GE-, EV-, CL-, ES-, RS-, RC-, BR-, SW-, H-, FM-, B-GAP-, F-GAP-, T1 and the plan's D-n/F-n are used across docs and missing here |
| docs/brief/requirements.md | 3 | n/a | 3 | `[CONF]` :50 REQ-R5 names a real individual (a public figure). Not a client, but the personal-terms check of Publishing Core (`architecture/stores-and-layout.md:33`) would have to allow it. `[STATUS]` REQ-S4 (:11, HTML page) and REQ-S5 (:12, "up to 3 evaluation loops") were superseded (site archived by A-D3; 4 rounds ran), but the file has no "frozen" or "superseded" marker (`changes/001-phase-0/audit.md:74` calls it frozen) |
| docs/research/INDEX.md | 3 | n/a | 4 | `[STALE]` :9 "Migration (Phase 1)": migration is Phase 6 (`roadmap/phase-6-consolidation.md`, ADR-0011) |
| docs/research/use-case-scan.md | 4 | n/a | 5 | `[MECH]` no "Load this when" line (contract of `docs/INDEX.md:3`). Otherwise the best evidence file: counts only, letters only, method and limits stated |

### Architecture

| Path | a | b | c | Findings |
|---|---|---|---|---|
| docs/architecture/INDEX.md | 5 | n/a | 4 | None |
| docs/architecture/overview.md | 2 | 3 | 4 | `[STALE]` :6 and :11 present Codex, Cursor and "next harness" as adapter targets, but only Claude Code is in use (`adapters.md:3`; `changes/001-phase-0/c0-audit-8.md:15`). `[SSOT]` :41 (1.2k and 2.5k), :55 (6k) and :57 (800) copy the budgets of `context-loading.md:9-14`. `[SSOT]` :55 baseline "13–21k" is also in ADR-0006:7 and `roadmap/INDEX.md:11` and :93, while `ADR-0011:18` says "~19k": inconsistent copies. `[PROC]` :40-47 "How a task flows" has no failure or exit path |
| docs/architecture/principles.md | 5 | n/a | 5 | None |
| docs/architecture/taxonomy.md | 3 | 4 | 4 | `[SSOT]` :33 "recurs (≥ 3 times)" duplicates `knowledge-lifecycle.md:24` and :56. `[SSOT]` :42 restates the R-DEL-06 change-note requirement. `[SSOT]` :43 "≤ 15 rules" is also in `stores-and-layout.md:48`. `[PROC]` the decision tree (:9-17) has no exit for "none fits" |
| docs/architecture/stores-and-layout.md | 2 | 3 | 4 | `[STALE]` :19 "planning files untracked until slice 0.1b" (done: `changes/001-phase-0/plan.md:110`). `[STALE]` :65 and :150 put `decisions/` at the Core root; the ADRs live in `docs/decisions/`. `[STALE]` :44 `AGENTS.md` and :70 `tools/eos/` do not exist, and the layout is not labelled "target". `[STALE]` :156 `~/.codex/AGENTS.md` (multi-harness archived). `[STALE]` :29 "whether the sync step pushes without asking is decided by R-OUT-01 and OD-12": decided and in force (`rules/core.md` R-OUT-01). `[SSOT]` :48 "≤15 rules" (`taxonomy.md:43`); :87 and :159 the 1,500-token cap (`context-loading.md:17`). `[PROC]` :16 the per-client split procedure is one paragraph, with no ordered steps and no done condition. Publishing Core (:32-38) has no output or failure path |
| docs/architecture/ssot.md | 3 | 2 | 3 | `[STALE]` :22 "Other harness bootstraps" row (archived). `[STALE]` :27 "Site data blocks and brief/coverage.md" row: archived by A-D3; `roadmap/phase-1-foundations.md:12` says nothing else is generated. `[STALE]` :28 "T1–T4", against "T1–T5" at ADR-0001:9 and T1 only at `knowledge-lifecycle.md:53`. `[STALE]` :62 "changelog is generated": no generator exists. `[BLOAT]` :60-62 semver and conventional-commit basics. `[PROC]` §5 (:46-57) conflict handling has no done condition and no decider for the runtime choice |
| docs/architecture/governance.md | 2 | 3 | 4 | `[STALE]` **High.** :17 the C0 list names `decisions/**`, but the ADRs are under `docs/decisions/`, so the slice 1.9 guard built from this row would leave ADRs unprotected. `[STALE]` :23 "the agent writes a change note on a branch named `proposal/<slug>`": practice is `changes/001-phase-0/` on `main` (`roadmap/phase-0-walking-skeleton.md:26`), with no exception stated. `[STALE]` :58 Codex sandbox. `[SSOT]` :30 restates R-DEL-06 almost word for word (`rules/delivery.md`). `[SSOT]` :52 "retire after 30 days" also at `standards/evaluation.md:35` and `field-metrics-and-reviews.md:48`. `[PROC]` :22-27 change flow: no path for a rejected proposal (its branch or note) and no done condition |
| docs/architecture/context-loading.md | 3 | 4 | 4 | `[SSOT]` :27-33 the selection protocol is restated in `rules/bootstrap.md` (the "Loading" paragraph). There are two canonical texts of one protocol, and neither is generated from the other. `[STALE]` :22 "Phase 0 replaces the estimates with measured values": 0.2 measured them (`plan.md:91`, ≈ 80.8k first turn), but no figure here changed |
| docs/architecture/adapters.md | 5 | n/a | 4 | None. ADP-01 is absent by design (`c0-audit-8.md:27`) |
| docs/architecture/project-isolation.md | 4 | 2 | 4 | `[PROC]` :3 says "load this when you register a project", but no registration procedure exists: no steps, no owner yes on the safety fields, no done condition. `[STALE]` :78 "approved with OD-2": OD-2 was decided (A-D4); the wording is still conditional. The ACME example (:19-42) is marked fictional, so it is not a finding |
| docs/architecture/knowledge-lifecycle.md | 3 | 3 | 4 | `[SSOT]` :23-24 the ≥3 thresholds (also `taxonomy.md:33`; ADR-0007:9). `[SSOT]` :47 1,500 tokens. `[SSOT]` :50 the "~4,800" baseline (`overview.md:57`). `[STALE]` :53 "T1 (the one trigger in use)", yet T2–T5 are cited elsewhere as if defined (`phase-2-knowledge-layer.md:19`, `knowledge-entry.md:77`, ADR-0012:72-73). `[PROC]` §4 promotion: no path after a blocked scan or an owner rejection. `[PROC]` §7 session scan: no failure path (unparsable transcript, card stage over its cap). `[PROC]` §2 learning gate: decider unstated |
| docs/architecture/agents-and-orchestration.md | 2 | 3 | 3 | `[SSOT]` :12 "≤15 lines" is R-AGT-02. `[SSOT]` :13 "≤2 at once" is R-AGT-01. `[STALE]` :46 "Adapters emit `.codex/agents/*.toml`, `.cursor/agents/*.md`". `[BLOAT]` :6 generic multi-agent cost claim; :59 and :62 history narration ("the history is explicit…"). `[PROC]` §5 handoff is rule references only; it has no done condition of its own (acceptable) |
| docs/architecture/security-and-privacy.md | 3 | n/a | 4 | `[STALE]` :34 "decided by R-OUT-01 and OD-12 (rules-seed#proposed-changes-not-in-force)": decided, and that section now says "None open". `[SSOT]` :34 restates R-OUT-01. `[STALE]` :3 points to "the archived security design" with no path (it is in Vault `os-plan/archive/designs/security/`) |

### Decisions

| Path | a | b | c | Findings |
|---|---|---|---|---|
| docs/decisions/INDEX.md | 3 | n/a | 4 | `[STALE]` :17 the ADR-0012 summary lists R1–R4 but not A-D1…A-D4. `[MECH]` :17-18 ADR-0012 is listed before ADR-0011. There is no status column, so the status cannot be checked from the index |
| ADR-0001-markdown-git-canonical.md | 3 | n/a | 4 | `[STATUS]` :5 "proposed (plan phase)" after the plan was approved and executed. `[STALE]` :9 "T1–T5": T2–T5 were removed (`c0-audit-8.md:14`) with no "superseded in part" note |
| ADR-0002-three-stores.md | 4 | n/a | 4 | `[STATUS]` :5 proposed |
| ADR-0003-six-component-types.md | 4 | n/a | 4 | `[STATUS]` :5 proposed |
| ADR-0004-playbooks-as-agent-skills.md | 4 | n/a | 4 | `[STATUS]` :5 proposed (it has a correct "superseded in part" note at :15) |
| ADR-0005-generated-adapters.md | 4 | n/a | 4 | `[STATUS]` :5 proposed |
| ADR-0006-tiered-loading-budgets.md | 3 | n/a | 4 | `[STATUS]` :5 proposed. `[SSOT]` :11 restates the budget sum (canonical: `context-loading.md:9`; also ADR-0012:18) |
| ADR-0007-project-local-promotion.md | 4 | n/a | 4 | `[STATUS]` :5 proposed. `[SSOT]` :9 "≥3 observations" |
| ADR-0008-single-agent-default.md | 4 | n/a | 4 | `[STATUS]` :5 proposed. `[SSOT]` :7 "≤15-line return contract" (R-AGT-02) |
| ADR-0009-change-classes.md | 4 | n/a | 4 | `[STATUS]` :5 proposed |
| ADR-0010-evidence-gated-maturity.md | 4 | n/a | 4 | `[STATUS]` :5 proposed |
| ADR-0011-kit-is-v0.md | 3 | n/a | 4 | `[STATUS]` :5 proposed. `[CONF]` :7 names a domain-specific reviewer that reveals project C's regulated domain; `agents-and-orchestration.md:26` sanitises the same agent as "domain-safety reviewer". `[SSOT]` :18 "~19k" contradicts the 13–21k copies |
| ADR-0012-plan-decisions.md | 2 | n/a | 4 | `[STATUS]` :5 "proposed" while every row is "accepted" or "owner-approved". `[STATUS]` :56 R3-D3 and :67 R4-D2 still say "proposed, needs the owner". OD-10 and OD-12 were answered yes (`roadmap/INDEX.md:126`; their texts are in `rules/core.md`), and no A-D row records it. `[STALE]` :14 R1-D3 "rules' one home is rules-seed.md": superseded by `rules/` (`c0-0.3-rule-pack.md`), with no note. `[STATUS]` :58 R3-D5 and :61 R3-D8 are still "accepted", though A-D1 and A-D3 supersede them (only R1-D10 to D12 show "refined by"). `[STALE]` :75-79 cite DG4-nn and CS4-nn IDs that resolve only in local-only Vault records |

### Designs

| Path | a | b | c | Findings |
|---|---|---|---|---|
| docs/designs/INDEX.md | 4 | n/a | 4 | `[SSOT]` :8 "34 % of sessions" (canonical: `research/use-case-scan.md:7`; also `code-review/README.md:5`). `[STATUS]` :7 "v0 … ships first": shipped (`phase-0-walking-skeleton.md:17`). :8-9 do not mention the `pr-review`, `pr-feedback` and `feature-development` v0 playbooks that now exist |
| docs/designs/bug-resolution/README.md | 3 | 5 | 4 | `[STALE]` :34 "Before the go-ahead (OD-10, proposed). Until the owner answers…": answered, in force. `[STALE]` :36 "rule IDs resolve through rules-seed.md until the bootstrap slice (0.4) imports `rules/`": done. `[STATUS]` :13 "§1 (v0) is what ships first": shipped. `[STALE]` :78 "The brief's 14 outputs map to these rows": the brief mapping was retired by A-D1. `[MECH]` 311 lines, over the 300-line L3 limit (`context-loading.md:19`; LC-03 warn). The process itself is exemplary: trigger, inputs, steps, deciders (G2.8, G5.4), DoD, outputs with locations, X1–X5 and loop limits |
| docs/designs/bug-resolution/evals.md | 4 | 3 | 4 | `[PROC]` §3 replay: no failure path (a case that cannot be set up; a baseline arm with no recorded session other than "graded once") |
| docs/designs/bug-resolution/gaps.md | 3 | n/a | 3 | `[STALE]` :3 "as of round 2" (rounds 3, 4 and the audit followed). `[STALE]` :26 B-GAP-14 is open on OD-4 and OD-10, but OD-10 is yes and OD-4 has its default. `[STALE]` :13 B-GAP-1 is resolved by "trace.md (requirements.md now lists them)", but those tables were cut (`trace.md:3`). `[STALE]` :14, :19, :21, :22 cite AG-08/13/14 and :28 cites EF-06/16/29: Vault-only round IDs. `[BLOAT]` 14 of 18 rows are resolved history |
| docs/designs/bug-resolution/trace.md | 4 | n/a | 4 | None that matters. The P-nn pattern IDs resolve only in the Vault history file, which :7 states |
| docs/designs/code-review/README.md | 3 | 3 | 4 | `[STATUS]` :5 "Candidate" with no mention of the v0 `playbooks/pr-review/` that exists (`phase-4-code-review.md:5`). `[STALE]` :18 "Phase 8 comparison" (archived). `[STALE]` :38 Core `references/host-<name>.md` does not exist (`eval-playbooks-v0.md:121`, F4). `[STALE]` G6.4 (:9) and S2.2 come from the cut draft. `[SSOT]` :44 the usage figures (52/24, 25/15) are also in `agents-and-orchestration.md:26`, `phase-4-code-review.md:3` and ADR-0011:7. `[SSOT]` :48 the CR-GAP-11 paragraph duplicates `gaps.md:25` and `use-case-scan.md:26` |
| docs/designs/code-review/gaps.md | 2 | n/a | 3 | `[STALE]` :3 "as of round 2". `[STATUS]` :25 CR-GAP-11 "open … no slice until then", but the v0 `playbooks/pr-feedback/` exists (`phase-4-code-review.md:5`; also flagged by `eval-playbooks-v0.md:178` PF-WF-08). `[STALE]` :21 cites "README §2 Triggers" (no Triggers section) and :20 cites "README §5" for EP-lens (it is §4); `c0-audit-6.md:25` acknowledged this and left it. `[STALE]` :16, :17, :19, :20 FV-01, CS-39 and AG-20 are Vault-only IDs. `[SSOT]` :25 duplicates `README.md:48` |
| docs/designs/feature-development/README.md | 3 | 3 | 4 | `[STATUS]` :5 "No v0 of its own" contradicts `phase-5-feature-development.md:5` (a v0 exists), as `eval-playbooks-v0.md:12` also notes. `[STALE]` G1.9, G3.4, G4.4 and S4.2 (:16-18, :37-47) come from the cut 258-line draft. `[SSOT]` :51 F-GAP-10 duplicates `gaps.md:25` and `use-case-scan.md:25`. `[SSOT]` :37 the "≈34 prompts in 16 of 30 sessions" figure (also `roadmap/INDEX.md:10`, `gates-and-evidence.md:36`, `bug-resolution/trace.md:12`) |
| docs/designs/feature-development/gaps.md | 3 | n/a | 3 | `[STALE]` :3 "as of round 2". `[STALE]` :19 F-GAP-3 cites "code-review README §5 (Design lens card)", but the design lens is §4, and S1.7 no longer exists. `[STALE]` :23 "README §2.4 (Slices)": §2 has no subsections. `[STALE]` **ID collision.** :21 and :24 cite RC-15 and RC-02 as review-round IDs, but `RC-02` is defined in `standards/playbook-authoring/branching-and-exceptions.md:43` as a rollback rule. `[STATUS]` :26 F-GAP-9 is open on OD-4, which has its default. `[MECH]` F-GAP-10 (:25) is listed before F-GAP-9 |

### Roadmap

| Path | a | b | c | Findings |
|---|---|---|---|---|
| docs/roadmap/INDEX.md | 2 | 4 | 3 | `[SSOT]` :7, :29, :72 and :105 repeat "≈ 6.4 h of slices, ≈ 8.5 h with reviews" four times, although :7 names the Phase 0 order line as canonical; ADR-0012:39 and :74 keep 5.7 h and 5.9 h without a note. `[SSOT]` :11 and :93 the 13–21k baseline; :93 S1 restates the budget sum. `[STALE]` :24 "plan … in this planning folder until 0.1b imports it" (done). `[STATUS]` :141 and :143: the OD-10 and OD-12 rows still say "None … until 'OD-10: yes'", contradicting :126 (answered yes); the :133 OD-2 row says "Approve…", but OD-2 is decided. `[STALE]` :3 lists R1–R4-Dn but not A-Dn. `[BLOAT]` :51 a "Changed 2026-11-06" narration of how the totals moved |
| docs/roadmap/phase-0-walking-skeleton.md | 3 | 4 | 2 | `[STALE]` :5 "the plan lives … in this planning folder until 0.1b imports the folder into Core" (done). `[STALE]` :21 "Until 0.4 lands … R-SCOPE-01 changes only on the owner's yes to OD-10" (both happened, :17). `[STALE]` :28 0.6a "resolves rule IDs through rules-seed.md until 0.4 imports rules/". `[BLOAT]` :25-38: 11 of 14 slices are done, but each row still holds a 150-600-word build spec that no reader acts on; the slice log in `plan.md` is the record. Score c=2 for that reason |
| docs/roadmap/phase-1-foundations.md | 3 | 4 | 3 | `[STALE]` :19 1.11 "until then a replay stops at the scope line, so slice 3.15a adds a two-turn mode" (OD-10 is yes). `[BLOAT]` :12 a parenthetical history aside about the site |
| docs/roadmap/phase-2-knowledge-layer.md | 3 | 4 | 4 | `[STALE]` :19 2.10 "triggers T1 and T2, whose thresholds live in knowledge-lifecycle §6": §6 defines T1 only, so T2 has no threshold anywhere in Core |
| docs/roadmap/phase-3-bug-resolution.md | 3 | 4 | 3 | `[STALE]` :25 3.15a "Until OD-10 is yes, a run stops at the scope line, so this slice first adds a two-turn mode" (answered). `[STALE]` :5 and :28 "milestone 9.1" (archived plan). `[STALE]` :25 PB-LL-01 is defined nowhere in Core. `[BLOAT]` :9 "Moved out of the MVP" narration |
| docs/roadmap/phase-4-code-review.md | 3 | 4 | 3 | `[SSOT]` :3 "52 dispatches in 24 sessions". `[STALE]` :7 and :20 "milestone 9.2" (archived) |
| docs/roadmap/phase-5-feature-development.md | 4 | 4 | 4 | `[BLOAT]` :9 a "Moved (R2-D1)" narration. Its :5 is correct and contradicts the design README |
| docs/roadmap/phase-6-consolidation.md | 4 | 4 | 4 | None |
| docs/roadmap/phase-9-operate.md | 4 | 2 | 4 | `[PROC]` :5-10 the weekly triage and the monthly review are listed, not ordered steps. They have no done condition, no output location (where triage decisions are recorded) and no failure path (a skipped or overrun week) |
| docs/roadmap/rules-seed.md | 4 | n/a | 4 | `[STALE]` :12 the heading "Override class (proposed, approved with OD-2)" contradicts itself (kept for its anchor). The pointer design is correct |

### Standards

| Path | a | b | c | Findings |
|---|---|---|---|---|
| docs/standards/INDEX.md | 4 | n/a | 4 | `[MECH]` no "Load this when" line (:3 starts "Standards are change class C0"). :3 says each standard opens with "v0 — enforced now", but `skill-authoring/README.md:5` writes "v0: enforced now" |
| docs/standards/skill-authoring/README.md | 4 | 4 | 5 | `[PROC]` :15-20 the gate does not say who runs and judges the baseline cases, or who records `eos-origin` |
| docs/standards/playbook-authoring/README.md | 4 | 3 | 4 | `[MECH]` sections numbered 1, 3, 6 (gaps left by the cuts) |
| docs/standards/playbook-authoring/writing-steps.md | 5 | n/a | 4 | None. The SW-nn IDs are defined inline at :17, :23 and :47 |
| docs/standards/playbook-authoring/gates-and-evidence.md | 3 | 4 | 5 | `[STALE]` :47 G-SCOPE "but only after the owner's yes on OD-10" (answered). `[SSOT]` :36 GT-04 copies the "34 plan-and-validate prompts in 16 sessions" figure |
| docs/standards/playbook-authoring/branching-and-exceptions.md | 4 | 5 | 5 | `[MECH]` sections numbered 1, 4, 5, 8, 9, 10. `[STALE]` :43 RC-02 collides with the `RC-02` cited in `feature-development/gaps.md:24` |
| docs/standards/playbook-authoring/definition-of-done.md | 4 | 4 | 4 | `[BLOAT]` :3 history note (41-item checklist cut). `[MECH]` sections start at §2 |
| docs/standards/evaluation.md | 4 | 4 | 4 | `[SSOT]` :35 "Retire after 30 days" (also `governance.md:52`, `field-metrics-and-reviews.md:48`). `[MECH]` only §5 is numbered |
| docs/standards/evaluation/eval-types.md | 4 | n/a | 4 | `[MECH]` sections numbered 1, then 7 |
| docs/standards/evaluation/formats-and-runner.md | 2 | 5 | 3 | `[STALE]` :60, :81, :92, :111 and :112 keep the Codex, Cursor, Gemini, Copilot and OpenCode rows and flags, though multi-harness work was archived. `[STALE]` :86 "while that gate is the scope yes of today's R-SCOPE-01 (OD-10)" (answered). `[BLOAT]` :129 generic cost levers. `[BLOAT]` :131-143 the kit-asset migration table is history and plan, not format. The 7-step trial procedure is complete |
| docs/standards/evaluation/field-metrics-and-reviews.md | 4 | 5 | 4 | `[SSOT]` :48 30-day retirement (see `evaluation.md:35`). `[MECH]` sections numbered 1, 2, 4, 6 |
| docs/standards/knowledge-entry.md | 3 | 4 | 4 | `[STALE]` :78 "feeds the site" (archived). `[STALE]` :77 "trigger T2 stays closed": T2 is undefined. `[BLOAT]` :5 design sources (public tools). The `file.md` placeholder at :74 is the only link the script flagged |

### Changes (Phase 0 records)

| Path | a | b | c | Findings |
|---|---|---|---|---|
| changes/001-phase-0/plan.md | 3 | 4 | 4 | `[CONF]` :142 publishes the three canary probe answers, while `0.4-proposal.md:49` says "each token exists only on line 1 of its file"; a session that has read this file can pass the probe without the import. `[STALE]` :17, :63 RD4-12, M3, M5, N1 and N2 are Vault-only IDs |
| changes/001-phase-0/audit.md | 2 | n/a | 3 | `[STATUS]` :3 "proposal for the owner. Nothing was deleted or edited": all 8 notes were applied (`plan.md:100`). `[STALE]` :42 "Nothing has been written to skills/ or playbooks/ yet". `[STATUS]` :232-234 the two owner questions have no recorded answer (`plan.md:149` implies "wait"). `[STALE]` :174 and :194 cite VW-14/15 (Vault-only) |
| changes/001-phase-0/c0-0.0-boundary.md | 4 | n/a | 3 | None. Its figures were superseded later, which is normal for a dated record |
| changes/001-phase-0/c0-0.1b-move.md | 2 | n/a | 3 | `[STATUS]` :3 "Status: for the owner's approval … Nothing is committed", but 0.1b is done (`plan.md:110`, Core commit c04c103). `[MECH]` no inbound mention from any doc |
| changes/001-phase-0/c0-0.3-rule-pack.md | 4 | n/a | 4 | None |
| changes/001-phase-0/c0-audit-1-3.md | 3 | n/a | 3 | `[LANG]` :3 the owner's approval is quoted in Portuguese. A verbatim quote is defensible (ES-04), but the language check needs a quoted-text allowance or a translation |
| changes/001-phase-0/c0-audit-4.md | 4 | n/a | 3 | `[MECH]` no inbound mention by file name (only the range in `ADR-0012.md:82`) |
| changes/001-phase-0/c0-audit-5.md | 4 | n/a | 3 | `[MECH]` as above |
| changes/001-phase-0/c0-audit-6.md | 4 | n/a | 3 | `[MECH]` as above. :25 records known-stale § references in the gaps files and leaves them; they are still stale |
| changes/001-phase-0/c0-audit-7.md | 4 | n/a | 3 | None |
| changes/001-phase-0/c0-audit-8.md | 4 | n/a | 3 | None. Its "only Claude Code" decision was not carried into overview, ssot, governance, agents, stores-and-layout or formats-and-runner (see X3) |
| changes/001-phase-0/eval-playbooks-v0.md | 4 | 4 | 5 | `[STATUS]` the fix plan D1–D9 (:198-214) has no owner decision or status line. `[STALE]` the SKILL.md line references (all of §2) will go stale with the playbook rewrite in progress. `[MECH]` no inbound mention |
| changes/001-phase-0/0.1c-proposal.md | 2 | 5 | 3 | `[STATUS]` :1 and :3 "proposal, nothing applied … the real Vault is untouched", but it was installed (`plan.md:104`, Vault d62849f). `[MECH]` no inbound mention |
| changes/001-phase-0/0.4-proposal.md | 1 | 5 | 3 | `[STATUS]` :1 and :3 "not applied", but it was applied (`plan.md:105-109`). `[CONF]` :87 and :90 carry the owner's OS user name inside absolute home-folder paths; `plan.md` D13 and F14 treat that name as data to keep out of Core. `[MECH]` no inbound mention |
| changes/001-phase-0/0.6a-settings-proposal.md | 2 | 5 | 3 | `[STATUS]` :1 and :3 "NOT applied", but it was applied (`plan.md:98`). `[STALE]` :25 the allow rule reads `docs/roadmap/rules-seed.md`, which is now a pointer. `[MECH]` no inbound mention |
| changes/001-phase-0/0.7-proposal.md | 1 | 5 | 3 | `[STATUS]` :1 and :3 "NOT applied", but it was applied (`plan.md:111-116`). `[CONF]` :33, :53 and :61 name a personal skill whose name embeds a client project's workspace or product name, while the same table sanitises a team server as `<TEAM server 1>` (:85). `[CONF]` :44 a third-party plugin author's handle (low). `[MECH]` no inbound mention |

## 2. Counts

**Findings per check** (tag occurrences in §1):

| Check | Tags | Findings |
|---|---|---|
| 1. Rule compliance | `[SSOT]` | 32 |
| | `[STALE]` | 67 |
| | `[CONF]` | 6 |
| | `[LANG]` | 1 |
| | `[GEN]` | 0 |
| 2. Process clarity | `[PROC]` | 13 |
| 3. Bloat | `[BLOAT]` | 12 |
| 4. Status | `[STATUS]` | 30 (12 of them are the ADR "proposed" lines) |
| Mechanical contract | `[MECH]` | 21 |

Each tag counts one cell entry; an entry may cite several lines.

**Score distribution, (a) rule compliance:**

| Score | Documents |
|---|---|
| 1 | 2 (`0.4-proposal`, `0.7-proposal`) |
| 2 | 12 |
| 3 | 26 |
| 4 | 34 |
| 5 | 4 |

**(b) Process clarity:** 37 documents define a process. 8 score 5 (bug README, branching, formats-and-runner, field-metrics, and the 0.1c/0.4/0.6a/0.7 proposals as install procedures), 17 score 4, 9 score 3, and 3 score 2 (ssot §5, project-isolation, phase-9).

**Worst five:**
1. `docs/architecture/governance.md`: its C0 path list misses `docs/decisions/` (a safety-net scope error for the 1.9 guard), it contradicts practice on where change notes live, it restates R-DEL-06, and it keeps Codex text.
2. `docs/architecture/stores-and-layout.md`: six stale paths and claims (`decisions/` at the root, `AGENTS.md`, `tools/eos/`, `~/.codex`, the OD-12 conditional, "untracked until 0.1b"), and a target layout that is not labelled as one.
3. `docs/decisions/ADR-0012-plan-decisions.md`: the canonical decision log says "proposed", keeps R3-D3 and R4-D2 open after OD-10 and OD-12 were answered yes, does not supersede R1-D3, and cites Vault-only IDs.
4. `docs/roadmap/INDEX.md`: the OD-10 and OD-12 rows contradict its own answer line; the first-field-run figure is copied 4 times (6 with phase-0) and disagrees with ADR-0012.
5. `changes/001-phase-0/0.7-proposal.md` (with `0.4-proposal.md` close behind): it says "NOT applied" after it was applied, and it carries a client-bearing skill name (0.4: the owner's OS user name). Both passed the commit hooks, which shows that the term check misses unregistered identifiers.

## 3. Cross-cutting findings

| # | Finding | Evidence | Root cause | Fix (for the owner to choose) |
|---|---|---|---|---|
| X1 | Records and decisions do not change state after execution | 4 proposals say "not applied"; c0-0.1b says "for approval"; audit says "proposal"; all 12 ADRs say "proposed"; ADR-0012 R3-D3 and R4-D2 are open; the OD-10, OD-12 and OD-2 rows; design status lines; gaps "as of round 2" | No status field, and no close-out step that updates a record when its gate passes | A `Status:` line convention (proposed · applied <date> <commit> · superseded by <id>), plus the close-out step of each slice, plus mechanical check M-16 |
| X2 | OD-10 and OD-12 conditionals survive the decision | bug README :34, :36; gates-and-evidence :47; formats-and-runner :86; phase-1 :19; phase-3 :25; phase-0 :21; roadmap/INDEX :141, :143; security :34; stores :29; ADR-0012 :56, :67 | The decision landed in `rules/core.md` and the OD answer line, but nobody grepped for "until OD-n" | M-15 (stale-conditional detector) |
| X3 | Multi-harness remnants after c0-audit-8 ("only Claude Code") | overview :6, :11; ssot :22; governance :58; agents :46; stores :156; formats-and-runner :60, :81, :92, :111-112 | The note trimmed adapters.md only | M-21 (harness-name scan outside archive and ADR context) |
| X4 | Numeric facts copied instead of linked | Budgets 6,000/1,200/2,500/800/1,500 in about 12 places; the 13–21k baseline in 5 (plus ADR-0011's "~19k"); "6.4 h" in 6 (ADR-0012 says 5.7 and 5.9); "52 in 24" in 4; "34 %" in 3; "28 prompts in 6" in 4; "34 prompts in 16" in 4; "30 days to retire" in 4; "≥3" in 4 | LC-08 (≥ 40-word passages) cannot see a one-number copy; the S2 criterion "no rule stated in two canonical places" is not measurable for facts | A small facts registry (fact id → canonical file → value), with M-14 failing a value outside its canonical file unless the same line links there |
| X5 | Cited IDs that Core cannot resolve | Round IDs AG-, EF-, DG4-, CS4-, RD4-, VW-, FV-, CS-, M-n, N-n live only in local-only Vault records; PB-LL-01 and PB-LL-05 are defined nowhere; T2–T5 are cited but not defined; RC-02 is defined twice with two meanings | Cut and archive notes moved the definitions out but left the citations | M-05 (ID resolution, with an explicit Vault-only prefix list) and M-06 (glossary covers prefixes) |
| X6 | Path drift that affects a safety net | `decisions/**` (governance :17, stores :65, :150) against the real `docs/decisions/`; `tools/eos/`; `AGENTS.md` | The target layout was written before the repository existed and was never reconciled | M-03 (repo paths exist or are labelled target or Vault); fix governance :17 before slice 1.9 builds the guard |
| X7 | Change records unreachable | 10 of the 16 files in `changes/001-phase-0/` are named by no doc; docs/INDEX reaches only plan and audit | `plan.md` has a slice log but no file list | M-17: `plan.md` lists every note and proposal with its status |
| X8 | Section numbering and § references broke during cuts | 6 standards files have gapped numbering; the gaps files cite moved sections (c0-audit-6 :25 knew and deferred) | Cuts kept anchors on purpose, but the § text references were not rechecked | M-18 |
| X9 | The confidentiality check has blind spots | The owner's OS user name (0.4-proposal :87, :90); a client-bearing personal skill name (0.7-proposal :33, :53, :61); a domain hint (ADR-0011 :7); a public figure (requirements :50). All passed the Core pre-commit | `term-check.mjs` checks only registered client terms; the personal-terms list of Publishing Core check 1 does not exist | M-10 (a personal-terms list plus installed skill and agent names checked against the registered terms) |
| X10 | Process documents miss the reject and failure branch at owner decision points | governance change flow; promotion §4; session scan §7; phase-9 triage; Publishing Core; per-client split | The happy path is written; the "owner says no" path is not | J-01 element 7 |
| X11 | One protocol, two texts | `context-loading.md` §3 and `rules/bootstrap.md` "Loading" | The bootstrap was written by hand in 0.4; §3's heading claims it is part of the bootstrap | Make one canonical (the bootstrap), and have §3 link to it |
| X12 | Out of scope, reported only | R-DEL-06 (`rules/delivery.md`) says "Its commit updates the PRD row", but Core has no PRD. The kit-era wording is a dangling reference inside a rule | — | The owner decides (C0, today vs proposed) |

## 4. Checklist for the doc-audit playbook

The run order is:
1. All MECHANICAL checks over the scope, in one scripted pass, writing a findings file.
2. JUDGMENT checks only on (a) the files the mechanical pass flagged and (b) the files the classifier marks as defining a process.
3. A report with the per-document table and scores, as in §1 and §2.

Scope default: tracked `*.md` under `docs/` (archive excluded) and `changes/<current>/`. Vault documents run the same checks, with `lc23.mjs` added.

### 4.1 MECHANICAL (a script decides)

"Tool today" means a file under `C:/Projects/engineering-os/tools/` that already does it. Partial means a library or measure exists but not the check.

| ID | Check | Exact pass condition | Tool today |
|---|---|---|---|
| M-01 | Relative links resolve | Every `[text](target)` whose target is not `http(s):` or `mailto:` resolves to an existing file relative to the document. Allowlist: example placeholders inside code or template lines, listed by `file:line` | **Missing.** LC-05 is planned for `eos lint` (slice 1.3); the c0-0.1b check script was not committed |
| M-02 | Anchors resolve | Every `#fragment` equals a GitHub slug of a heading in the target (lowercase; punctuation except `-` and `_` removed; spaces become `-`; `-n` suffix for repeats) or an explicit `<a id>` | **Missing** |
| M-03 | Repository paths exist | Every backticked token that starts with a Core top folder (`rules/`, `tools/`, `docs/`, `playbooks/`, `changes/`, `evals/`, `hooks/`) or names a Core root file exists. Otherwise the same line carries "target", "planned", "Vault" or the slice that builds it | **Missing** |
| M-04 | Rule IDs exist | Every `R-[A-Z]+-\d\d` in the scope appears as `^ID:` in `rules/core.md` or `rules/delivery.md` | **Missing** as a doc check. `tools/rules/map-check.mjs` reads rule IDs, but only to map global-instruction lines (partial, reusable) |
| M-05 | Cited IDs resolve, no collisions | Each cited ID has exactly one definition in Core. ADR-nnnn: the file exists. OD-n: a row in `roadmap/INDEX.md`. LC-nn: a row in `eval-types.md` §1. LL-nn: a row in `context-loading.md` §7. R1–R4-Dn and A-Dn: rows in ADR-0012. B-, CR- and F-GAP-n: rows in gaps.md. GT, GP, GE, EV, CL, H, SW, BR, RS, RC, ES, HO and X-: defined in the standards. T-n: in `knowledge-lifecycle.md` §6. Prefixes on a declared Vault-only list must be written as "Vault <path> <ID>". Pass: zero unresolved and zero IDs defined twice with different text | **Missing** |
| M-06 | Glossary covers ID prefixes | Every prefix matched by `\b[A-Z][A-Z0-9]*(-[A-Z]+)*-\d+` in the scope (minus the Vault-only list) appears in a `glossary.md` row | **Missing** |
| M-07 | Header contract | In each `docs/**/*.md`, one of the first 5 lines is a `>` line that starts with "Load this when", "Load when", "Load a", "Load the" or "Read one line". `changes/` is exempt | **Missing** |
| M-08 | Language | Zero lines with Portuguese function words (`não, você, para o, isso, também, siga, faça…`, kept as a word list) or with `[ãõçáéíóúâêô]` outside a line marked as a verbatim owner quote (`> owner:` or `"…" (owner)`) | **Missing** |
| M-09 | Registered client terms | Zero hits of the derived term list (word pass plus the substring pass for terms ≥ 6 chars) in tracked files | **Exists:** `tools/hooks/term-check.mjs` with `tools/lib/terms.mjs`, fed by `tools/terms-derive.mjs`, run by `hooks/pre-commit`. For the Vault: `tools/vault/lc23.mjs` |
| M-10 | Personal and unregistered identifiers | Zero hits in Core of: a personal-terms list (owner names, OS user name, e-mail, employer); absolute home-folder paths (`[A-Z]:/Users/<name>`, `/home/<name>`); installed skill and agent names that contain a registered term or a project workspace name; third-party people names and handles outside an allowlist | **Missing.** The personal-terms list is named in Publishing Core check 1 and not built |
| M-11 | Secrets | gitleaks reports zero findings on the scope | **Exists:** `hooks/pre-commit` (gitleaks) with `.gitleaks.toml` |
| M-12 | Size | `docs/` files read at L3 or L4: ≤ 300 lines (warn above). Knowledge entries: ≤ 150 lines. Each file's chars/4 is reported, and an INDEX row's file over 3k tokens warns | **Missing** as a check. `tools/baseline/baseline.mjs` has the chars/4 estimator (partial, reusable) |
| M-13 | Duplicate sentences | No normalised sentence of ≥ 60 chars (links, backticks and table pipes stripped) appears in two files, unless one occurrence is a ≤ 1-line quote that links the other (ssot §2). Table header rows are excluded | **Missing.** LC-08, planned for 1.12, covers ≥ 40-word passages only |
| M-14 | Duplicate facts | For each entry of a facts registry (id, canonical file, value pattern such as `6,000`, `1,200`, `≤ 15 rules`, `13–21k`, `6.4 h`), the value appears outside its canonical file only on a line that links the canonical file. Pass: zero unlinked copies | **Missing** (it also needs the registry file) |
| M-15 | Stale conditionals | Zero matches of conditional phrases ("until OD-n", "OD-n, proposed", "not applied", "nothing applied", "for the owner's approval", "until slice X.Y", "in this planning folder") whose referent is recorded as decided or done. Decided ODs come from the roadmap/INDEX answer line; done slices from the Phase 0 Status line or the plan's slice log | **Missing** |
| M-16 | Status consistency | Each ADR has `Status:` in {proposed, accepted, superseded…}. An ADR (or an ADR-0012 row) cited as decided elsewhere is not "proposed". Each change note's status agrees with the plan's slice log. A design's status agrees with the existence of `playbooks/<name>/`. Pass: zero contradictions | **Missing** (best made trivial by a `Status:` line or frontmatter key, see M-20) |
| M-17 | Index coverage and orphans | Every `.md` is linked from its folder `INDEX.md` or its parent router (`changes/<n>/`: from `plan.md`). Every INDEX row resolves. Pass: zero orphans and zero dead rows | **Missing** |
| M-18 | Numbering and § references | Numbered `##` headings in a file are consecutive (or none are numbered). Every "<file> §n" reference resolves to a numbered heading n in that file | **Missing** |
| M-19 | Generated files untouched | Each file with a `GENERATED by eos` header (or `metadata.eos-source-sha256`) has a body hash equal to the recorded one | **Missing.** LC-10 is planned for `eos doctor` (1.5). Nothing under audit is generated today, so it passes trivially |
| M-20 | Frontmatter keys | If a document has frontmatter, it parses as the YAML subset and holds only allowed keys (proposed: `status`, `load_when`, `owner`, `review_by`). Required keys are present for knowledge entries (LC-09) | **Partial:** `tools/lib/yaml-subset.mjs` parses; no key check for docs |
| M-21 | Archived concepts | Zero mentions of archived scope (Codex, Cursor, Gemini CLI, Copilot, OpenCode, "site", `coverage.md`, milestone 9.n, Phase 7 or 8 as live) outside `docs/archive/`, ADR context lines and lines that say "archived" or "on trigger" | **Missing** |
| M-22 | Line references in records | Every `file:line` or `file:a-b` cited in `changes/` points inside the current length of that file. Otherwise the record names the commit it refers to | **Missing** |

**Totals.** 22 mechanical checks. 2 have a working tool (M-09, M-11). 20 are missing a tool, and 3 of those have reusable parts (M-04 map-check, M-12 baseline estimator, M-20 yaml-subset). A single `tools/docs/doc-audit.mjs`, offline with tests, could host M-01 to M-08, M-12 to M-18, M-21 and M-22. The prototype `scratchpad/check.mjs` already does M-01, M-02, M-04, M-07, M-12 and a first M-13.

### 4.2 JUDGMENT (a model decides)

| ID | Check | Exact pass condition |
|---|---|---|
| J-01 | Process completeness | For every document whose classifier says "defines a process" (an ordered procedure, a gate or a cadence), all 7 elements are present and locatable by `file:line`: trigger; inputs with their source; ordered steps; the decider named at each decision point; a done condition as a checkable predicate; outputs with their location; and a failure, reject or exit path for each decision point. Pass: 7 of 7, or an element marked "n/a" with a reason |
| J-02 | Decider correctness | Every step that changes a rule, standard or safety net, takes an outward action, or edits a repository names the owner as decider and cites R-DEL-06 / R-SAFE-01 / R-OUT-01 / R-SCOPE-01 by ID. Pass: zero decision points of those kinds without an owner gate |
| J-03 | Bloat: generic teaching | Each section answers "what would a capable model do wrong for this owner without it?" with an owner-specific answer (a measured fact, a format we lint, a decision, a project difference). Pass: zero sections whose only content is general practice (how to write a good skill, test, commit, eval, semver) |
| J-04 | Bloat: history narration | Text that only tells how a document or figure changed ("Changed <date>", "was cut", "moved out", "as of round n") and that no step reads is absent from `docs/`, apart from one-line status or supersession notes. Pass: zero narrative paragraphs; done-slice build specs are collapsed to a pointer to the slice log |
| J-05 | Why present | The document answers the one question its INDEX row and load line state, and a reader with that question would need it. Pass: yes, or the verdict is merge, archive or cut, with the target |
| J-06 | Paraphrased duplication | No sentence restates a rule's content or a canonical fact in other words (M-13 and M-14 miss these). Pass: each restatement is replaced by the rule ID or a link, or justified as a one-line citation |
| J-07 | Status truth | Each status, decision or "proposed/applied" claim matches the evidence (the slice log, commits named in the plan, the existence of `rules/` and `playbooks/`). M-15 and M-16 supply the candidates and the model confirms. Pass: zero confirmed contradictions |
| J-08 | Cross-document contradiction | No two documents state incompatible facts about the same thing (where change notes live; whether a v0 exists; which harnesses are live). Pass: zero, each with both `file:line` |
| J-09 | Indirect confidentiality | No domain hint, product or workspace name, plugin-author handle or public-figure name in Core reveals or ties to a client, unless the owner has allowlisted it. Pass: zero unallowlisted |
| J-10 | Cold-read executability | A reader with only the document and the files it links could run the procedure without inventing a location, a command or a stop rule (the lens of `eval-playbooks-v0.md` §1). Pass: no step that needs an unwritten decision |
| J-11 | Right type and home | The content matches its type under the taxonomy decision tree (a rule sentence in an architecture document, a process in a reference, a project fact in Core). Pass: zero misplaced blocks |

**Scoring rule for the report:**
- (a) = 5 minus the number of rule-compliance finding kinds present, with a floor of 1. A High (safety-net scope, client or user identifier) caps (a) at 2.
- (b) = the number of J-01 elements present, mapped 7→5, 6→4, 5→3, 4→2, ≤3→1.
- (c) from J-03 and J-04: 5 when no bloat, minus one per bloat block, with a floor of 1.

## 5. Gaps of this audit

- The rules files themselves (`rules/*.md`) and `README.md` were not audited; X12 was only noted.
- The anchor slugger in the prototype is an approximation of GitHub's. One false positive was fixed by hand, so other anchor results are probable, not confirmed.
- The Vault-only IDs and the Vault research files were not opened (another project's store, not requested), so they are reported as unresolvable from Core, not as wrong.
- The tool status is based on file names only (Glob); no tool code was read, as instructed.
