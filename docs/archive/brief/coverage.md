# Requirement coverage

> Load this to find where a requirement from [requirements.md](requirements.md) is satisfied. One row per requirement group. Round 1 found two false claims in an earlier version of this table (see [../evals/round-1/requirements-coverage.md](../evals/round-1/requirements-coverage.md)). Later evaluation rounds re-verify the rows. Phase 1 generates this table from requirement anchors, so it can no longer drift (R1-D17).

| Requirement | Satisfied in |
|---|---|
| REQ-S1 English documents | All files under `docs/` and `site/` |
| REQ-S2 No implementation | The repository contains documents only; implementation is the roadmap |
| REQ-S3 Lazy-loadable plan | Router [../INDEX.md](../INDEX.md). A per-folder `INDEX.md`. A "Load this when…" line atop every document, except research files, which use a TL;DR + Implications header ([../research/INDEX.md](../research/INDEX.md)). Standards and designs split into parts |
| REQ-S4 HTML | [../../site/index.html](../../site/index.html) |
| REQ-S5 Evaluation loops | [../evals/INDEX.md](../evals/INDEX.md) |
| REQ-S6 Remote storage, reuse | [../architecture/stores-and-layout.md](../architecture/stores-and-layout.md) (Vault remote and the project boundary; Publishing Core); roadmap slices 0.1b and 0.1c; OD-11–OD-13 in [../roadmap/INDEX.md](../roadmap/INDEX.md#open-decisions-for-the-owner) |
| REQ-S7 Second brain retrieval | [../standards/knowledge-entry.md](../standards/knowledge-entry.md) §1 and §5 (links, indexes, aliases, graph); [../architecture/context-loading.md](../architecture/context-loading.md) §3 (retrieval protocol and budget); roadmap 2.2b and 2.10 |
| REQ-S8 Session scan | [../architecture/knowledge-lifecycle.md](../architecture/knowledge-lifecycle.md) §7; roadmap 2.11a and 2.11b |
| REQ-S9 Project variance | [../architecture/project-isolation.md](../architecture/project-isolation.md) §5; [../architecture/ssot.md](../architecture/ssot.md) §5; override classes in [../roadmap/rules-seed.md](../roadmap/rules-seed.md) |
| REQ-S10 Readiness review | [../evals/round-4/resolution.md](../evals/round-4/resolution.md) |
| REQ-O1…O13 Objectives | Objective → principle → mechanism table in [../architecture/principles.md](../architecture/principles.md) |
| REQ-SSOT1–2 | [../architecture/ssot.md](../architecture/ssot.md), [../architecture/stores-and-layout.md](../architecture/stores-and-layout.md), [../architecture/adapters.md](../architecture/adapters.md), ADR-0005; the owner's rules have one indexed home in [../roadmap/rules-seed.md](../roadmap/rules-seed.md) |
| REQ-GOV1 | [../architecture/governance.md](../architecture/governance.md), ADR-0009 |
| REQ-H1–H4 | Vault os-plan/research/historical-pattern-analysis.md (coverage §1, catalog §3, backlog §9) |
| REQ-R1 Agent Skills | [../research/agent-skills-and-harnesses.md](../research/agent-skills-and-harnesses.md) |
| REQ-R2 Playbooks and workflows | [../research/playbooks-and-workflows.md](../research/playbooks-and-workflows.md) |
| REQ-R3 Context engineering | [../research/context-engineering-and-orchestration.md](../research/context-engineering-and-orchestration.md) |
| REQ-R4 Knowledge systems | [../research/knowledge-systems-and-memory.md](../research/knowledge-systems-and-memory.md) |
| REQ-R5 Kothari | [../research/knowledge-systems-and-memory.md](../research/knowledge-systems-and-memory.md). The original post was unreadable, so only secondary sources are used, each labelled |
| REQ-R6 Evaluation research | [../research/evaluation-practices.md](../research/evaluation-practices.md) |
| REQ-T1–T2 Taxonomy | [../architecture/taxonomy.md](../architecture/taxonomy.md), ADR-0003 |
| REQ-A1–A5 Architecture | [../architecture/stores-and-layout.md](../architecture/stores-and-layout.md) (including the per-path table and the CLI list), [../architecture/project-isolation.md §2](../architecture/project-isolation.md) (the A3 item → file table), [../architecture/adapters.md](../architecture/adapters.md), ADR-0002 |
| REQ-L1–L9 Context loading | [../architecture/context-loading.md](../architecture/context-loading.md) (tiers, stages, selection criteria table, LL suite), ADR-0006; the LL suite is built in roadmap slices 1.8 and 1.13, with LL-02 and LL-05 in 3.15a |
| REQ-I1–I4 Isolation | [../architecture/project-isolation.md](../architecture/project-isolation.md), [../architecture/knowledge-lifecycle.md §4](../architecture/knowledge-lifecycle.md), ADR-0007 |
| REQ-K1–K3 Lifecycle | [../architecture/knowledge-lifecycle.md](../architecture/knowledge-lifecycle.md) (§1 maps the 12 steps), [../standards/knowledge-entry.md](../standards/knowledge-entry.md) |
| REQ-SK1–SK6 | [../standards/skill-authoring/README.md](../standards/skill-authoring/README.md) (v0 block at the top, coverage table at the end) |
| REQ-PB1–PB10 | [../standards/playbook-authoring/README.md](../standards/playbook-authoring/README.md) (v0 block at the top, coverage table at the end; anti-pattern crosswalk in anti-patterns.md) |
| REQ-U1 Bug | [../designs/bug-resolution/README.md](../designs/bug-resolution/README.md); 24 steps and 14 outputs traced in [trace.md](../designs/bug-resolution/trace.md) |
| REQ-U2 Feature | [../designs/feature-development/README.md](../designs/feature-development/README.md); 30 steps and 11 outputs traced in [trace.md](../designs/feature-development/trace.md) |
| REQ-U3 Code review | [../designs/code-review/README.md](../designs/code-review/README.md), [trace.md](../designs/code-review/trace.md) |
| REQ-SEC1 Security | [../designs/security/README.md](../designs/security/README.md), [../architecture/security-and-privacy.md](../architecture/security-and-privacy.md) |
| REQ-AG1 Agents | [../architecture/agents-and-orchestration.md](../architecture/agents-and-orchestration.md), ADR-0008 |
| REQ-E1–E3 Evaluation | [../standards/evaluation.md](../standards/evaluation.md) (coverage table at its end) |
| REQ-D1 Documentation set | [../INDEX.md §Documentation set](../INDEX.md) |
| REQ-HT1–HT5 HTML | `site/index.html` views: Overview, Directory (Core and Vault trees with canonical/derived and load tier per path), Components, Single source (canonical → derived lanes, references, caches, change classes), Context & isolation, Lazy loading, Knowledge lifecycle. Its data is hand-maintained until the index slice generates it (R1-D17) |
| REQ-INF1 HTML roadmap and playbooks | `site/index.html` views: Playbooks, Roadmap |
| REQ-INF2 Implementation plan | [../roadmap/INDEX.md](../roadmap/INDEX.md) (order, totals, payback, critical path, MVP, open decisions) and the phase files (every slice ≤ 120 min, with checks and a done predicate) |
| REQ-INF3 Decision record | [../decisions/INDEX.md](../decisions/INDEX.md); evaluation-round decisions in [../decisions/ADR-0012-plan-decisions.md](../decisions/ADR-0012-plan-decisions.md) |
| REQ-INF4 Success criteria | [../roadmap/INDEX.md §Success criteria](../roadmap/INDEX.md) |
