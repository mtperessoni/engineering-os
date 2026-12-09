# Requirements — distilled brief

> Load this when you need to check whether the plan covers what was asked. Every requirement has an ID. The plan-phase map from each ID to a document is archived ([coverage.md](../archive/brief/coverage.md)); the roadmap's acceptance items are the contract now. **Status: frozen** (2026-11-06); REQ-S4 and REQ-S5 are superseded (the site was archived by ADR-0012 A-D3; the evaluation ran 4 rounds).

## Contents

[Session instructions](#session-instructions-from-the-owner-2026-11-06) · [1. Objectives](#1-objectives) · [2. SSOT and governance](#2-ssot-and-governance) · [3. Historical pattern analysis](#3-historical-pattern-analysis) · [4. Research](#4-research) · [5. Taxonomy](#5-taxonomy) · [6. Architecture](#6-architecture) · [7. Context loading](#7-context-loading) · [8. Project isolation](#8-project-isolation) · [9. Lifecycle](#9-lifecycle) · [10. Skill Authoring Standard](#10-skill-authoring-standard) · [11. Playbook Authoring Standard](#11-playbook-authoring-standard-1110) · [12. Use cases](#12-use-cases) · [13. Security](#13-security) · [14. Agents](#14-agents) · [15. Evaluation](#15-evaluation) · [16. Documentation](#16-documentation) · [17. Interactive HTML map](#17-interactive-html-map) · [Inferred](#inferred-brief-truncated-after-175--confirm)

The original brief (Portuguese, ~50k chars) arrived **truncated at §17.5**. Requirements after that point are marked `INF` (inferred) and must be confirmed by the owner.

## Session instructions (from the owner, 2026-11-06)
- REQ-S1 Every document is in English; Portuguese only in chat.
- REQ-S2 Do not implement the system yet: research, history analysis, architecture, decisions, roadmap.
- REQ-S3 The plan itself uses lazy loading and context splitting (index + one short file per question).
- REQ-S4 An HTML page explains the idea and maps the architecture and plan.
- REQ-S5 After the plan is complete, run up to 3 evaluation loops to find improvements and better ideas.
- REQ-S6 Skills, agents, playbooks and the Vault are stored remotely; the Engineering OS can be reused by other people. (Follow-up, same day.)
- REQ-S7 The Vault is the owner's second brain: everything is connected, and agents find what they need through indexes and context, spending few tokens.
- REQ-S8 Sessions are scanned to pre-map skills, playbooks and rules that may make sense.
- REQ-S9 The owner works on several projects, so rules and skills may behave differently per project; the architecture handles that.
- REQ-S10 Review the plan for improvements and gaps until it is ready for implementation.

## 1. Objectives
- REQ-O1 Centralise knowledge, rules, instructions, skills, playbooks, processes.
- REQ-O2 Single Source of Truth (SSOT).
- REQ-O3 Reuse across agents and projects.
- REQ-O4 Progressive disclosure and lazy loading; load only what each run needs.
- REQ-O5 Isolate project-specific knowledge; share learnings in a controlled way.
- REQ-O6 Discovery of relevant resources.
- REQ-O7 Quality standards for skills and playbooks.
- REQ-O8 Continuous evolution of knowledge and processes.
- REQ-O9 Minimise tokens and unnecessary context.
- REQ-O10 Independent of models and tools.
- REQ-O11 Audit, traceability, versioning, governance.
- REQ-O12 Specialised agents without duplicated knowledge.
- REQ-O13 Grows without becoming complex; every component justifies its existence.

## 2. SSOT and governance
- REQ-SSOT1 One canonical source per piece of information; harness files (AGENTS.md, CLAUDE.md, Codex/Cursor config) are thin adapters/entrypoints.
- REQ-SSOT2 Define: physical organisation of canonical sources; referencing without duplication; derived metadata/indexes/caches; versioning; update conflicts; cross-agent consistency; ownership; duplicate/conflict detection; keeping derived docs in sync; promotion between scopes.
- REQ-GOV1 Who creates knowledge; who changes global rules; how proposals are evaluated and approved; ADRs; conflict resolution; history; agents cannot silently change fundamental rules.

## 3. Historical pattern analysis
- REQ-H1 Analyse the last 20 sessions; patterns with frequency, examples, problems, reuse opportunities, candidate components, priority.
- REQ-H2 Score each pattern on 8 axes (frequency, complexity, reuse, specialised knowledge, structured process, automation, quality impact, cross-project).
- REQ-H3 Classify into component types with justification, not forced.
- REQ-H4 State exact coverage if sessions are not fully available; invent nothing.

## 4. Research
- REQ-R1 Agent Skills (standard, Anthropic skills, SKILL.md, discovery, metadata, progressive disclosure, dependencies, portability, versioning, large catalogs) and how each tool implements skills.
- REQ-R2 Playbooks/workflows: Superpowers (bootstrap, discovery, lazy loading, selection, structure, transitions, enforcement — from the implementation), Spec Kit, AgentPlaybooks; state, re-execution, DoD, handoffs.
- REQ-R3 Context engineering and orchestration (compression, routing, memory, isolation, subagents, handoffs, state).
- REQ-R4 Knowledge management (Obsidian, claude-obsidian, second-brain-os, GNO, Khoj, Mem0, Graphiti, LightRAG, GraphRAG); do not assume RAG is needed.
- REQ-R5 Akshay Kothari's personal agent setup, separated from Notion internals; nothing undocumented.
- REQ-R6 Evaluation and QA of agent systems.

## 5. Taxonomy
- REQ-T1 Validate Rules, Skills, Playbooks, Workflows, Agents, Knowledge, Memory, Evaluations: merge, drop or add.
- REQ-T2 For each type: definition, responsibility, when/when not, contains/must not contain, relations, examples, location, versioning, maintenance. Anyone can tell where new information goes.

## 6. Architecture
- REQ-A1 Evaluate the Engineering OS / Second Brain / Projects split.
- REQ-A2 Global organisation (rules, skills, playbooks, workflows, agents, templates, docs, knowledge, evals, indexes).
- REQ-A3 Per-project space (context, architecture, stack, conventions, decisions, APIs, constraints, dependencies, learnings, known issues).
- REQ-A4 Thin adapters for Claude Code, Codex, Cursor, others: entrypoints, bootstrap, discovery, loading, differences, limits.
- REQ-A5 Full directory structure; per path: responsibility, content, who edits, how referenced, role in lazy loading, canonical or derived. Shallow.

## 7. Context loading
- REQ-L1 Lean bootstrap (principles, essential rules, how to discover/select/load, SSOT, project scope).
- REQ-L2 Discovery via catalog/metadata/tags/scope without knowing the structure.
- REQ-L3 Selection criteria (task type, goal, project, tech, complexity, required/optional, dependencies, constraints).
- REQ-L4 On-demand loading tiers (metadata, description, body, references, examples, docs, dependencies).
- REQ-L5 Declared dependencies loaded per step, not up front.
- REQ-L6 Context isolation (other projects, irrelevant skills/playbooks/docs, history, duplicates).
- REQ-L7 Token-efficiency mechanisms.
- REQ-L8 Harness compatibility; harness-independent core + adapters.
- REQ-L9 Validation criteria and how to test/measure lazy loading.

## 8. Project isolation
- REQ-I1 Scopes: global knowledge, project knowledge, agent memory, session state.
- REQ-I2 Organisation by origin, domain, topic, subtopic, technology, tool, type, context, applicability; shallow.
- REQ-I3 The 10 isolation/sharing questions (storage, topics, no auto-load of other projects, explicit cross-project queries, provenance, generalisable detection, promotion, confidentiality, no universalising, traceability).
- REQ-I4 Explicit, controlled, traceable promotion process that keeps SSOT.

## 9. Lifecycle
- REQ-K1 The learning cycle: 1 receive the task · 2 identify the project and its context · 3 discover resources · 4 load skills, playbooks, knowledge · 5 execute · 6 validate · 7 identify learnings · 8 record them in the right scope · 9 check whether existing knowledge needs updating · 10 propose generalisations · 11 update after approval · 12 record origin and traceability.
- REQ-K2 Avoid redundant, low-value, stale, conflicting memories; wrong promotions; uncontrolled growth.
- REQ-K3 Decision rules: discard / session only / project / global / rule / skill / playbook / ADR.

## 10. Skill Authoring Standard
- REQ-SK1 When to create, reuse, merge, split; avoid too generic or too small.
- REQ-SK2 Mandatory / conditional / avoided sections.
- REQ-SK3 Instruction-writing quality; do not re-teach what models know.
- REQ-SK4 Progressive disclosure structure.
- REQ-SK5 Testing (discovery, selection, execution, adherence, regression, before/after, tokens, usefulness).
- REQ-SK6 Verifiable DoD + graded quality levels.

## 11. Playbook Authoring Standard ("11/10")
- REQ-PB1 Definition; vs Skill; vs Workflow; when to create/not/reuse/split/combine.
- REQ-PB2 Design methodology with, for each step, how to do it and the questions it must answer. The brief's 20 steps: 1 problem · 2 objective · 3 scope · 4 stakeholders and responsibilities · 5 prerequisites · 6 required inputs · 7 expected outputs · 8 decomposition into steps · 9 decisions · 10 alternative paths · 11 exceptions · 12 dependencies · 13 required skills · 14 validation points · 15 quality criteria · 16 Definition of Done · 17 required evidence · 18 tests and evaluation · 19 review · 20 publication and versioning.
- REQ-PB3 Anatomy: mandatory / conditional / optional sections, purpose, content, mistakes.
- REQ-PB4 Step-writing standard (goal, context, action, tools/skills, inputs, outputs, success, evidence, advance/stop conditions, fallback).
- REQ-PB5 Decisions, branches, failures, blockers, missing info, unavailable deps, re-execution, interruption, handoff, human escalation.
- REQ-PB6 DoD checklist (clarity, completeness, architectural consistency, execution, quality, efficiency, maintenance) + maturity levels (validate the brief's proposed scale: Draft, Experimental, Validated, Production-ready, Deprecated).
- REQ-PB7 Testing methodology with scenarios and recorded results.
- REQ-PB8 Anti-patterns with problem, consequence, avoidance — at least the brief's list: too generic, needlessly long, vague steps, no success criteria, no DoD, duplicating skills, mixed responsibilities, implicit dependencies, no exception handling, steps without evidence, over-rigid processes, redundant instructions, needless tool coupling, loading all knowledge up front, untestable processes.
- REQ-PB9 Templates (simple, complex, branching, multi-skill, multi-agent, human-in-the-loop) — or a modular template, justified.
- REQ-PB10 Complete guide incl. examples, review checklist, publication criteria, maintenance; canonical, referenced not duplicated.

## 12. Use cases
- REQ-U1 Bug Discovery & Resolution: any ticket source (any tracker, an issue list, a URL, a plain description); reproduction honesty (never "reproduced" just because a probable cause was found in code; if not reproducible: record limits, hypotheses investigated, confidence, confirmed vs probable cause); a browser test runner when UI/E2E; backend via integration/contract tests. The brief's 24 steps:
  1 read the ticket in full · 2 read comments and recent updates · 3 expected vs actual behaviour · 4 acceptance criteria · 5 missing information · 6 technical context · 7 map components, APIs, services, dependencies · 8 hypotheses · 9 reproduction strategy · 10 attempt reproduction · 11 a browser test runner for UI/E2E when appropriate · 12 record evidence · 13 root cause · 14 risks and side effects · 15 diagnosis · 16 plan the fix · 17 implement · 18 create/update tests · 19 run validations · 20 code review · 21 fix relevant findings · 22 rerun tests · 23 check DoD · 24 open PR when authorised.
  Outputs: problem summary; expected vs actual; diagnosis; confirmed or probable root cause; evidence; affected components; risks; fix strategy; changes; tests run; findings; limitations; DoD status; PR when applicable.
- REQ-U2 Feature Development. The brief's 30 steps:
  1 read the ticket · 2 comments and updates · 3 scope changes · 4 acceptance criteria · 5 ambiguities · 6 current architecture · 7 map components, APIs, services, dependencies · 8 impact analysis · 9 the design when there is a frontend · 10 components, states, interactions · 11 loading, empty, error, disabled and other states · 12 compare the design with existing project patterns · 13 design vs ticket ambiguities · 14 technical plan · 15 frontend, backend, API and database changes · 16 map ACs to implementation and validation · 17 implement · 18 reuse existing components and patterns · 19 avoid out-of-scope changes · 20 follow ticket comments and updates during execution · 21 run tests · 22 validate build · 23 validate UI · 24 compare with the design · 25 validate every AC · 26 code review · 27 fix findings · 28 rerun tests · 29 validate DoD · 30 open PR when authorised.
  Outputs: feature summary; ACs; technical plan; affected components; changes; AC → implementation → evidence map; tests run; findings; limitations; DoD; PR when applicable.
- REQ-U3 Independent Code Review: correctness, architecture, quality, security, performance, testing; findings with severity/location/evidence/problem/impact/recommendation; classify bug/risk/improvement/style; no artificial findings; consider an independent agent.

## 13. Security
- REQ-SEC1 Distinguish skills (analysis, SAST, dependency audit, secrets, authN/Z review) from playbooks (audit, remediation) and the security-gate workflow; scope, tools, method, threat modelling, triage, prioritisation, remediation, retest, reports, DoD.

## 14. Agents
- REQ-AG1 When a specialised agent is needed vs one agent + skills; sharing knowledge; no duplication; scope/permissions; handoffs; shared state; traceability; loops; token cost; preserving context; when parallelism helps; no complex orchestrator in the MVP.

## 15. Evaluation
- REQ-E1 Criteria, metrics (selected, not all), tests, evals, gates, periodic reviews, regression, performance history, improvement process.
- REQ-E2 Verify discovery, selection, load timing, adherence, outcome improvement, regressions, context use, relevance.
- REQ-E3 Gates for create / review / approve / publish / update / deprecate; completeness is not enough.

## 16. Documentation
- REQ-D1 Decide which of the 19 proposed documents are needed; no repetition; each has objective, scope, responsibility, audience, canonical source, relations, maintenance.

## 17. Interactive HTML map
- REQ-HT1 Visual architecture: overview, components, responsibilities, relations, flows, dependencies, hierarchy, directory tree.
- REQ-HT2 SSOT view: canonical sources, references, adapters, indexes, caches, derived knowledge, governance.
- REQ-HT3 Context architecture: global, project, agent memory, session state, isolation, promotion, cross-project access.
- REQ-HT4 Lazy loading stages 1–7 with what loads at each stage.
- REQ-HT5 Knowledge lifecycle (brief truncated here: "created, classified, stored, …").

## Inferred (brief truncated after §17.5 — confirm)
- REQ-INF1 HTML also shows the implementation roadmap (phases, slices, dependencies, status) and the use-case playbooks.
- REQ-INF2 A phased, end-to-end implementation plan with estimates, acceptance criteria and risks.
- REQ-INF3 A decision record of the architectural choices.
- REQ-INF4 Success criteria for the whole Engineering OS.
