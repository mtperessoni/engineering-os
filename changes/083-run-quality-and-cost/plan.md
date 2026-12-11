# Plan 083: run quality and cost: trustworthy metrics first, then the main thread, fewer loops, accurate claims

Status: draft, design review 1 done (0 Critical, 7 High, all taken into this version), waiting for the owner's yes. Size L ([R-DEL-05]): a step 0 and six slices that cross `tools/` and three playbooks.

**Request** (Portuguese, translated): "Create a plan and act as a senior AI engineer, giving directions to improve all these metrics and get more accurate results: acceptance at the first pass, faster runs, more efficiency, fewer tokens, the same work with more accuracy in much less time."

**Evidence:**
- The run audit `run-audit-20261211-54d2` of project a, 2026-11-19 to 12-11. Its run folder is in the Vault: `sheets/findings.md`, `report.md`, `work/analysis.md`, `work/cases/`. Project data stays in the Vault; this plan cites counts only.
- The practice-watch digest [2026-12-11](../../docs/research/practice-watch/2026-12-11.md).
- Plans [075](../075-short-change-speed/plan.md), [081](../081-lighter-runs/plan.md) and [082](../082-final-verification-lighter/plan.md).

## Why

- **The instrument is wrong more often than the agent** (probable, judges):
  - The outcome metrics misread 8 of the 10 judged runs. first_failure lands on owner-approved deviations or designed routes in 6 runs. A stop to ask the owner, or the product failing its test, is counted as rework in 3 runs. A first-pass yes hides a correction or a design miss in 2 runs.
  - The project view mixes playbooks, so one playbook's designed stops raised the project's rework from 7% to 40% (confirmed).
  - R-SCOPE-01 is `unknown` in 42 of 54 runs with no breach found (confirmed), and `phase_cost` is missing in 45 of 46 derived lines (confirmed).
- **The main thread is the money, and its context comes from the session, not the run.**
  - The main thread carried 64 to 72% of a bug run's money (plan 075, confirmed there).
  - Bug-resolution main-thread tokens went from about 27M to 47M per run (probable: the run's total minus its sessions' subagent tokens, which is off for sessions that several runs share; S1 measures it per phase).
  - A 10-minute pr-review run peaks near 365k tokens of context, as the 2-hour runs do, so the peak is the shared session's (probable).
- **Bug-resolution cost almost doubled**, 2026-11-09 to 11-18 against 11-19 to 12-11 (confirmed): median $14.97 to $28.04, active minutes 84 to 117, subagent tokens 11M to 32M. Reproduction and proof loops took over 10% of 4 of 6 judged bug runs (probable).
- **Accuracy fails where the owner sees it** (probable, judges):
  - a claim labelled confirmed that its evidence contradicts (4 of 10);
  - an owner correction (5 of 10);
  - a design value shipped off the frame (1, an escaped defect against P-DESIGN).
- **What already works, and must not be lost** (probable, judges): the right cause and change in 9 of 10, and asking instead of guessing in 10 of 10.

## How we work (the senior engineer's directions)

1. **Fix the instrument before tuning the system.** No decision rests on today's first-pass, rework or escaped-defect numbers. S1 makes them read runs right.
2. **Spend effort where the money is.** The order is:
   - the main thread and its session (S2);
   - reproduction and proof loops (S3);
   - records, already cut by plan 081.

   Review is out of bounds (owner memory: the review cost is accepted).
3. **Deterministic before probabilistic.** A tool computes what prose would ask the model to remember. A check reports and never blocks a run (owner memory). A judgment that needs reading free text stays with the audit's judges, not with code (EDD §4).
4. **Measure honestly at our volume** (about 20 runs per playbook in 3 weeks):
   - **Decision metrics** are continuous and per run: USD, active minutes, main-thread and subagent tokens, minutes per phase, owner turns. They are read as cohort medians with an interval at about 10 runs per cohort, and only a change larger than the interval is claimed.
   - **Guard metrics** are rates: first-pass, J1, J3, J8. They are read for direction only, pooled over two audits (30 runs or more). A guard that drops beyond its interval stops the slice that caused it.
   - **Escaped defects** are a quarterly trend, never a slice's proof.
5. **Cohorts by Core commit.** A slice's effect is read on runs started after its commit, against the runs started after the latest earlier Core change: since 12-09, plans 075 to 082 and the tier fix, never the 11-19 window. Deltas across several changes are logged as joint.
6. **One change, one red check.**
   - A code change lands with a unit test that fails at its base ([R-TEST-01]).
   - A playbook text change is proven by the field gate (EDD §2 step 5) on its next runs, because a full replay of a $28, 2-hour playbook three times per arm is not worth its cost.
   - Cases built from project a are scrubbed (no ticket key, term or text) before they enter Core's `evals/`.

## Targets

| Metric | Role | Now | Target | Readable at |
|---|---|---|---|---|
| Bug-resolution median USD per run | decision | $28.04 (11-19 to 12-11); restated by S1 for the cohort since 12-09 | $20 or less after S2 and S3 together | 10 runs per cohort, interval reported |
| Bug-resolution main-thread tokens per run | decision | 47M | 30M or fewer after S2 | 10 runs |
| Bug-resolution subagent tokens per run | decision | 32M | 20M or fewer after S3 | 10 runs |
| Reproduction-phase minutes (G1 window, `phase_cost`) | decision | restated by S1 | -30% after S3 | 10 runs |
| Owner turns per run (median) | decision | bug 6, feature 3 | no rise | 10 runs |
| Metric fidelity (judges' M1; owner confirms the reference labels) | decision | 2/10 | 9/10 or more after S1 | the next audit's sample |
| First-pass acceptance per playbook (S1's corrected reading) | guard | restated by S1 | no drop; 70% for bug-resolution as the field-metrics bound | 30 runs |
| J1 right cause and change | guard | 9/10 | 9/10 or more | 2 audits |
| J3 confirmed claims backed | guard, then decision after S4 | 6/10 | 9/10 or more | 2 audits |
| J8 owner corrections | guard | 5/10 fail | 2/10 or fewer | 2 audits |
| Escaped defects per done run (a judge's reading) | trend | 0.12 (uncorrected) | 0.05 or fewer | a quarter |

## Step 0 (now, about 5 minutes, before any slice)

Run `node tools/eval/collect.mjs derive --projects <Vault>/projects --project a --since 2026-11-19`. A later re-derive with no transcript keeps `phase_cost` and `owner.unprompted` (`collect.mjs` 896-915). The transcripts of 11-19 onward expire from about 12-19. It changes no code, only the Vault's derived lines.

## Slices

Each slice is one delivery with its own decision sheet ([R-SCOPE-01]), one independent review ([R-REV-01]) and the full suite once at its HEAD ([R-TEST-02]).

1. **S1 Trustworthy metrics** (about 2.5 h, size M; must land before about 12-19, for the R-SCOPE-01 edit lists).
   - First, the owner confirms or corrects the 8 M1 verdicts of the audit as reference labels (about 10 minutes), so the fixtures are not graded by the same unvalidated judge.
   - `tools/run-log/outcomes.mjs` reports three outcomes per playbook, not two:
     - **first-pass**;
     - **stopped to ask**: a gate `fail` followed by a `waiting` gate line with a `sheet`, read from the line order, so no new ledger field and no copy of playbook routes ([R-SSOT-01]);
     - **rework**: a gate failed and came back.

     A bug-resolution "not reproduced" stop stays visible as stopped-to-ask, never hidden.
   - `first_failure` (in `collect.mjs`) skips a deviation step whose run holds an owner answer between the deviation and the previous gate.
   - Owner turns outside answer lines are reported beside first-pass as an upper bound, never folded into it.
   - A later run of the same subject is reported as a follow-up, not an escaped defect. The defect reading moves to the audit judges.
   - R-SCOPE-01 passes early writes under the run folder or to ignored or untracked paths of a detached reproduction tree. A shell write with no path stays `unknown`.
   - The run-audit default sample keeps contract fails, draws unknowns at random and records the seed.
   - Then re-derive, and write `measure/baseline.md`: per playbook and Core cohort, the decision and guard metrics with their intervals.
   - **Done when:** the fixtures from the 8 runs pass and each fails at its base; outcomes print the three outcomes per playbook; `measure/baseline.md` holds the cohort since 12-09.
2. **S2 Main thread and session** (measure, then build; about 2 h, size M).
   - **Measure**, from S1's data:
     - the main thread's tokens per phase;
     - the peak's source, whether the shared session or the run;
     - monitor wakes and their re-read cost (one run lost 135 minutes to 9 timeouts);
     - the launch model since the tier hook ff27da0 asks the owner.
   - **Build** the top one or two levers on the owner's pick. Candidates:
     - one run per fresh session, resumed from `state.yaml` ([R-CTX-01], EFF-22: today the first progress line only suggests it);
     - fewer, longer monitor wakes in the main thread;
     - the balanced tier at launch, already asked by the hook, measured here.
   - **Done when:**
     - `measure/main-thread.md` ranks the causes with their share of the money;
     - each built lever has its test, red at its base;
     - the next 10 bug runs read main-thread tokens and USD against the baseline with an interval.
3. **S3 Reproduction discipline** (about 1 h, size S; text in bug-resolution).
   - A probabilistic hunt (a rare or timing condition) gets a small attempts budget. When it is spent, the run stops early on the reproduction sheet and offers the forced variant as an option for the owner to choose. This keeps `reproduction.md`'s rule that a forced race is the owner's call and does not count as a reproduction on its own.
   - The reproduction performs the ticket's clicked steps. A shortcut route (URL, local app) needs an owner answer.
   - The same-HEAD suite rerun is not built here: plan 082 already removed it. Recount `same_proof_same_head` on post-082 runs first, and act only if it persists.
   - **Done when:** the field gate passes on the next 10 bug runs: reproduction-phase minutes and subagent tokens against the baseline, with J1 and first-pass not dropping beyond their intervals. A scrubbed case per rule enters `evals/bug-resolution/`.
4. **S4 Evidence integrity** (about 45 minutes, size S; code).
   - The label check inside `append --check` also flags a record in `verification/` or `evidence/` that cites an evidence ID whose newest line is `refuted`, and a `confirmed` label over it. It reports and never refuses (GE-01).
   - **Done when:** a unit test from the audit's ticket-tester case fails at the base and passes after.
5. **S5 Design parity at validate** (about 30 minutes, size S; text in feature-development).
   - The validate sheet shows the frame's value beside each option that touches a bound value. Parity rows compare with the frame, never with a review suggestion.
   - **Done when:** the field gate passes on the next 5 feature runs with a bound design (no parity row off the frame without an owner answer), and a scrubbed case enters `evals/feature-development/`.
6. **S6 Close the loop** (owner time over two audits, plus the next audit).
   - The S1 and S4 tests and the S3 and S5 cases join the regression set.
   - Calibration: about 50 blind labels per judge for J3 and J8, gathered over two audits, so `calibrate.mjs` can hold a test set of at least 10 passes and 10 fails. "Blocking" then means the eval gate, never a run.
   - The next `run-audit` reads each target by cohort.
   - **Done when:** the regression set runs green with the new cases, and the audit fills the Targets table with each row met, not met, or inside the interval.

**Order.**
1. Step 0 now.
2. S1 before about 12-19.
3. S2 next, because it holds the largest share of the money.
4. S3, S4 and S5 are small and independent: S4 and S5 can share a session, and S3 follows S2 so its cohort is clean.
5. S6 runs with the next audits.

## Done when

1. Step 0 ran before the transcripts expired. S1's fixtures pass, and the next audit's M1 is 9 of 10 or more against the owner's labels.
2. S2's measurement ranks the main thread's cost causes, and every lever the owner picked is built and read against the baseline with an interval.
3. S3, S4 and S5 landed with their red test or their field gate, and no guard metric dropped beyond its interval in their cohorts.
4. The Targets table is filled by the audits, each row met, not met or inside the interval.

## Out of scope

- `review-standards.md`, the review brief and review rounds (owner memory: review cost accepted).
- Any proof bar ([R-PROOF-01]) and any safety net ([R-SAFE-01]), including whether a forced race may pass G1.
- Blocking a run on a metric (owner memory).
- Scheduled audits or evals (owner memory: maintenance is manual).
- Finding 3 (tier: watched, already falling), finding 7 (sheet options: watched) and finding 8 (environment gaps: project data).
- Project a's knowledge entry that contradicts R-OPS-03: a project fact.
- The practice-watch digest: committed on its own, not inside a slice.

## Open questions

1. **S1's reference labels:** the owner confirms the 8 M1 verdicts (about 10 minutes). Recommendation: yes; without it S1 is graded by an unvalidated judge.
2. **S2's levers:** chosen after its measurement, on its own sheet.
3. **Calibration in S6:** about 50 blind labels per judge over two audits. Recommendation: J3 first, because it is the one the label check (S4) can back with code.

## Log

- 2026-12-11: plan drafted from the run audit and the practice-watch digest.
- 2026-12-11: design review 1, independent, deep tier: 0 Critical, 7 High, 5 Medium, 1 Low. All were taken into this version:
  - targets split into decision, guard and trend metrics, with the volume each needs;
  - cohorts from the latest Core change;
  - the cost target moved to S2 and S3 together, with S2 on the main thread first;
  - S3 no longer forces a race past G1, and offers the forced variant on the sheet;
  - S1 reads stopped-to-ask from the line order, with no route copy;
  - field gates replace full replays for text changes;
  - Step 0 added;
  - the same-HEAD item dropped after plan 082;
  - calibration sized at about 50 labels per judge;
  - the owner confirms the reference labels first;
  - the digest is committed apart.
- 2026-12-11: the owner confirmed the 10 M1 verdicts of the audit as reference labels (`evidence/labels.jsonl` of the audit, `source: owner-after`), and asked to implement every slice, commit and push. Built in one delivery:
  - Step 0: derive ran (55 runs) before the transcripts expire.
  - S1: `outcomes.mjs` reads three outcomes per playbook, follow-ups and the owner-turn upper bound; `collect.mjs` skips an owner-answered deviation in `first_failure`, classes early edits (`classifyEdits`: new from the Write result or git, ignored, outside, tracked, gone), fails a tracked edit and passes a new or ignored file; run-audit samples by contract fails and draws unknowns. `measure/baseline.md` holds the cohorts. R-SCOPE-01 unknowns moved only 43 to 42: the early files sat in reproduction trees deleted after the run, and most unknowns are shell commands with no resolvable target.
  - S2: measured only (`measure/main-thread.md`): the deep-tier main thread (31 of 36 runs, 46% of main-thread money at Sonnet), record calls (47% of main calls) and late phases at peak context (29%). The levers wait for the owner's pick.
  - S3 and S5: text in `reproduction.md`, `steps.md` step 11 and `assets/validate.md`; scrubbed cases `evals/bug-resolution/rare-failure-repro/` and `evals/feature-development/design-values-at-validate/`. Their field gates read the next 10 bug and 5 feature runs.
  - S4: `refutedCitations` warns on validate and every append, and the label check reports a confirmed label over refuted records.
  - S6: regression cases `metric-misreads-the-run` and `confirmed-over-refuted` (suite 11/11). Calibration labels stay with the owner over the next audits.
