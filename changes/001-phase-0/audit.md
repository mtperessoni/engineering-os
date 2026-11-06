# Audit of the plan documents: what to keep, shrink, cut, merge or archive

**Date:** 2026-11-06 · **Scope:** every file under `docs/`, plus `README.md` and `site/index.html` (132 files, 13,648 lines) · **Status:** proposal for the owner. Nothing was deleted or edited.

**The owner's test.** Keep what encodes our use cases, processes, decisions, project facts and measured evidence. Cut or shrink what teaches a model something it already knows: how to write a good skill, generic anti-patterns, generic evaluation theory, summaries of public tools. Merge duplicates. Archive history.

**What the work really is** ([use-case-scan](../../docs/research/use-case-scan.md), A, 30 days, 106 sessions):

| Kind | Sessions | Active hours | Median tokens |
|---|---|---|---|
| Teammates' PR review | 36 | 6.2 | 0.7M |
| Feature | 23 | 46.7 | 16.4M |
| Bug | 22 | 29.5 | 14.1M |
| Feedback on the owner's own PRs | 12 | 15.3 | 6.4M |
| Security | 2 | 2.1 | 10.7M |

Every document was judged against this table.

## Result in one paragraph
About a third of the text is ours: the Phase 0 roadmap, the rules seed, the bug v0 design, the store and boundary rules, the evidence files and the ADRs. The rest falls into three groups:
- **Generic authoring and evaluation theory.** The skill and playbook standards and most of the evaluation standard (≈ 4,000 lines) teach a model how to write skills, steps and evals.
- **History.** The four evaluation rounds (3,522 lines).
- **Summaries of public tools.** Five research files (981 lines).

Applying the verdicts takes the reading set from **13,648 to about 4,180 lines (−69 %)**. No Phase 0 slice loses an input. Phase 1 loses one deliverable (generating the site and the coverage table). Several *candidate* lint rows lose their citation IDs and keep their check in words.

| Verdict | Files | Lines today |
|---|---|---|
| keep | 45 | 2,790 |
| shrink | 27 | 3,265 → ≈ 1,390 |
| merge | 6 | 645 → 0 (≈ 30 lines land in the target files) |
| cut | 11 | 1,406 |
| archive | 14 + the 29 evaluation-round files | 2,020 + 3,522 |

## Where the skills live (the owner's question)
Skills are not in the Vault. By [stores-and-layout](../../docs/architecture/stores-and-layout.md):
- **Core:** the canonical copies of skills and playbooks, in `skills/<name>/` and `playbooks/<name>/` (this repository).
- **Harness:** `eos sync` (until then the 0.6a copy script) installs copies into `~/.claude/skills/<name>/`. Those copies are generated, never edited.
- **Vault:** only a personal skill for one project goes there, in `projects/<id>/skills/` (rare). Project method deltas go to `projects/<id>/extensions/`.
- **Team repositories** keep their own skills, for example `.claude/skills/`.

Nothing has been written to `skills/` or `playbooks/` yet. Bug v0 is slice 0.6a.

## File-by-file verdicts
"Depends on it" names the roadmap slices and lint checks that read the file, and what happens to them: **same** (unaffected), **shrinks**, **vanishes**, or **pointer** (a one-line link replaces the content).

### Router, front door, site
| File | Lines | Verdict | Reason | Depends on it |
|---|---|---|---|---|
| README.md | 50 | shrink → 35 | The status paragraph retells the four evaluation rounds (history). Keep the next step, cost, stop points and "In sixty seconds" | Owner entry point: same |
| docs/INDEX.md | 56 | shrink → 35 | The router is ours. The REQ-D1 table about "19 proposed documents" maps the brief's document list (plan-phase history). Drop the rows of archived files | README: same |
| site/index.html | 516 | archive (dated snapshot) | Hand-maintained copy of the roadmap figures, the taxonomy tree, loading stages and decisions. The 0.0 change note had to edit it alongside README, glossary and roadmap for a single change of figures. It met REQ-S4 once | Slice 1.4 "generates the site's data blocks": **vanishes** (−≈ 20 min). README "read in this order" step 2: pointer |

### Architecture (ours; C0)
| File | Lines | Verdict | Reason | Depends on it |
|---|---|---|---|---|
| architecture/INDEX.md | 18 | keep | Router | — |
| architecture/overview.md | 58 | keep | The one-page idea, with measured baselines | — |
| architecture/stores-and-layout.md | 173 | keep | Store split, Vault boundary rules 1–5, layouts, CLI list. 0.1a and 0.1c build exactly this | 0.1a, 0.1c, 0.1b, LC-23: same |
| architecture/ssot.md | 70 | keep | Generated-file header, precedence, derived artifacts. Our mechanics | LC-08, LC-10, 1.5: same |
| architecture/governance.md | 52 | keep (+≈ 10 merged) | C0–C3 and the today-vs-proposed flow are the owner's own rules. Receives the change-note format from playbook review-checklist §5 | 1.9, R-DEL-06: same |
| architecture/security-and-privacy.md | 39 | keep | Data classes and redaction at capture, specific to A/B/C | 0.6a (F11), 1.11: same |
| architecture/agents-and-orchestration.md | 62 | keep | Roster from measured agent use (52 dispatches in 24 sessions); no orchestrator, with the history's reason | ADR-0008, 4.2a: same |
| architecture/context-loading.md | 112 | shrink → 90 | Tiers, budgets, retrieval protocol and the LL suite are ours. Drop the "seven stages" table, which restates the tiers, and the brief's "selection criteria" table | S1, S8, 1.8, 1.13, 2.10, 3.15a: same |
| architecture/knowledge-lifecycle.md | 94 | shrink → 80 | Learning gate, promotion and session scan (§7) are ours. §6 lists five upgrade triggers T1–T5 from public tools, with no measured need. Keep T1 (the 2.10 signal) and one line saying the others wait for evidence | 2.11a/b, R-LEARN-01, 6.4a: same. T2–T5: vanish (no slice builds them) |
| architecture/principles.md | 70 | shrink → 40 | Keep the ten rule lines. Their "Why" and "Shows up as" lines restate the ADRs, and the objectives→principles table is brief coverage | ADRs cite P-n: same |
| architecture/project-isolation.md | 107 | shrink → 85 | Registry, operational maps and the variance model are ours. §4 "ten questions" re-answers the brief's questions from §1–§3 | 0.5a/b, 1.8, LC-22, OD-2: same |
| architecture/taxonomy.md | 132 | shrink → 70 | Keep the decision tree, the store choice, locations, versioning and the ≤ 15-rule budget. Drop "Review of the proposed categories" (ADR-0003 holds it) and the generic "Definition / Use when" rows | Archived site tree. Standards' links to type cards: pointer |
| architecture/adapters.md | 46 | shrink → 30 | Only Claude Code is in use. Keep its column and ADP-02…08. The Codex, Cursor, Gemini, Copilot and OpenCode columns move into the archived Phase 8 file | 1.6, 1.7, 0.1c (ADP-08), 2.7 (ADP-07): same. Phase 8: pointer |

### Brief and decisions
| File | Lines | Verdict | Reason | Depends on it |
|---|---|---|---|---|
| brief/requirements.md | 140 | keep (frozen) | The owner's own ask, with REQ-S10 and the INF items (OD-1). It is also why the generic standards exist (REQ-SK1–6, REQ-PB1–10, REQ-E*); the owner can retire those REQ rows with this audit | OD-1, trace files: shrinks with them |
| brief/coverage.md | 45 | archive | Maps REQ IDs to documents for the plan phase. Once the plan is executed, the roadmap's acceptance items are the contract | 1.4 "generates coverage.md": **vanishes** |
| decisions/INDEX.md | 18 | keep | — | — |
| ADR-0001 … ADR-0011 (11 files, 13–23 lines each) | 179 | keep | Short records of our own decisions. Research links become pointers to the archive | — |
| decisions/ADR-0012-plan-decisions.md | 81 | keep | The canonical R1–R4 decisions, cited everywhere. Its context line points to the archived evaluation rounds | Whole roadmap: same |
| glossary.md | 55 | shrink → 45 | Needed to decode the IDs. Drop the prefixes that leave with the standards (IW, DS, NM, PD, SK-DOD, most PB-DOD, AP) | — |

### Research
| File | Lines | Verdict | Reason | Depends on it |
|---|---|---|---|---|
| research/INDEX.md | 14 | shrink → 8 | Three files remain | — |
| research/use-case-scan.md | 65 | keep | The best document in the set: counts, cost per kind, gaps. It should drive the order (see weaknesses) | 0.2, 0.6a, CR-GAP-11, F-GAP-10: same |
| research/historical-pattern-analysis.md | 357 | keep (moves to the Vault in 0.1b) | Our measured evidence and backlog. Names clients, so it is Vault-bound | "Why this order", 0.5a, payback: same |
| research/current-kit-inventory.md | 286 | keep (moves to the Vault in 0.1b) | Our baseline (13–21k first-turn tokens) and the inventory of retirement candidates | 0.2, 6.2a/b, ADR-0011: same |
| research/agent-skills-and-harnesses.md | 188 | archive | Summary of the Agent Skills spec and six harnesses. The facts we use are already in adapters.md (paths, 1,536-character truncation, `@` imports) | LC-01 cites "A2, A5": pointer to the spec URL. ADR-0004/0005: pointer |
| research/context-engineering-and-orchestration.md | 165 | archive | Public context-engineering advice a model already knows | context-loading, agents-and-orchestration, ADR-0008: pointer |
| research/evaluation-practices.md | 186 | archive | Public eval theory (pass^k, graders, A/B) | evaluation.md, ADR-0010: pointer |
| research/knowledge-systems-and-memory.md | 225 | archive | Survey of public tools (Obsidian, Mem0, Graphiti, GraphRAG…) | knowledge-entry, knowledge-lifecycle §6, ADR-0001: pointer |
| research/playbooks-and-workflows.md | 217 | archive | Summaries of Superpowers and Spec Kit internals | playbook README, context-loading §3: pointer |

### Standards: skill authoring (generic; C0)
| File | Lines | Verdict | Reason | Depends on it |
|---|---|---|---|---|
| skill-authoring/README.md | 181 | shrink → ≈ 45 | Keep the v0 block, check N2 (no skill unless a baseline run fails), where a skill lives (Core / Vault / team), the `eos-*` keys and the extension-point rule. Drop §5–§7 (merge and split thresholds, the G/S signals, the 25-row anatomy) and §10 (requirement coverage): textbook skill writing | 3.8–3.12 (on evidence), 4.1, 5.1: shrinks to the v0 block |
| skill-authoring/writing-instructions.md | 135 | merge → eval-types §1 | "How to write a good instruction" is generic. The lines that lint checks (DS-04 description length; NM-01/NM-03 name format; DS-01/02 prefix and "Do not use when"; IW-16 no tool names) become the text of their LC rows | LC-01, LC-02: same (text inline). LC-11, LC-13 (candidate): same. Context-loading's link: pointer |
| skill-authoring/progressive-disclosure.md | 106 | cut | Restates the spec and the context-loading tiers for skills | none |
| skill-authoring/testing.md | 136 | cut | Generic; the case counts per level already live in evaluation.md | none |
| skill-authoring/definition-of-done.md | 54 | merge → skill README | 19 checklist items restate the other parts. Keep the versioning bullets (semver 0.x until `validated`; C2 → C1) | LC-16 (candidate): same |
| skill-authoring/anti-patterns.md | 26 | cut | Generic anti-patterns (re-teaching, catch-all descriptions, persona) | none (no AP-n citation outside the standards) |
| skill-authoring/example-walkthrough.md | 263 | cut | Illustrative skill with invented numbers. `hypothesis-debugging` itself is an on-evidence slice (3.9) | none |
| skill-authoring/templates/SKILL.md.tmpl | 111 | shrink → ≈ 25 | Keep the frontmatter with the `eos-*` keys that LC-01 checks. The body skeleton is generic | LC-01, 1.2 schemas: same |

### Standards: playbook authoring (mixed; C0)
| File | Lines | Verdict | Reason | Depends on it |
|---|---|---|---|---|
| playbook-authoring/README.md | 180 | shrink → ≈ 50 | Keep the v0 block (one SKILL.md, two human gates), §3 (skill vs playbook vs workflow, with R2-D12 inline-until-evidence) and §6 (the runtime protocol). Drop §2, §4–§5 and §7–§9 and the requirement coverage | 0.6a, 3.1: same |
| playbook-authoring/gates-and-evidence.md | 146 | keep | Our process: G-SCOPE with OD-10, two human gates (GP-06), the progress line (R-PROG-01), evidence kinds and confirmed/probable (R-EVID-01) | 0.6a, 3.2, bug design, H-1…H-5: same |
| playbook-authoring/templates/run-state.md.tmpl | 93 | keep | The format 3.1 freezes and v0's `state.md` uses | 0.6a, 3.1: same |
| playbook-authoring/templates/report.md.tmpl | 40 | keep | Report and ship-sheet slots | 0.6a: same |
| playbook-authoring/branching-and-exceptions.md | 185 | shrink → ≈ 70 | Keep the standard exceptions (X-INFO, X-SCOPE…), resume, escalation and loop limits, which `playbook-runtime` executes. Drop the route and parallel-branch tutorial | 3.1 (resume), designs (X-codes): same |
| playbook-authoring/definition-of-done.md | 151 | shrink → ≈ 40 | Keep §3, which maps the owner's rules to playbook elements, and §4, the playbook maturity criteria the MVP exit cites. The 41 PB-DOD checklist items are generic | MVP exit (§4), phase 9: same. LC-12/LC-15 (candidate): check described in words |
| playbook-authoring/writing-steps.md | 150 | shrink → ≈ 40 | Keep the step block and the `Load:` syntax (our step-scoped loading). Drop the rewrites | LC-05 (1.3), LC-14: same |
| playbook-authoring/templates/SKILL.md.tmpl | 213 | shrink → ≈ 70 | The template is longer than the 150-line v0 it scaffolds. Keep the frontmatter and the Start/G-SCOPE/Finish/G-LEARN skeleton | 0.6a: same |
| playbook-authoring/templates/phase.md.tmpl | 101 | cut | v0 has no phase files. If v1 needs them, 3.13 writes them from v1 itself | 3.13: shrinks (no template) |
| playbook-authoring/review-checklist.md | 127 | merge → governance.md | Its only non-generic part is the change-note format (today vs proposed, R-DEL-06), which governance already half-states | R-DEL-06: same |
| playbook-authoring/testing.md | 124 | merge → formats-and-runner §3 / bug evals §3 | Replay and field runs are already defined there. The rest is generic scenario theory | 3.15a/b: same |
| playbook-authoring/anatomy.md | 169 | cut | 31 generic section descriptions | none |
| playbook-authoring/anti-patterns.md | 81 | cut | Generic; maps the brief's 15 items | none |
| playbook-authoring/design-process.md | 129 | cut | A generic 20-step design method (REQ-PB2). Our designs were not produced by it, and v0 skips it | none |
| playbook-authoring/example-walkthrough.md | 302 | cut | An illustrative `dependency-upgrade` playbook, not one of our use cases | none |

### Standards: evaluation and knowledge (C0)
| File | Lines | Verdict | Reason | Depends on it |
|---|---|---|---|---|
| standards/INDEX.md | 12 | keep | — | — |
| standards/knowledge-entry.md | 79 | keep | Our entry format, ids, `[[id]]` links, indexes | LC-09 (2.2), LC-21 (2.2b), 0.5a: same |
| evaluation/formats-and-runner.md | 135 | keep | Our runner, record schema and per-kind caps | 0.8b calibration, 1.11, 3.15a: same |
| standards/evaluation.md | 120 | shrink → ≈ 70 | Keep the v0 block, the draft and experimental rows the MVP uses, and one line each for validated…retired (trigger-gated). Drop §1 (principles), §4–§6 (lifecycle gates, metrics menu, roles): generic eval theory | 1.11, 3.15b, S3: same |
| evaluation/eval-types.md | 138 | shrink → ≈ 58 | Keep §1, the one LC table (and give it the DS/NM text), plus the component × eval-type matrix. Drop §2–§6 and §8 (trigger-set design, A/B, noise): generic | 1.3, 1.12, 2.2, 2.2b, 3.1, 0.1c: same |
| evaluation/field-metrics-and-reviews.md | 112 | shrink → ≈ 45 | Keep the collected fields, the bounds table and the deprecation rule. The rest describes a regression-review process for a library that does not exist yet | 6.5, weekly triage: shrinks |

### Designs (ours; C1)
| File | Lines | Verdict | Reason | Depends on it |
|---|---|---|---|---|
| designs/INDEX.md | 22 | shrink → 15 | Security leaves | — |
| bug-resolution/README.md | 310 | keep (shrink §3 after 0.8b) | §1 v0 is what 0.6a builds, and 0.6a takes each step's shape from §3. After the field runs, §3 is re-derived (R2-D17) and should shrink to what v0 learned | 0.6a, 0.6b, 3.13: same |
| bug-resolution/gaps.md | 30 | keep | Open gaps, short | — |
| bug-resolution/bindings.md | 19 | keep (moves to the Vault in 0.1b) | Project values; names clients | 0.5a, 0.6a: same |
| bug-resolution/evals.md | 74 | shrink → 40 | Keep the failure modes, replay, field runs and metrics. The §2 synthetic scenarios serve the trigger-gated harness (9.0–9.1) | 0.8a/b, 3.15a/b: same. 9.1a: pointer |
| bug-resolution/trace.md | 126 | shrink → 30 | Keep §3, "owner habits encoded" (evidence). §1–§2 and §4 map the brief's 24 steps and 14 outputs: coverage bookkeeping | 3.13 "regenerate the trace": shrinks to the habits table |
| code-review/README.md | 315 | shrink → ≈ 60 | Review is 34 % of sessions, so keep an intent page: execution model (b), the finding format 4.1 builds, host traps, the lens list, and CR-GAP-11 (feedback on the owner's PRs, 15 h/month). The 300-line draft is declared "re-derived at phase start, not maintained" (R2-D17) | 4.1, 4.2a–c: same (they re-derive anyway) |
| code-review/trace.md | 76 | merge → code-review README | Keep only the §3 history evidence (≈ 10 lines) | Phase 4's "re-verify against the brief": vanishes |
| code-review/evals.md | 23 | cut | Re-derived from field runs (R2-D17) | 4.3a: writes cases from real PRs (same) |
| code-review/gaps.md | 25 | keep | Holds CR-GAP-11 | Phase 4 start: same |
| code-review/bindings.md | 33 | keep (moves to the Vault in 0.1b) | Project lenses and host values | 4.2c: same |
| feature-development/README.md | 258 | shrink → ≈ 60 | Feature is the largest cost (46.7 h and 16.4M median tokens a session), so keep an intent page: scope, the steps bug v0 shares (worktree, e2e, AC verification, PR; F-GAP-10), and the extension points. The draft is "candidate, re-derived" | 5.1–5.3: same |
| feature-development/trace.md | 129 | merge → feature README | Keep §3, the owner habits (≈ 15 lines) | Phase 5's "re-verify against the brief": vanishes |
| feature-development/evals.md | 70 | cut | Re-derived (R2-D17) | 5.5a: writes cases from real tickets |
| feature-development/gaps.md | 26 | keep | Holds F-GAP-10 | — |
| feature-development/bindings.md | 16 | keep (moves to the Vault in 0.1b) | — | — |
| security/README.md | 294 | archive | 2 of 106 sessions, and trigger-gated (Phase 7). The skill cards, OWASP map and CI-gate contract are generic security knowledge | Phase 7: archived with it. code-review lens list: pointer |
| security/trace.md, evals.md, gaps.md | 135 | archive | As above | — |
| security/bindings.md | 15 | archive (in the Vault, via 0.1b) | Names clients | — |

### Roadmap (ours; C1)
| File | Lines | Verdict | Reason | Depends on it |
|---|---|---|---|---|
| roadmap/INDEX.md | 147 | shrink → ≈ 125 | Keep it. Cut the Totals paragraph that recounts how the figures moved between rounds 2 and 4, and fold the rows of the archived phases 7 and 8 into one "on trigger" line | — |
| roadmap/rules-seed.md | 62 | keep | Input to 0.3. By its own plan it becomes a pointer to `rules/` after 0.3 (`rules/core.md` and `rules/delivery.md` already exist) | 0.3, every R- citation: same |
| phase-0-walking-skeleton.md | 37 | keep | The work in progress | — |
| phase-1 … phase-6 (6 files) | 129 | keep | Edit 1.4: drop "site data blocks and coverage.md" | 1.4: shrinks |
| phase-7-security.md | 17 | archive | Trigger-gated; 2 sessions of evidence | Critical path line: pointer |
| phase-8-multi-harness.md | 17 | archive | Trigger-gated; no Codex or Cursor workload observed | S8, adapters: pointer |
| phase-9-operate.md | 46 | shrink → 15 | Keep the committed cadence (weekly triage, monthly report) and the one-line trigger for `validated`. The ten trigger-gated slices (9.0a–9.3b) are a plan for a need nobody has | S3, OD-9: pointer |

### Evaluation rounds (history)
| File | Lines | Verdict | Reason | Depends on it |
|---|---|---|---|---|
| evals/INDEX.md | 20 | archive | The method and the round table. ADR-0012 already holds every decision | README status, docs/INDEX, coverage, ADR-0012 context: pointer |
| evals/round-1/ (9 files) | 747 | archive | Findings and resolution logs; their decisions live in ADR-0012 | 0.1b: **shrinks**, because files moved as they are need no redaction |
| evals/round-2/ (7 files) | 694 | archive | As above. VW-14/VW-15 already flagged the standards' bodies (341 KB) as over-specified | as above |
| evals/round-3/ (6 files) | 575 | archive | As above | as above |
| evals/round-4/ (6 files) | 1,486 | archive | As above | as above |

**Where the archive goes.** Rounds 1–3 name clients:
- Moved as they are to Vault `os-plan/evals/` (frozen, local-only), they remove the "redact in place" step from 0.1b.
- The other option, the one ADR-0012 states, is to redact them and keep them in Core under `docs/archive/`. The owner chooses.

The five public-tool research files, the site and coverage.md name no client and go to Core `docs/archive/`, outside every INDEX.

## Strengths
1. **Priorities come from measured evidence, not from the brief's order.** The history (210 sessions) and the use-case scan (106 sessions, with cost per kind) drive the order. The first field run comes after ≈ 6.4 h of slices.
2. **The client-data safety nets are concrete and already proven.** Opaque project ids, a derived term list with a self-test token, a computed local-only status, and hooks that fail closed. 0.1a built them and tested them against the real repositories (43 offline tests).
3. **Honest economics with stop points.** A per-ticket baseline from past sessions (0.2), a payback table, and an OD-7 go-or-stop after the field runs. The plan says that past Phase 0 it pays back only if the measurements beat the estimate.
4. **The owner's rules have one home and are cited by ID.** A change goes through today-vs-proposed and the owner's yes (OD-10, OD-12), so the playbooks never paraphrase a rule.
5. **The variance model fits A/A-BFF/B/C.** Fact → maps, parameter → bindings, method → extension point, exclusive → project skill. Projects differ by data, never by forks, and one product can span two repositories.
6. **Heavy machinery is deferred.** No database, orchestrator, multi-harness work or `validated` milestones until a trigger fires. Synthetic eval harnesses were cut in favour of replay plus field runs.
7. **Acceptance items are mostly predicates.** For example: "10 of 10 sampled re-asked questions map to a map line", or "a push that tracks a file of C is refused".

## Weaknesses
1. **The plan teaches the model what it knows.** About 4,000 lines of standards are authoring and evaluation theory: how to word a step, 20 anti-patterns, a 20-step design process, trigger-set statistics, two invented walkthroughs. Round 2 (VW-14/15) flagged this, but the fix only labelled the bodies *candidate* and left them in the reading path.
2. **Over-engineered for one owner.** It plans:
   - four change classes, a constitution mode, a PreToolUse guard and a commit-msg hook;
   - semver and six maturity levels per component;
   - a promotion pipeline with `vault-ref` hashes, and a monthly report;
   - 35–40 % overhead on every slice.

   The committed plan is 138–153 h and pays back in 1.3–2 years by its own estimate. One owner on one harness needs few of these.
3. **The order does not follow the scan's costs.**
   - Feature work is the largest cost (46.7 active hours, 16.4M median tokens), but its playbook is the last committed phase (5).
   - Feedback on the owner's own PRs (15.3 h a month) has no phase, only CR-GAP-11.
   - The steps bug and feature share (worktree, e2e verification, AC matrix, PR creation) could reach feature sessions straight after v0, without waiting for Phases 1–4.
4. **Several phases have no evidence behind them.**
   - Phase 2's second-brain retrieval (≤ 4 reads per question) has no measured retrieval failure, and its upgrade triggers T2–T5 come from public tools.
   - Phase 6 builds a promotion pipeline with no observed promotion need.
   - Phase 7 rests on 2 security sessions in 106.
   - Phase 8 has no Codex or Cursor sessions behind it.
   - Phase 9's `validated` milestones serve team sharing that nobody has asked for.
   - Of the four, only Phases 7–9 are trigger-gated; Phases 2 and 6 are committed (≈ 25–30 h).
5. **Evidence covers one project and one month.** The scan covers A only (30 days), yet maps and memory migration are scheduled for B and C (2.5, 2.6; 2.9 is on evidence).
6. **Duplication raises the cost of every change.** The same figures live in README, roadmap INDEX, the Phase 0 file, the glossary and the site; the 0.0 change note edited all five for a single change of figures. The trace files map the brief rather than behaviour. Slice rows run to 300–600 words and are hard to execute from.
7. **History sits in the reading path.** 3,522 lines of evaluation records, a router row and a README status paragraph about rounds. The decisions themselves are already in ADR-0012.
8. **Candidate designs are kept that the plan says it will throw away.** About 1,500 lines of review, feature and security drafts are marked "re-derived at phase start, not maintained", yet each later doc edit must stay consistent with them.

## Proposed order of deletion (small change notes)
Each note is one commit: a today-vs-proposed table, the moved or cut files, and the pointer fixes. The class follows [governance](../../docs/architecture/governance.md): architecture and standards are C0, designs and roadmap C1. The first three come before 0.1b on purpose, because every file archived or cut before then is a file 0.1b does not have to redact or relink (it plans to relink ≈ 75 links in ≈ 26 files).

| # | Note | Class | Moves | Pointer fixes | Effect on slices |
|---|---|---|---|---|---|
| 1 | `c0-audit-1-archive-history` | C1 | `docs/evals/**` → Vault `os-plan/evals/` (or redacted to `docs/archive/evals/`); `site/index.html`, `brief/coverage.md` → `docs/archive/` | README status, docs/INDEX (2 rows), ADR-0012 context line | 0.1b: the eval-redaction step goes away. 1.4: drop site and coverage generation |
| 2 | `c0-audit-2-archive-public-research` | C1 | 5 research files → `docs/archive/research/`; shrink research/INDEX | 19 one-line links (ADRs, architecture, standards) become "archived evidence" links | none |
| 3 | `c0-audit-3-skill-standard` | C0 | Cut 5 skill-authoring parts; merge writing-instructions into the eval-types LC rows and the DoD versioning into the README; shrink README and template | context-loading §1 (DS rules link), bug gaps, eval-types | 1.3: same checks. LC-11/LC-13: candidate, check described in words |
| 4 | `c0-audit-4-playbook-standard` | C0 | Cut anatomy, anti-patterns, design-process, example-walkthrough, phase.md.tmpl; merge review-checklist → governance and testing → formats-and-runner; shrink README, DoD, writing-steps, branching, SKILL.md.tmpl | roadmap INDEX (MVP exit cites DoD §4, kept), phase 9 | 0.6a, 3.1, 3.2: same. LC-12/LC-15: candidate, in words |
| 5 | `c0-audit-5-evaluation-standard` | C0 | Shrink evaluation.md, eval-types, field-metrics | skill and playbook README links | 1.11, 3.15b, 6.5: same |
| 6 | `c1-audit-6-designs` | C1 | Archive security/; cut code-review and feature evals; merge their traces into intent pages; shrink the bug trace and evals | designs/INDEX, code-review lens list, security-and-privacy link | 3.13, Phase 4/5: "re-verify against the brief" vanishes |
| 7 | `c1-audit-7-roadmap` | C1 | Archive phases 7 and 8; shrink phase 9 and roadmap INDEX | Critical path, S3, S8, OD-9, adapters | Committed totals unchanged (these were trigger-gated) |
| 8 | `c0-audit-8-architecture-trims` | C0 | Shrink taxonomy, principles, project-isolation §4, context-loading, knowledge-lifecycle §6, adapters; trim README and glossary | glossary prefixes, docs/INDEX | none |

The weaknesses above about order and evidence (3–5) are not deletions. Two questions follow from them, for the owner to decide separately at OD-7:
- Should a shared "worktree → e2e → AC matrix → PR" v0 reach feature sessions before Phase 4?
- Should Phases 2 and 6 become on-evidence instead of committed?
