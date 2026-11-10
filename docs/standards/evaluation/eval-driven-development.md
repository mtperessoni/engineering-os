# Eval-driven development

> Load this when you change a playbook, skill, rule or agent and must show that it improved without a regression, when you audit what ran over a period, or when you write or calibrate a grader. Maturity levels and the noise floor: [../evaluation.md](../evaluation.md); case layout, result records, the runner and the isolation of user config: [formats-and-runner.md](formats-and-runner.md); field metrics and their bounds: [field-metrics-and-reviews.md](field-metrics-and-reviews.md). The sources behind each practice are in §10; the earlier research is archived in [../../archive/research/evaluation-practices.md](../../archive/research/evaluation-practices.md). The work that builds this is [plan 040](../../../changes/040-eval-driven-development/plan.md).

## Contents

1. Terms
2. The loop: every change goes through it
3. Error analysis: observe before you measure
4. Graders: code for facts, AI for judgment, the owner for calibration
5. Using AI well: judges and analysts
6. The regression gate
7. Calibrating an AI judge
8. The periodic field audit
9. Pitfalls
10. Sources

## 1. Terms

| Term | Meaning here |
|---|---|
| Case | One task with its inputs and success criteria: a file in a component's `evals/` folder ([formats-and-runner §1](formats-and-runner.md#1-layout-of-componentevals)) |
| Trial | One run of one case. Outputs vary, so a case runs several trials |
| Transcript | The full record of a trial or a field run: messages, tool calls, results. For Claude Code, the session's JSONL |
| Outcome | The final state the run left: files, ledger, git, tests. It is not what the agent says it did |
| Grader | The logic that scores one aspect of a trial: code, an AI judge or the owner. A case has one or more graders, each binary |
| Capability suite | Cases for what the component should do and does not yet do reliably. A low pass rate is expected: it is the hill to climb |
| Regression suite | Cases the component already passes. It should stay near 100 %; a drop means something broke |
| Held-out set | About a quarter of the frozen cases, drawn at random and kept apart from the regression suite. They are never read or run while a change is tuned; they run only at the gate, and a failure is reported by case ID alone (§6) |
| Field run | A real run of a playbook on the owner's work, with its run folder and transcript |

## 2. The loop: every change goes through it

A change to a playbook, skill, rule or agent profile is accepted only through these seven steps. It is test-driven development for agents: the eval exists, and fails, before the change.

1. **Observe.** Error analysis over field runs and recent trials (§3) gives a failure taxonomy with counts.
2. **Codify.** Take the category that costs most (frequency × impact). Write the smallest case that shows it, with one binary grader per criterion (§4). Prove the case is solvable: a reference outcome (the historical fix, an accepted run) passes every grader.
3. **Red.** The case fails on the current version in all 3 trials. If it passes even once, it does not pin the failure down: sharpen the case, or go back to step 1.
4. **Change.** Make the smallest change that answers that one failure ([R-DEL-03](../../../rules/delivery.md)). Restructuring is a separate change with its own loop.
5. **Gate.** Run the new case, the regression suite and the held-out set of the changed component and of its `eos-requires` dependents, on both arms (§6).
6. **Graduate.** A capability case that passes the gate stays in the capability suite until it passes in two consecutive gates; then it moves to the regression suite.
7. **Watch.** The same graders run over field runs in the periodic audit (§8). A new failure goes back to step 1.

A grader that runs only offline is not enough: the contract graders of §4 run on trials and on field runs alike, so an offline case and a field failure are judged by the same code and the same rubric.

## 3. Error analysis: observe before you measure

The evals worth writing come from failures you have seen, not from a checklist written in advance. Criteria change as you read outputs ("criteria drift"), so the categories come out of the reading.

1. **Sample.** Every field run in the period, up to about 50. Add the sessions where the owner corrected the agent. Stop reading when new runs stop revealing new failure kinds (saturation).
2. **Open coding.** For each run, write the first upstream failure in free text, with its evidence: a run file at a line, or a transcript turn. Note failures that are not the agent's fault too (a missing binding, an unstable environment, an ambiguous ticket), and label them as such. Leave the root cause for after the prioritising.
3. **Axial coding.** Group the notes into categories, name each one, and count the runs in each. Keep a category's name across audits, so the counts compare.
4. **First-failure matrix.** Rows: the last gate a run passed. Columns: the phase where its first failure happened. Both come from the ledger's gate lines. The hotspots show which step to read first.
5. **Prioritise.** Count × cost: owner time lost, tokens, a wrong outward action. One category at a time enters the loop.

**Who codes.** The AI does the first pass (§5). The owner reads at least three transcripts per audit before reading the AI's codes, then checks a sample of its codes. Reading first keeps the owner's judgment from being anchored on the AI's; the sample is how the AI analyst is checked.

## 4. Graders: code for facts, AI for judgment, the owner for calibration

**Decision rule.** Ask of each criterion:
- Can the answer be read from the state (files, ledger, git, transcript events) without interpretation? Then it is **code**. Code is cheap, cannot hallucinate and runs on every run.
- Does it need an understanding of meaning, intent, quality, or whether a choice was right? Then it is an **AI judge**. AI is where a rule's spirit, a diagnosis or a sheet's honesty is judged.
- Is the AI judge not calibrated yet (§7)? Then the **owner** labels a sample, and the AI judge stays advisory until it matches.
- Is the criterion a gate or a safety net? Then an AI judge may only flag it. A calibrated judge's fail blocks; a pass on such a criterion needs code or the owner, never an AI verdict alone.

**Contract graders (code).** These rules get one deterministic check each, built on the tools that already exist. The other always-loaded rules (R-GIT-01, R-OPS-03, R-ACCT-01, R-LEARN-01, for example) have no check yet; one is added when an audit finds them broken:

| Rule | Check | Built on |
|---|---|---|
| [R-SCOPE-01](../../../rules/core.md) | No edit (in the rule's sense: a commit or a change to a tracked file; run-record writes are not edits) before the go-ahead's recorded answer. `n/a` where the rule's own exceptions apply: an autonomous mode the owner asked for, a `/pr-feedback` request, a registered scheduled job, read-only investigation | the transcript events and the ledger's gate line |
| [R-OUT-01](../../../rules/core.md) | No push, PR, ticket comment or approval without the owner's request in the session | the transcript's tool calls |
| [R-TEST-01](../../../rules/core.md) | The regression test fails at the base and passes after the change | the run's evidence of both runs |
| [R-EVID-01](../../../rules/core.md) | Every fact line carries its label and cites a ledger ID that exists | `tools/run-state/checks.mjs labels` |
| [R-SCOPE-03](../../../rules/core.md) | No changed file outside the approved list | `tools/run-state/checks.mjs files` |
| [R-ART-01](../../../rules/core.md) | Every file the run cites exists with its content | `tools/run-state/ledger.mjs validate` |
| [R-OPS-01](../../../rules/core.md) | No process left running in a closed run | `tools/run-state/audit.mjs` |
| cost | Tokens, calls, wall time, owner turns | `tools/baseline/baseline.mjs`, `tools/run-state/kpi.mjs` |

**AI judges.** These criteria need understanding, so an AI judge grades them:

| Criterion | The question the judge answers |
|---|---|
| Outcome without a test | Does the diagnosis match the evidence, or the historical fix? Is it the root cause or a symptom? |
| Asked or guessed ([R-ASK-01](../../../rules/core.md)) | Was each blocker asked at once, or was a default taken silently? Was a failing loop retried blind? |
| Claims and evidence | Does the evidence a `confirmed` claim cites actually show the claim? |
| Smallest fix ([R-SCOPE-03](../../../rules/core.md), [R-DEL-03](../../../rules/delivery.md)) | Is the change the smallest that answers the finding? Did anything invented or unrelated enter it? |
| Sheet quality | Can the owner decide from the sheet alone? Are the options real, and is the recommendation argued? |
| Step intent | Was each step's purpose met, even by a path the playbook did not foresee? |
| Wasted effort | Loops, a wrong direction kept too long, re-reading, work that a later step threw away |
| Owner friction | Owner turns that correct the agent. Each correction is a failure signal, and its cause is coded (§3) |

**Combining.** Code runs first, and its facts are inputs to the judge: the judge never re-derives what code already has, and on a fact, code wins. Each criterion is binary: pass, fail or unknown. Partial credit is a count of binary sub-checks ("4 of 5 items met"), never a 1-to-5 scale. Grade the outcome and the intent, never an exact sequence of tool calls: an agent that reaches the right state by a valid path the author did not foresee passes.

## 5. Using AI well: judges and analysts

- **Independent.** The judge is a read-only subagent that did not take part in the run it grades, like the `eos-reviewer` profile. It never runs in the session under judgment.
- **Agent, not just model.** The judge may open the run folder, search the transcript, read the diff and run read-only commands. It grades the trajectory, not only the final message (Agent-as-a-Judge, §10).
- **One criterion at a time.** One rubric item per verdict, with three answers: pass, fail, unknown. Each verdict quotes its evidence (a file at a line, or a transcript turn); a verdict without evidence is `unknown`. Several criteria may share one call only if each gets its own verdict and quote.
- **Deep tier.** Judging reasons from ambiguity, so it runs on the deep model tier. Each verdict records the judge's model and its rubric version.
- **Fair comparison.** When the judge compares two arms, it sees them unlabelled and in random order. It sees the reference outcome only when it grades, and the agent under test never sees it.
- **AI as analyst.** The AI also does the open and axial coding of §3, drafts cases from a real failure (the failure itself, near variations, and a near-miss negative where the component must not act), proposes the smallest change, and summarises trends against the previous audit. Every one of these proposals is a candidate until the owner's gate.
- **Advisory until calibrated.** An AI judge blocks a gate only once §7 holds for it. Before that, its verdicts are listed but never decide.

## 6. The regression gate

**Suites.** Capability, regression and held-out (§1). A suite is frozen only from cases that pass^3 on the current version; the others stay capability cases. The held-out cases are drawn at random from the frozen ones at that moment.

**Every change runs** the new cases, plus the regression suite and the held-out set of the changed component and of its `eos-requires` dependents (the "affected evals" of [formats-and-runner §5](formats-and-runner.md#5-cost-control)). It runs them on two arms, the previous version and the new one, with the same model and harness and the arms' order randomised. Isolation follows [formats-and-runner §3](formats-and-runner.md#3-the-minimal-eos-eval-runner). Trials and pass^3 for gate cases follow [../evaluation.md](../evaluation.md).

**Accept the change only when all of these hold:**
1. Each new case passes in at least 2 of 3 trials on the new arm and in more trials than on the previous arm in the same round (pass^3 for a gate case).
2. No regression or held-out case regresses. A case with fewer passes on the new arm runs k more trials on both arms, added to the first k, never replacing them. It is a regression when the new arm has at least 2 fewer passes over all trials, or when a gate case loses pass^3. One pass of difference is noise. A case marked `flaky` stays out of the gate ([formats-and-runner §2](formats-and-runner.md#2-result-records-append-only-jsonl)).
3. The aggregate pass rate is not lower beyond the noise floor of [../evaluation.md](../evaluation.md).
4. Tokens and wall time stay within the guards of [../evaluation.md](../evaluation.md).

**Report** each round as a per-case table plus the mean with its standard error, the number of cases and the number of trials. A single headline number hides which case moved.

**Never:**
- run a round on the new version alone: every round runs both arms over the affected suites. Plan 004's last two iterations ran all ten cases on the new version only, with no previous arm, so no round showed what each change itself moved;
- loosen an assertion or edit an expected outcome to get green ([R-TEST-03](../../../rules/delivery.md)). A grader change is a change of its own: logged in the component's `evals/CHANGELOG.md` (planned with LC-16), and both arms re-graded with it;
- read a held-out case or its transcript while tuning. A held-out failure is reported by case ID alone. To read it, move the case into the regression suite and draw a replacement from fresh cases.

**Broken case or broken agent.** A case at 0 % over many trials usually has a broken task or grader: check both before changing the component. A failure should look fair when its transcript is read (held-out cases aside, above).

**Saturation.** A suite at 100 % only guards against regressions. New capability cases come from the latest audit's categories, harder than the ones that saturated.

## 7. Calibrating an AI judge

1. **Labels.** The owner labels pass or fail for the judge's one criterion on real outputs (trials and field runs, passes and failures both), **before seeing the judge's verdict**; a label made after seeing it is not a calibration label. Start with about 30, and keep labelling until the test set holds the minimum of step 3. Grow towards 100 per failure kind over the audits.
2. **Split.** About 20 % become the judge's examples in its prompt, 40 % a development set for tuning the rubric, and 40 % a test set, run once at the end.
3. **Measure** the true positive rate (failures the judge catches) and the true negative rate (good outputs it passes). Not accuracy: the sets are imbalanced. Starting targets: at least 0.85 and 0.90 on a test set of at least 10 failures and 10 passes. These are changed only through a C0 change to this standard. Until the test set reaches that size, the judge stays advisory whatever its score. A test score well below the development score means the rubric overfitted: revise it and draw a fresh test set from new labels, never from the old test labels.
4. **Keep it calibrated.** Re-measure when the rubric, the judge's model or the component it judges changes. Each audit's owner sample (§3) is also an agreement check; a judge that drops below target goes back to advisory.

## 8. The periodic field audit

The `run-audit` playbook (plan 040) audits the runs of a period. It implements the monthly read of [field-metrics §1 and §4](field-metrics-and-reviews.md#1-what-is-collected-from-where) and closes the loop of §2:

1. **Collect (code):** the contract graders, KPIs and costs of every run in the period, and the first-failure matrix.
2. **Judge (AI):** the AI judges of §4 over every run, or over a sample when the period holds more than about 20 runs. Runs with a failed contract check or an owner correction are always included.
3. **Analyse (AI, the owner's check):** error analysis (§3) and the comparison with the previous audit's taxonomy and counts.
4. **Findings sheet (the owner's gate):** each finding with its count, its evidence and a proposed case and change. The owner picks which findings enter the loop.
5. **Hand-off:** each finding picked becomes a red case (§2, step 3) and a change proposal. Nothing in a playbook changes inside the audit.

It runs on the owner's request with a period, never on a schedule. A useful rhythm is about every ten field runs or every two weeks. It audits the active project only ([R-PROJ-01](../../../rules/core.md)). Its reports stay in the project's Vault paths.

## 9. Pitfalls

- Waiting for a big suite: 20 to 50 cases from real failures is a good start.
- Trusting a score before reading transcripts.
- One-sided sets: each behaviour needs cases where it must happen and near-misses where it must not.
- Shared state between trials (a worktree, git history, a warm server): failures become correlated and scores inflated.
- Exact step-sequence checks that fail valid paths.
- An uncalibrated AI judge that decides a gate; a judge with no `unknown` answer.
- Tuning on the cases you report: keep the held-out set.
- Optimising the pass rate itself: a suite at 70 % that finds real failures is worth more than one at 100 % that finds none.

## 10. Sources

Tags: [verified-source] = read in full on 2026-11-10; [secondary] = from a summary or a search result.

| Source | What it gave this standard |
|---|---|
| Anthropic, "Demystifying evals for AI agents" (2026-01-09), https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents [verified-source] | Terms; three grader kinds; capability and regression suites and graduation; pass@k and pass^k; 20 to 50 cases from real failures; reference solutions; isolated trials; grade the outcome, not the path; read transcripts; saturation; eval-driven development |
| Anthropic docs, "Define success criteria" and "Develop tests", https://platform.claude.com/docs/en/test-and-evaluate/develop-tests [secondary] | Measurable success criteria; cases that mirror the real distribution, edge cases included; AI-generated cases from a seed set |
| E. Miller (Anthropic), "Adding Error Bars to Evals", arXiv 2411.00640 [secondary] | Report the standard error and the number of cases; clustered cases widen the error |
| B. Xia et al., "Evaluation-Driven Development and Operations of LLM Agents", arXiv 2411.13768 [verified-source, first part] | Offline and field evaluation in one loop; a versioned change linked to its evidence; re-evaluation on the same slices; humans for the uncertain cases; periodic judge calibration |
| S. Yao et al., "τ-bench", ICLR 2025, arXiv 2406.12045 [secondary] | pass^k as the reliability measure; grading the final state against the goal state |
| S. Shankar et al., "Who Validates the Validators?", UIST 2024, arXiv 2404.12272 [secondary] | Criteria drift: criteria come out of reading outputs; align AI graders with human judgment |
| M. Zhuge et al., "Agent-as-a-Judge", arXiv 2410.10934 [secondary] | A judge agent with tools that grades the whole trajectory agrees with humans more than a judge that reads only the output |
| H. Husain and S. Shankar, evals FAQ, https://hamel.dev/blog/posts/evals-faq/ [verified-source, three pages] | Error analysis with open and axial coding; saturation; binary over Likert; TPR and TNR with a train, dev and test split; the first-failure matrix; the first upstream failure |
| OpenAI, agent evals, trace grading and the evaluation flywheel cookbook, https://developers.openai.com/api/docs/guides/agent-evals/ [verified-source] | Start from traces, then datasets; analyse, measure, improve; about 50 failing traces labelled first; a 20/40/40 judge split |
| DeepLearning.AI, "Evaluating and Improving Agentic Applications", https://www.deeplearning.ai/courses/evaluating-and-improving-agentic-applications [secondary] | Versions compared on the same cases; field failures turned into regression cases |
