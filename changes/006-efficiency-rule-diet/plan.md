# 006 Efficiency and rule diet

Status: approved 2026-11-07. The owner chose "Novo plano 006 (Recommended)" and "Achados no plano (Recommended)". Size L ([R-DEL-05]): each slice still needs its own go-ahead sheet. Baseline: playbooks v0.4.3, commit `350e815`. The evidence of §3 was measured on v0.4.2 (`83f3d50`).

## 1. Goal and out of scope

**Goal:** playbook runs cost fewer tokens and produce shorter messages, with outcomes no worse. The rules we keep are the ones the harness does not already give, and none contradicts it.

**Targets.** Each is measured with the slice 0 KPIs on the fixture cases at the first human gate.
- **Tokens:** cumulative processed tokens fall by at least 30 %.
- **Turns:** fall by at least 25 %.
- **Output:** the median output rubric score is at least 4 of 5, and at most 10 % of output is removable.
- **Quality:** outcome assertions do not drop.

**Out of scope:**
- **Owned by plan 005, referenced, not copied ([R-SSOT-01]):**
  - the run-contract split into a core plus parts read on their trigger (slice 4);
  - the eval additions (slice 5);
  - the scripts that replace prose (slice 6);
  - the size budgets, including the 6,000-token S0 budget of its D8 (slice 8).
- A/B runs of pr-review and pr-feedback, which have no fixture case.
- Model-invoked activation, while every playbook is `draft` with `disable-model-invocation`.
- Switching on the harness hooks (`guard`, `session-context`, `route-hint`). That needs its own sheet ([R-SAFE-01]; plan 005 D4).
- Any push, PR or tracker write.

## 2. Decisions

| ID | Decision |
|---|---|
| D1 | Any change to a rule in `rules/core.md` or `rules/delivery.md` is listed rule by rule on slice 1's sheet and needs the owner's yes for each rule |
| D2 | While `guard.mjs` is not switched on in the harness settings, R-GIT-01 and R-OPS-01 keep their prose. A rule shrinks to a pointer only once its hook runs |
| D3 | Slices 2 and 3 edit `playbooks/_shared/run-contract.md` §0, §6 and §7, and slice 4 of plan 005 splits the same file. The plan that starts second rebases on the first one's commit. The owner picks the order at slice 2's sheet |
| D4 | A grader assertion about labels or format may change only on the owner's yes, never just to get green ([R-TEST-03]). Outcome assertions never change in this plan |

## 3. Evidence (2026-11-07)

Measured by session engineering-os-67. The data, the miner (`mine.mjs`), the grader report and the full report are in the Vault at `metrics/evals/efficiency/2026-11-07/`. That folder is local-only (`metrics/*/*/` is git-ignored), so this section is the durable record. **Confirmed** means measured from transcripts or files; **probable** means inferred, or from one run.

### 3.1 Context loading is sound
- **Load order (confirmed):** each reference loads at the step that names it, and re-reads stay at 0–2 per iteration of 10 runs. Iteration 5 had 9 and still needs a look.
- **Stability (confirmed):** three runs of the same bug case loaded the same 10 files (LL-08).
- **Playbook text (confirmed):** 21k–40k tokens per run, median about 29k, which is about 15 % of peak context. The S0 load is SKILL.md (3.8k–7.3k) plus `run-contract.md` (8.9k at v0.4.2, 9.5k at v0.4.3 `350e815`), against the 6,000-token budget of plan 005 D8, which `check.mjs` warns on as `s0-load`.
- **Growth from v0.3 to v0.4 (confirmed):** +8 % in text loaded.

### 3.2 Token cost comes from turns × context
- **Hidden cost (confirmed):** at the first gate, a run processes 1.7M–3.6M tokens over 20–34 turns, and 95–98 % of that is cache reads. The harness `total_tokens` (about 135k) does not show this. Full runs process 4M–15M tokens over 39–101 turns.
- **No batching (confirmed):** 1.00–1.09 tool calls per turn.
- **First turn (confirmed):** about 44k tokens in a subagent run and 80.8k in a session (`evals/baselines.md`), most of it harness and MCP content.
- **Batching probe (probable, n = 1):** one added line ("when tool calls do not depend on each other, issue them in the same turn; read several files with one call") cut turns from 34 to 23 and cumulative tokens from 3.5M to 2.4M on the bug-loans case. The diagnosis and the sheet were the same. The three unmodified runs varied by less than 5 %.

### 3.3 Output: about 24 % removable (probable; grader estimate over 16 artifacts)
- **Median rubric score:** 3 of 5.
- **Rubric pass rates:**
  - answer first: 13/16;
  - no duplication: 3/16;
  - slot fit: 6/16;
  - length: 13/16;
  - choices: 6/16.
- **Labels:** about 10 % of characters, up to 18 %.
- **The three waste patterns all trace to rule text:**
  - The final message repeats the sheet. Cause: contract §7, "repeats the Defaults line ... never only a pointer".
  - Status, time and "nothing changed" are stated 2–4 times. Cause: contract §6 and the template Time lines.
  - Labels sit on every line, sub-line and "none" line. Cause: contract §7.
- **Choices:** the go-ahead templates put the goal, non-goals and full AC list inside the choice items.

### 3.4 Rule density and conflicts with the harness
- **Directive count (confirmed):** a run carries about 220 normative directives. The contract has 123 and each SKILL.md 57–97, counting "never, always, must, every, only, do not, exactly". The IFScale benchmark (arXiv 2507.11538) finds that instruction-following degrades as the number of simultaneous instructions grows.
- **Skill-text contradictions (confirmed):** all seven runs reported some. The most frequent was G2 cleanup against R-OPS-01, in 5 runs. The current eval misses are mostly label and format rules.
- **Conflicts with the harness system prompt (confirmed by reading it):**
  - R-CTX-01 (hand off at a compaction) against "you don't need to wrap up early or hand off mid-task";
  - R-EVID-01 as applied per line against "state it plainly without hedging";
  - R-SCOPE-01 for size S against "when you have enough information to act, act".
- **Rules the harness or a hook already covers:**
  - R-OUT-01, except the Vault sync exemption;
  - R-AGT-01;
  - most of R-AGT-02;
  - R-GIT-01 and R-OPS-01, which `guard.mjs` covers but is not switched on (D2).

## 4. Slices

| Slice | Owns | Acceptance | Est. | Tokens |
|---|---|---|---|---|
| 0 Measurement | `tools/run-state/kpi.mjs` and its test, the eval report format (`docs/standards/evaluation/formats-and-runner.md`) | Failing test first, on a small transcript fixture. `kpi.mjs` reports cumulative processed tokens, turns, tool calls per turn, S0 tokens, peak context and final-message tokens, and matches reads by path suffix (lesson of 2026-11-07). New baseline on v0.4.3: 4 fixture cases × k = 3 at the first gate, variance under 10 % | 90 | ~1.6M |
| 1 Rule diet | `rules/core.md`, `rules/delivery.md`, `rules/index.md` | Under D1 and D2: the three harness conflicts are resolved (R-CTX-01 for size L at phase ends only; R-EVID-01 labels on reproduced, fixed and done claims; R-SCOPE-01 sheet for M and L, plan stated for S). Rules the harness already covers become one-line pointers. `check.mjs` is clean | 60 | — |
| 2 Fewer turns | run-contract §0 (one batching line), planned `tools/run-state/s0.mjs` and its test | `s0.mjs` does the mechanical S0 work (resolver, baseline, state init, budget line) and prints at most 10 lines. A/B on 4 cases × k = 3: turns −25 %, cumulative −25 %, outcome assertions not lower | 120 | ~2M |
| 3 Lean output | run-contract §6 and §7, the playbooks' `assets/` sheet templates | The final message points to the sheet instead of repeating it. The progress line is printed once per gate. Labels go in the Facts block and on reproduced, fixed and done claims. Choices stay under 2 lines, with the goal and ACs moved above them. The grader's rubric median is at least 4 of 5 and removable output is at most 10 % | 90 | ~1.6M |
| 4 Lean arm | an eval arm with a cut-down contract and SKILL.md, outcome-only graders under `evals/fixtures/*/cases/` | Lean against current, 4 cases × k = 3. The report says how much of the pass rate is outcome and how much is adherence, and what the plan 005 slice 4 split should keep | 120 | ~2M |
| 5 Harness diet | per-project harness settings (owner's machine) | The owner picks the MCP servers and plugins to switch off per project. `tools/baseline/baseline.mjs` shows the first-turn tokens fall by at least 10k | 30 | — |

**Order:**
1. Slice 0.
2. Slice 1, in parallel with slice 0 (docs only).
3. Slice 2, then slice 3 (D3).
4. Slice 4.
5. Slice 5 at any time.

Eval runs are scheduled with the other sessions so that they do not share the 5-hour account limit.

## 5. Log

| When | Slice | Result |
|---|---|---|
| 2026-11-07 | evidence | Efficiency eval: Phase A mined plan 004 iterations 3–5 (no new runs); Phase B ran 7 first-gate runs on a frozen `83f3d50` plus one output grader, about 1.08M tokens. Fixture copies and worktrees removed. Findings in §3 |
| 2026-11-07 | plan | Written on the owner's answers (§ status line) |
| 2026-11-07 | handoff | Owner: "Pode seguir em frente com seu plano"; slice 0 runs in a fresh session ("Sessão nova (Recommended)"); this plan committed alone ("Sim, commit local (Recommended)") |
| 2026-11-07 | D3 | Reported by session engineering-os-8f as owner-approved: plan 005 slice 4 (run-contract split) runs first. §2, §2a, §2b and §3 move to `shared/workspace.md`; the rest of §5, plus §6 and §7, to `shared/sheets.md`; §10 to `shared/knowledge.md`. Slices 2 and 3 rebase on 8f's commit and edit those files; nothing here edits `run-contract.md` until 8f reports that commit |
| 2026-11-07 | taken over | Owner-approved delivery in session engineering-os-96 took two items out of this plan: slice 2's batching line, now global in R-CTX-01 (the run-contract §0 copy is no longer needed), and a hand-off for any size at a slice end or topic change past ~200k context, never mid-task. That keeps slice 1's resolution of the harness conflict. The cockpit's ALR-CONTEXT now fires at min(200k, 80 % of the window). Baseline over all transcripts, last 24 h (confirmed): 13,464 API calls, 76 % with exactly one tool call; 2.44B cache-read tokens = 60 % of cost-weighted spend; calls past 200k context = 42 % of it; median first-call context 61k (main) and 45k (subagent). Slice 2's `s0.mjs` and its A/B stay here |
| 2026-11-07 | harness net | Compaction study, owner-asked ("cuidado para não compactar demais, uma regra de recorte é boa"). Observed (confirmed, 24 events): the harness auto-compacts an active session only at 966k–974k on a 1M window, and on resume after ≥64 min idle with ≥252k context (`idleCompaction`, precomputed), down to ~27–35k. Simulated over 7 days (508 transcripts, 21,312 calls, 708M cost-weighted; probable): a trigger at 200k saves 21.8 % but compacts 125 sessions, 52 of them within 15 calls of their end; 300k 15.6 %/51/14; 400k 10.3 %/23/9; 500k 7.2 %/11/0. So the 200k point stays a slice-end hand-off (R-CTX-01), and the net is `modelSettings.claude-opus-5-5.autoCompactWindow: 400000` in the owner's user settings (fires near ~390k). Re-measure with the cockpit's analytics after 3–5 days |

## 6. Handoff
- **Done:** evidence (§3) and this plan.
- **Left:** slices 0–5.
- **Next step:** slice 0's go-ahead sheet in a fresh session ([R-CTX-01]).
- **Open decisions:** D3 order against plan 005 slice 4; the per-rule answers of slice 1; the slice 5 server list.
