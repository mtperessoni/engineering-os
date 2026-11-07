# Engineering OS — AI-effectiveness audit (2026-11-06)

Scope: rules/, playbooks/ (4 playbooks + _shared), docs/, tools/, installed skills (~/.claude/skills), Vault projects/, runs/, metrics/.
Detail files: `playbooks-3.md` (feature-development, pr-review, pr-feedback), `docs-layer.md` (docs, rules, README), `rubric.md` (scoring scale). bug-resolution was audited directly.
Labels: **C** = confirmed on disk or by a command in this audit; **P** = probable (inference or reading only).

## 1. Verdict

The foundation is sound engineering: rules as one-line IDs, one shared run contract, an append-only ledger with a validating script, project isolation through `which-lite` + `project.yaml` bindings and adapters, redaction at capture, outward actions gated item by item. Tool tests pass 158/158 (C).

It is not yet the target system ("one agent, thousands of adapters loaded on demand, autonomous end to end"). Five structural gaps:

1. **No loader/router.** All 4 playbooks are installed with `disable-model-invocation: true`; the bootstrap tells the model to load a playbook it cannot load. Routing is 100 % manual (`/name`). (C)
2. **No knowledge layer.** No project `INDEX.md`, no knowledge entries, no promotion queue. Learnings stop in run ledgers; ~70 earlier memories sit in `archive/memory/` unconverted. The "second brain" is empty. (C)
3. **Runtime text is heavy and coded.** 10.9–12.4k tokens are mandatory before step 1; 13–16k before the first human gate. bug-resolution SKILL + contract use 72 distinct codes (G2.8, DOD-5, GT-03, X-DEP…); DOD-5 and DOD-12 are defined only in a design doc section marked *candidate*. (C)
4. **No evidence it beats the baseline.** 0 field runs; the 4-case pilot was never graded. *Correction (same day):* the audit read the pilot while it was still running; at 19:56 the four with-skill runs had ended as bug-resolution `partial` (gates 1 pass, 2 fail), feature-development `waiting-human` at its go-ahead, pr-review `waiting-human` at its sheet, pr-feedback `blocked` (`tools/run-state/kpi.mjs` over the pilot folder). Whether the `partial` and `blocked` endings are the expected ones is what grading (W1.1) decides. (C)
5. **Install drift.** All installed playbooks are v0.1.0 while Core is v0.2.0: 13 cited `references/` files, `shared/host-github.md` and `shared/state.yaml` are missing from the installed copies, so projects b and c (GitHub) hit X-DEP. (C) Source is uncommitted work in progress, so the drift may be transient — but nothing detects it.

## 2. Metrics (definition, method, target, current)

### A. Context economy
| ID | Metric | Method | Target | Current | Status |
|---|---|---|---|---|---|
| A1 | OS always-loaded tokens | chars/4 of files imported by `~/.claude/CLAUDE.md` | ≤ 1,200 (eos.yaml l0) | 1,588 | over 32 % |
| A2 | Tokens mandatory at playbook start | SKILL + run-contract + state template | ≤ 6,000 | 10.9k–12.4k | over ~2× |
| A3 | Tokens before first human gate | A2 + references the steps make mandatory | ≤ 10,000 | 13.1k–15.9k | over |
| A4 | Signal density of runtime files | executable/decision sentences ÷ all | ≥ 75 % | playbooks ~55–65 %, architecture docs ~30 % (P, heuristic) | low |
| A5 | Runtime reach of docs | docs files read by any runtime path ÷ docs files | informational | 2/63 (3 %) | 97 % is human planning text |

### B. Discoverability and routing
| ID | Metric | Method | Target | Current |
|---|---|---|---|---|
| B1 | Auto-routable playbooks | playbooks the model may load itself | decision (see §4) | 0/4 |
| B2 | Executable bootstrap instructions | bootstrap lines whose target exists | 100 % | 3 lines point at nothing (INDEX.md, playbook load, promotion queue) |
| B3 | Link integrity | broken links ÷ links | 0 | 1/671, anchors 0/155 |
| B4 | Install fidelity | installed sha256 = source | 4/4, checked automatically | 0/4, no check |
| B5 | Rule self-containment | always-loaded rules using terms defined nowhere loaded | 0 | 17/33 (lane, slice, PRD row, Size S/M/L, token proxy, Vault, promotion queue) |

### C. Executability
| ID | Metric | Method | Target | Current |
|---|---|---|---|---|
| C1 | Opaque codes per runtime path | distinct codes in SKILL + contract | ≤ 15, all defined in loaded files | 72 (bug-resolution); DOD-5/12 undefined in loaded files |
| C2 | Contradictions | conflicting instructions, any file pair | 0 High | 8–10 per playbook; bootstrap vs context-loading on "active project" |
| C3 | Mechanical enforcement of invariants | invariants with hook/permission/script ÷ invariants | ≥ 50 % | 2/13 (15 %) |
| C4 | Lifecycle correctness | run open/close/resume and idempotence work | no defect | 2 High defects (§3, items 1–2) |

### D. Autonomy fitness
| ID | Metric | Method | Target | Current |
|---|---|---|---|---|
| D1 | Mandatory owner stops per bug run | count | 2 (go-ahead, ship), each justified | 2 — justified |
| D2 | Project readiness | bindings + maps + adapters + evals present | ≥ 80 % per active project | a ≈ 100 %; b, c bindings only (no maps); personal empty |
| D3 | Knowledge entries reachable by search | entries in project INDEX.md | > 0, growing per run | 0 |
| D4 | Learning conversion | learning lines → knowledge entries or playbook changes | ≥ 50 % reviewed per week | 0 % (no destination) |

### E. Evidence
| ID | Metric | Method | Target | Current |
|---|---|---|---|---|
| E1 | Eval cases with graders | Vault `projects/*/evals` | ≥ 3 per playbook per active project | 12 (a: 8, b: 4, c: 0) |
| E2 | Graded eval runs | grading files present | every pilot graded | 0 |
| E3 | First-gate reach rate (pilot) | runs reaching their first human gate or a valid exit | ≥ 90 % | 2/4 reached a sheet; 2 ended on exits still to grade |
| E4 | Cost vs old version (pilot, pr-feedback) | tokens, seconds | ≤ old | +26 % tokens, +77 % time |
| E5 | Field runs vs baseline | owner turns / wall min / tokens per bug | beat 6 / 72 / 19.2M | 0 runs |
| E6 | Tool test pass rate | node --test | 100 % | 158/158 |

## 3. Findings by area (most severe first)

### Run lifecycle (High)
1. **Runs are never closed.** No playbook writes `status: done`; `run-contract.md:54` starts a new run only after `done`. A second round resumes the old run (pr-review re-offers round-1 drafts on the old head); H-5 can never pass. Fix: Finish writes `status: done|partial|abandoned` and `next: ~` and validates. (C)
2. **`ledger.mjs has` collides.** It matches `action` + `target`, and the contract makes `target` the repo key, so after the first push/commit of a repository every later one reads "done" and is skipped (plan-B pushes, pr-feedback commits on resume). `tools/run-state/ledger.mjs:124`. Fix: require a discriminator (`sha`, `branch`, `round`) in the contract and in the `side_effect` schema; failing test first. (C)

### Rules and bootstrap (High)
3. `rules/bootstrap.md:6` "load a playbook" vs `disable-model-invocation: true` on every playbook. (C)
4. `rules/bootstrap.md:10` "start from its INDEX.md" — none exists in any project. (C)
5. `rules/bootstrap.md:12` promotion queue — does not exist. (C)
6. `rules/bootstrap.md:8` "project = repo the session was opened in" vs `docs/architecture/context-loading.md:32` "repo being edited". `which-lite` also returns `inbox/unregistered` in multi-repo workspace folders such as `<workspace root of project A>` (a recorded pilot learning). (C)
7. 17 of 33 always-loaded rule lines use undefined terms (B5). (C)

### Playbooks (High/Medium)
8. Install drift, see §1.5. The installer never removes stale files (`state.md` survives). (C)
9. Runtime definition of done comes from `docs/designs/bug-resolution/README.md` §3.6, marked candidate; DOD-5/DOD-12 not in any installed file. (C)
10. Rationale and history mixed into steps ("the owner used to type…", "a PR once landed on the wrong base"). Useful for humans, but it costs attention in every run; move to the design doc, keep one clause where it changes behaviour. (P)
11. Per-playbook contradictions: 10 / 8 / 10 (feature-development / pr-review / pr-feedback); see `playbooks-3.md`. (P, reading)
12. Project a binds skills `create-pr`, `write-tests`, `acceptance-criteria-verify` not present in `~/.claude/skills` (may be repo-local; unchecked). (P)

### Docs layer (High/Medium)
13. Of 23 structures the docs describe as present, 6 exist, 6 partial, 17 missing (Core `skills/`, `agents/`, `knowledge/`, eos CLI, `dist/`, `playbook-runtime`, SessionStart hook, routing table, project INDEX files, promotion queue…). `docs/architecture/stores-and-layout.md:42-71`. (C)
14. ~46 repeated-fact instances across 9 facts (README, architecture, ADRs, roadmap). 119 rule citations route through `rules-seed.md`. (P)
15. Stale statuses: `code-review` naming and "no v0" (`overview.md:42`, `designs/INDEX.md:8-9`), OD-2 notes (`rules/index.md:3,53`). (C)

### Strengths to keep
- Rule IDs cited, never restated; rule index with class/enforcement columns.
- Bindings + adapters per project: the right shape for "many adapters, one agent".
- Ledger + `validate` + `has` give resumability and idempotence (once item 2 is fixed).
- Human gates limited to irreversible or outward actions; defaults instead of stops before the go-ahead.
- Redaction and project-boundary hooks, tests offline and green.

## 4. Decisions for the owner

1. **Routing model.** A) enable model invocation for bug-resolution only, with a narrow description and the go-ahead gate as the safety net; B) keep slash-only and add a router table to the bootstrap that tells the model which `/command` to suggest; C) keep as is. Recommended: B now, A after field runs prove the gates hold.
2. **Runtime compression target.** A) SKILL ≤ 2.5k tokens and contract split into per-step sections loaded on demand (A2 ≤ 6k); B) only remove rationale and inline the codes; C) leave. Recommended: A, measured by A2/A3 before and after.
3. **Knowledge layer MVP before or after the field runs.** A) before: project `INDEX.md` + G-LEARN writes to a per-project queue; B) after the 0.8a run. Recommended: A, small (it makes bootstrap lines 4–5 true).
4. **Docs status.** Mark every target-state structure as `planned` vs `built` (one status column in stores-and-layout) instead of rewriting docs.

## 5. Proposed deliveries (each its own slice, defects first per R-DEL-03)

| # | Delivery | Size | Est. |
|---|---|---|---|
| 1 | Close runs at Finish + test | S | 30 min |
| 2 | `side_effect` discriminator in `has` + contract + test | S | 45 min |
| 3 | Reinstall playbooks; installer removes stale files; drift check in tests or pre-commit | S | 45 min |
| 4 | Bootstrap: make every line executable (router table or reword; INDEX/queue) + define the 17 terms in one glossary line set | S | 40 min |
| 5 | Knowledge MVP: project INDEX.md template, G-LEARN destination, convert archived memories of project a | M | 2 h |
| 6 | Runtime compression of bug-resolution (decision 2) | M | 2 h |
| 7 | Grade the pilot, then field run 0.8a against the baseline | M | owner-dependent |
| 8 | Docs status column; prune stale statuses | S | 45 min |

## 6. KPIs to track per run (from the ledger, no new tooling needed beyond a reader script)

Run success (ship sheet reached with G4.4 pass) · first-gate reach · owner turns (baseline 6) · wall minutes (72) · tokens (19.2M) · tokens before first gate · defaults taken · % claims confirmed · go-ahead reopen rate · review Critical+High per round · learning lines → knowledge entries.
