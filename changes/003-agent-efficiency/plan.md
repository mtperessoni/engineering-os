# Plan 003 — Agent efficiency and output (draft for the owner's yes)

Source: the 2026-11-06 audit (`REPORT.md`, `playbooks-3.md`, `docs-layer.md` in this folder). Size L: this file is the design-level plan; on the owner's yes it moves to `changes/003-agent-efficiency/plan.md` and each wave gets its own deliveries (R-DEL-01, R-DEL-05).

## 1. Thesis

The system's ceiling today is not model quality but four structural limits: it cannot **measure** itself (0 graded evals, 0 field runs), it cannot **route** (0/4 playbooks loadable by the model), it cannot **remember** (0 knowledge entries), and it **over-spends attention** (11–16k tokens of process text before the first gate, 72 opaque codes). The existing roadmap fixes these late and through a large CLI (Phase 1, 13 slices) before any measurement. This plan inverts the order: fix defects, build the measurement loop, then optimise only what the loop can see, and grant autonomy only on evidence.

Four principles:
1. **Measure before optimising.** No compression, routing or autonomy change ships without an eval run before and after.
2. **Deterministic where possible.** Anything checkable (state, idempotence, render, budgets, routing hints, project resolution) moves from prose into a script or hook; prose keeps only judgement.
3. **Runtime text is for the agent; design text is for humans.** One fact, one home; the agent loads only the step it is on.
4. **Autonomy is earned per playbook and per risk class**, by metrics, never by default.

## 2. North-star metrics and targets

Baseline = the recorded per-ticket median (10 bug sessions) and the audit measurements.

| KPI | Baseline | Target at plan end | Source |
|---|---|---|---|
| Owner turns per bug | 6 | ≤ 3 | ledger `answer` lines + transcript |
| Wall minutes per bug | 72 | ≤ 45 | ledger `ts` |
| Tokens per bug session | 19.2M | ≤ 10M | transcript usage |
| Root-cause correct on replay (vs fix commit) | unknown | ≥ 80 % | replay graders |
| First-gate reach rate (evals) | 2/4 at a sheet, 2 on exits not yet graded | ≥ 95 % (sheet or graded-valid exit) | eval runs, kpi.mjs |
| Eval pass rate (graders), pass^3 on gate cases | not graded | ≥ 90 % | eval runs |
| Tokens mandatory at playbook start | 10.9–12.4k | ≤ 6k | budget test |
| Tokens before first human gate | 13.1–15.9k | ≤ 10k | budget test |
| Routing accuracy (20-prompt set) | 0 % automatic | ≥ 90 % suggested correctly | routing eval |
| Knowledge hits per bug run | 0 | ≥ 1 | ledger `evidence` with `source: knowledge` |
| Invariants with mechanical enforcement | 2/13 | ≥ 7/13 | rules/index.md column |
| Installed = source | 0/4 | 4/4, checked every session | drift check |

## 3. Waves

Order: **W0 → W1 → (W2 ∥ W3) → W4 → W5**; W6 runs anywhere (doc-only). Each wave ends at a gate with its metrics; a wave that misses its gate stops for the owner (R-DEL-02).

### W0 — Correctness (defects first, R-DEL-03)  ·  ≈ 5 h
Smallest fix plus its test for each.

| # | Delivery | Fix | Test / evidence | Est. |
|---|---|---|---|---|
| 0.1 | Close runs | Contract §5 gains a Finish line inherited by all playbooks: write `status: done|partial|abandoned`, `next: END`, validate. Re-entry treats `partial`/`abandoned` as closed (aligns with branching-and-exceptions §5). | `ledger.test.mjs`: validate rejects a finished run without status; re-entry fixture | 40 min |
| 0.2 | Idempotence key | `side_effect` gets a required discriminator: `branch` for push/PR, `sha` for commit, `fix` or thread id for replies; `has` documented with it. | failing test first: second push of the same repo reads "not done" | 45 min |
| 0.3 | Install fidelity | Installer prunes files the source no longer has; reinstall all 4; drift check compares `eos-source-sha256` with source (test + a one-line SessionStart warning). | installer test with a stale file; drift check fixture | 60 min |
| 0.4a | pr-review / pr-feedback Highs | Round 2 re-entry when the PR head moved; G2.1 predicate accepts "not verified (flaky)" and "skipped by item 7"; baseline must end before a sheet is printed; worktrees removed before the sheet; `stop_at_min` after run creation; fallback review brief for pr-feedback. | eval cases of project a/b rerun (W1 harness) or walkthrough evidence | 90 min |
| 0.4b | feature-development Mediums | Run creation before intake; G-SLICE named as human gate; B answers re-render; go-ahead item 6 A/B fix; false AC-V claim removed. | same | 60 min |
| 0.5 | Truthful bootstrap | Every bootstrap line points at something that exists, or is reworded until W3/W4 builds it; settle "active project" (opened vs edited repo) in R-PROJ-01. C0 rule change: today vs proposed first (R-DEL-06). | link/target check over always-loaded files | 45 min |

**Gate W0:** 0 open High from the audit; installed = source 4/4; tests green.

### W1 — Measurement loop  ·  ≈ 10 h + owner time
Pulls roadmap 1.10 (spend), 1.11 (eval driver), 3.6–3.7 (replay graders and cases) forward, in reduced form.

| # | Delivery | Content | Est. |
|---|---|---|---|
| 1.1 | Grade the existing 12 eval cases | Run the graders over the pilot outputs; record pass/fail per assertion; scorecard v0.2 in Vault `metrics/evals/`. | 60 min |
| 1.2 | Minimal eval driver | Headless `claude -p` per case, isolated config dir, dry-run guard (no push/post), k = 3 trials, outputs + timing + tokens to Vault; one command reruns a playbook's cases. | 150 min |
| 1.3 | KPI extractor | Script reads `ledger.jsonl` + transcript usage and writes one KPI row per run (the §2 table); weekly summary file. | 90 min |
| 1.4 | Replay set | 3 historical bugs of project a (UI, BFF, both) at pre-fix commits with the fix commit as answer key; root-cause grader rubric. | 180 min |
| 1.5 | Field runs | 2–3 real tickets with `/bug-resolution` v0.2 (owner supplies tickets); KPI rows vs baseline. | owner-paced, ≈ 90 min each of agent time |

**Gate W1:** every playbook has a graded scorecard; replay accuracy and KPI rows exist. These numbers become the baseline that W2–W5 must beat.

### W2 — Context engineering of the runtime  ·  ≈ 8 h
Goal: same or better pass rate at ≤ 60 % of the tokens.

| # | Delivery | Content | Est. |
|---|---|---|---|
| 2.1 | Contract split | `run-contract.md` (3.3k words) becomes `shared/contract-core.md` (paths, state, gates, progress; ≤ 1.2k tokens, read at S0) plus `contract-baseline.md`, `contract-review.md`, `contract-outward.md`, `contract-pr-host.md`, each read at the step that uses it ("Read … now"). | 120 min |
| 2.2 | Runtime / design separation | Move rationale and history sentences out of SKILL.md and references into the design docs; a step keeps one "because" clause only when it changes a decision. DoD rows move from the design doc (marked *candidate*) into `references/dod.md`; the design links to it. | 90 min |
| 2.3 | Code diet | Replace internal codes with words where a code is used once; keep gate IDs; one `shared/codes.md` (≤ 40 lines) read at S0 defines the rest. Target ≤ 15 codes per runtime path, 0 undefined. | 60 min |
| 2.4 | Scripts for model-held checks | `run-state` tool gains: render check (stray `{`, `undefined`, empty labels), diff-vs-approved-file-list, elapsed/`X-BUDGET` check, evidence-gate evaluator for gates whose predicate is mechanical. Steps call the script instead of describing the check. | 150 min |
| 2.5 | Budget test | Test computes start and pre-gate token loads per playbook from the step "Read" lines; fails above 6k / 10k. | 45 min |

**Gate W2:** budgets met; W1 eval pass rate not lower; tokens per eval run down ≥ 30 %.

### W3 — Routing and adapter loading ("one agent, many adapters")  ·  ≈ 7 h
Uses the harness's native mechanisms instead of a custom runtime.

| # | Delivery | Content | Est. |
|---|---|---|---|
| 3.1 | Router table | Bootstrap's "load a playbook" line becomes a ≤ 12-line table: task signal (ticket key + defect words, PR URL of someone else, PR URL of mine + "comments", feature ask) → playbook command; the agent suggests the command, it does not load the skill itself while the playbook is `draft`. C0 rule change. | 45 min |
| 3.2 | SessionStart project resolution | Hook runs which-lite and injects `project: <id>` plus map pointers (≤ 100 tokens); which-lite learns multi-repo workspace folders (resolve from the PR URL or ticket key's repo, or list candidates). Pulls roadmap 1.8 forward in small form. | 120 min |
| 3.3 | Prompt hook for routing hints | `UserPromptSubmit` hook detects ticket keys and PR URLs of registered projects and adds a one-line hint naming the playbook. Deterministic, ~0 tokens when nothing matches. | 60 min |
| 3.4 | Maturity-gated invocation | Installer sets `disable-model-invocation` from `eos-maturity`: `draft` = command only; `experimental`+ = model-invocable. Before flipping a playbook: a 20-prompt trigger eval (should / should not), ≥ 90 % correct. | 90 min |
| 3.5 | Adapter catalog | One generated `adapters/INDEX.md`: capability (tracker, pr_host, tests, repro, workspace, ac_verify, review) → available adapters (skills, recipes, host procedures) → which projects bind them. Gives the agent and the owner one place to see "what plugs in where". | 120 min |

**Gate W3:** routing eval ≥ 90 %; project resolution correct in every registered repo and workspace folder.

### W4 — Knowledge layer MVP (the second brain)  ·  ≈ 8.5 h
Reduced form of roadmap Phase 2 (2.1–2.4, 2.10), on the existing knowledge-entry standard.

| # | Delivery | Content | Est. |
|---|---|---|---|
| 4.1 | Entry + index | `<Vault>/projects/<id>/knowledge/` with entries per `docs/standards/knowledge-entry.md`; a script generates `INDEX.md` (one line per entry: id, claim, tags). | 90 min |
| 4.2 | Learning destination | G-LEARN appends candidates to `knowledge/inbox.md`; a weekly `/eos-triage` command promotes, merges or drops them (≤ 15 min/week); a lesson that may hold elsewhere goes to `<Vault>/promotion-queue.md` for the owner. Makes bootstrap's learning-gate line true. | 90 min |
| 4.3 | Migrate project a's memories | Triage the ~70 archived memory files: keep environment gotchas, conventions, recurring root causes; drop ticket logs. ≤ 30 entries per batch, two batches. | 180 min |
| 4.4 | Retrieval in the loop | Playbooks look up the index at context map (step 7), diagnosis (step 12) and go-ahead risks; a hit is cited as an `evidence` line with `source: knowledge/<id>`. | 60 min |
| 4.5 | Retrieval eval | 20 real questions from past sessions → hit rate and reads per query; target ≥ 70 % hits, ≤ 3 reads. | 90 min |

**Gate W4:** ≥ 30 entries for project a; retrieval ≥ 70 %; at least one knowledge hit per field run.

### W5 — Enforcement and the autonomy ladder  ·  ≈ 6.5 h
Safety nets change only with the owner's explicit yes (R-SAFE-01).

| # | Delivery | Content | Est. |
|---|---|---|---|
| 5.1 | PreToolUse guard | Blocks `git stash/reset/checkout/restore/commit --amend` in shared trees, `taskkill /IM`, force push, edits outside the active project scope; each block names the allowed way. Raises mechanical enforcement from 2/13 to ≥ 7/13. Subset of roadmap 1.9. | 120 min |
| 5.2 | Autonomy ladder (ADR) | L1 suggest only · L2 two human gates (today) · L3 the go-ahead is auto-approved for a low-risk class (route S, `confirmed` survivor, ≤ N files, no safety net, no contract change), ship sheet still human · L4 PR opened as draft automatically, merge and deploy never. Promotion per playbook and project needs: ≥ 3 field runs, replay root cause ≥ 80 %, 0 gate violations, owner override rate < 20 % at the lower level. | 60 min |
| 5.3 | L3 for bug-resolution behind a flag | `project.yaml` `autonomy: 3` (C0 field), read at the go-ahead; the auto-approval writes an `answer` line with `verbatim: "auto (L3): <criteria met>"`. Rule change to R-SCOPE-01/02 shown as today vs proposed. Built only when 5.2's criteria are met for project a. | 120 min |
| 5.4 | Projects b and c readiness | Maps, review lens and EP-review on evidence (when a field run there asks an environment question; roadmap 2.9). | 90 min, on evidence |

**Gate W5:** guard green on its fixtures; L3 enabled only where the metrics say so.

### W6 — Docs diet (maintenance efficiency)  ·  ≈ 2.5 h, any time
| # | Delivery | Content | Est. |
|---|---|---|---|
| 6.1 | Built vs planned | One status column (built / partial / planned) in `stores-and-layout.md` and the architecture INDEX; fix the stale `code-review`, "no v0" and OD-2 statuses. | 45 min |
| 6.2 | Roadmap re-baseline | The roadmap records which of its slices this plan replaces, advances or strikes (§4); totals recomputed once there. | 60 min |
| 6.3 | Self-contained rules | Reword the 17 always-loaded rule lines that use undefined terms, or define the terms in ≤ 5 bootstrap lines, staying within the 1,200-token L0 budget (today 1,588; W0.5 and this delivery bring it under). | 45 min |

## 4. Mapping to the existing roadmap (owner decides in 6.2)

| Roadmap slice | This plan |
|---|---|
| 1.8 SessionStart, `eos which` | advanced, small form: W3.2 |
| 1.9 PreToolUse guard | advanced, subset: W5.1 |
| 1.10 transcript parser / spend | advanced, small form: W1.3 |
| 1.11 eval driver | advanced, small form: W1.2 |
| 1.1 CLI scaffold, 1.2 schemas, 1.4 index, 1.5 doctor, 1.7 profiles, 1.12 duplicate check | **deferred** until a KPI needs them; W0.3 (drift) and W2.5 (budget test) cover the urgent parts as tests |
| 2.1–2.4 memory triage and migration, 2.10 retrieval eval | advanced, reduced: W4 |
| 2.5–2.8, 2.11 | unchanged, after W4 on evidence |
| 3.1–3.2 runtime | replaced by W0.1, W2.1, W2.4 (scripts over a separate runtime) |
| 3.6–3.7 replay graders and cases | advanced: W1.4 |
| 3.8–3.12 extracted skills | unchanged, on evidence |
| 3.13–3.15 v1 and MVP exit | unchanged; W1–W2 metrics feed them |

## 5. Totals and sequencing

| Wave | Slice hours | With 35 % overhead | Deliveries |
|---|---|---|---|
| W0 | 5.7 | 7.7 | 6 |
| W1 | 8.0 + field runs | 10.8 + owner | 5 |
| W2 | 7.75 | 10.5 | 5 |
| W3 | 7.25 | 9.8 | 5 |
| W4 | 8.5 | 11.5 | 5 |
| W5 | 6.5 | 8.8 | 4 |
| W6 | 2.5 | 3.4 | 3 |
| **Total** | **≈ 46 h** | **≈ 62 h** | 33 |

Compared with the committed roadmap (≈ 138–152 h), this reaches measured routing, memory and autonomy in under half the effort, by deferring CLI breadth. Calendar at 8 h/week of OS time: ≈ 8 weeks. First measurable value: end of W1 (≈ 2.5 weeks). Payback check: after W2, compare the KPI rows with the 1.5–2 h/week saving the roadmap assumes; continue only if met or exceeded (same rule as OD-7).

## 6. Risks

| Risk | Mitigation |
|---|---|
| Compression (W2) drops a safety step | W1 gate cases (no edit before go-ahead, no outward action) must pass^3 before and after; budget test does not override them |
| Evals are synthetic and flatter the system | Replay on historical bugs with the fix commit as answer key, plus field runs; the KPI table uses field data only |
| Hooks slow every prompt | Each hook ≤ 200 ms on a no-match prompt, measured in its test; fail open on routing hints, fail closed on guards |
| Knowledge rots | `review_by` on each entry; weekly triage ≤ 15 min; retrieval eval rerun monthly |
| Autonomy granted too early | L3 only through 5.2's numeric criteria, per project, behind a C0 flag the owner flips |
| Client data leaks into Core through knowledge or adapters | Existing term hooks and gitleaks stay; knowledge lives only in the Vault project folders |

## 7. Decisions for the owner

1. **Approve the order** W0 → W1 → (W2 ∥ W3) → W4 → W5, W6 anywhere: A) yes B) with changes C) no.
2. **Roadmap re-baseline** (§4: defer the CLI-first slices): A) yes B) keep the roadmap and run this plan as a parallel track C) no.
3. **Routing model** (W3.1, W3.4): A) command suggestion now, model invocation per maturity after the trigger eval B) model invocation now for bug-resolution C) commands only.
4. **Autonomy ladder** (W5.2): A) write the ADR now, build L3 only on evidence B) not now.
5. **Guards** (W5.1, a safety net, R-SAFE-01): A) yes B) advisory only.
6. **Start**: A) W0 now (≈ 5.7 h, 6 deliveries, one PR each unless you choose otherwise) B) later.
