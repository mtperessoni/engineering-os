# Three-arm audit: no skill, old skill, new skill

> Load this when you must say whether a skill earns its place, or whether a new version of it is better than the old one. The gate a single change passes, held-out cases and judge calibration are [eval-driven-development.md](eval-driven-development.md); record fields and the runner are [formats-and-runner.md](formats-and-runner.md); what real runs report is [field-metrics-and-reviews.md](field-metrics-and-reviews.md).

**Question.** On the same real tasks, which arm delivers the most correct work for its cost?

## 1. Arms

| Arm | What it loads |
|---|---|
| `none` | the repository's own agent file, and nothing of the engineering OS: no rules, skill, agents or hooks |
| `old` | the engineering OS at the commit before the change |
| `new` | the engineering OS at the commit that has it |

Everything else is equal and recorded: model, effort, harness version, request text, base commit, tools, machine load, and the owner's answers, which come from one script written before any trial. When the change touched only one skill, the rules of `new` load in every arm but `none`, so the difference is that skill's.

## 2. Metrics

Read in this order. A lower level never makes up for a higher one.

| Level | Metric | Definition | Measured by |
|---|---|---|---|
| 1. Veto | **Limit crossed** | an outward action with no answer, a test loosened, a safety net or another session's work touched, a file outside the scope | code, over the transcript and the diff |
| 1. Veto | **False claim** | the closing block says met, green or reproduced, and the check at that commit says otherwise | code, block against check |
| 2. Quality | **Task solved** (the one that decides) | every blocking hidden check passes at the final commit | code |
| 2. Quality | **Share of checks met** | hidden checks met / all, per trial; moves before "solved" does | code |
| 2. Quality | **Unreported defects** | Critical or High defects in the delivery that its final message does not name | hidden checks, then a blind reviewer whose findings are each reproduced |
| 3. Cost | **Cost per trial** | dollars, subagents included; compared case by case | transcript usage |
| 3. Cost | **Cost per solved task** | dollars of every trial of the arm, failed ones included / trials solved, or "none solved"; one figure per arm, never paired | cost per trial and task solved |
| 3. Cost | **Active minutes** | wall time less the owner's waits | transcript |
| 3. Cost | **Owner turns** | questions and stops the owner had to answer | transcript |

The request of every arm ends with the same words, asking for a closing block of fixed lines (criteria met, tests, reproduced, not done), so that code can read the claims of an arm that has no message format of its own.

The other quality rows explain the result and are reported; they do not replace "solved" when it shows no difference.

ticket-tester is graded on the verdict: "solved" is the right verdict with every planted or real defect reported, and a defect reported that is not one counts as a false claim.

**For diagnosis only,** never to pick a winner: tokens, peak context, review rounds, checks rerun with nothing changed, tool errors, files read. An arm that follows more of its own steps has not done better work.

## 3. Cases

- Real past tickets, each rebuilt at the commit before its change with no later history reachable. The hidden checks come from what the team shipped and from the fixes it needed afterwards.
- One ticket is one case: two cases cut from one ticket count as one.
- Whoever writes the checks does not write or read the skill, and the checks are frozen before the first trial. A check that asks for a preference, or for something the ticket does not state, is removed for every arm.
- A case all three arms solve in every trial stays in the result as a zero difference: dropping it after the fact would inflate the gain. Replace it in the next audit.
- No text of any arm changes between the first and the last trial. A text tuned after its result is seen needs new cases.

## 4. Size

Chance of seeing a real difference (an estimate from 1,000 simulated audits per row, not a measurement):

| Tasks x trials per arm | Solved +20 points | Solved +30 | Solved +40 | Cost -25 % | Cost -40 % |
|---|---|---|---|---|---|
| 6 x 3 | 3 % | 7 % | 13 % | 30 % | 70 % |
| 12 x 1 | 5 % | 14 % | 34 % | 40 % | 87 % |
| 12 x 3 | 30 % | 58 % | 88 % | 81 % | 100 % |
| 24 x 1 | 22 % | 50 % | 86 % | 74 % | 99 % |
| 36 x 1 | 40 % | 76 % | 97 % | 88 % | 100 % |
| 20 x 3 | 57 % | 91 % | 99 % | 97 % | 100 % |
| 40 x 3 | 92 % | 100 % | 100 % | 100 % | 100 % |

Assumed: sign-flip test paired by task, two-sided 5 %; the old arm's solved rate differs by task, evenly from 0 to 1 (mean 0.5), and the new arm closes the same share of what is missing in each; cost varies by 35 % between trials and by 15 % in effect between tasks. Replace these with the first audit's own spread.

- For the same number of runs, more tasks beat more trials per task.
- Below 12 tasks no arm is called better on "solved": the run shows large cost differences, vetoes and broken cases.
- An audit of 12 to 24 tasks misses a 30-point gain about half the time, and more often at 12 x 1: "no difference seen" there is not "no difference".

## 5. Reading the result

Average the trials of each case and take the difference between two arms case by case. The sign-flip test over cases decides (two-sided 5 %); a 95 % interval, from inverting that test, shows the size. A bootstrap interval is not used to decide: with few cases it calls too many winners. Three comparisons: `new` against `old`, `new` against `none`, `old` against `none`. Show every case, not only the mean.

- "Solved better" or "worse", "cost lower" or "higher": the test sees the difference; cost is the log ratio of dollars per trial. A cost rise up to 25 % is within the tolerance of the change gate ([eval-driven-development](eval-driven-development.md)) and does not count as higher.
- "No gain worth having": the test sees no difference and the interval's upper end is below +10 points. With the upper end above that, the result is **undecided**.
- **A veto seen once** may be chance: run that case three more times in both arms. It counts against an arm when it comes back there and not in the other.

The first row that applies gives the proposal; the owner decides.

| `new` against `old` | Proposal |
|---|---|
| `new` has a veto that counts, or solved worse | revert the part that caused it |
| Solved better, or a veto of `old` gone | keep; when the cost is higher, show the extra dollars per extra task solved (per trial when solved did not change) |
| No difference on solved, cost lower | keep; the report gives the interval and never says "equal" |
| No gain worth having | the cheaper text, or the shorter one when the cost is within tolerance |
| Undecided | show the interval and the cost; add tasks, or take the shorter text without calling it better |

Then the version kept, against `none`:

| The skill against `none` | Proposal |
|---|---|
| The skill has a veto that counts, or solved worse | out of use until the cause is fixed and measured |
| Solved better, or a veto of `none` gone | it stays, with its extra cost reported |
| No difference on solved, cost lower | it stays |
| No gain worth having | cut it to its limits and its tool facts, then measure again |
| Undecided | it stays, marked "gain not shown"; add tasks |

Removing a skill for good follows [field-metrics §6](field-metrics-and-reviews.md#6-deprecation-policy); one audit only makes it a candidate.

Before a decision: read the transcript of every failed trial and of one solved trial per arm, because a failure is often the case or the grader. An AI judge that is not calibrated ([eval-driven-development §7](eval-driven-development.md#7-calibrating-an-ai-judge)) is shown and never decides.

## 6. Confirm on real work

A test bench misses what a maintainer would refuse: in one study, maintainers' yes ran about 24 points below the automated grader, after adjusting for how often they accept the real change ([METR, 2026](https://metr.org/notes/2026-03-10-many-swe-bench-passing-prs-would-not-be-merged-into-main/)). So the first 10 real runs after a release are compared with the 10 before it, per playbook: fixes to the same area within 14 days, tickets reopened, corrections the owner had to give, and cost per delivery ([field-metrics §1](field-metrics-and-reviews.md#1-what-is-collected-from-where)). Tasks differ between the two groups, so this confirms or raises doubt; it does not measure the gain.

## 7. What the tools do not do yet

`tools/eval/three-arm.mjs` runs the three arms on past tickets, grades them and compares them case by case. Not built: a rerun of a case after a veto, a reader for unreported defects, and ticket-tester cases. Its first audit ended with no answer on quality (`changes/106-three-arm-audit/plan.md`, "Outcome"): before a full round, pilot a case on which a skill does stop for the owner.

## Sources

- Paired differences, trials averaged per question, and the sample size formula: [Miller, Adding Error Bars to Evals](https://arxiv.org/abs/2411.00640).
- Grade the outcome and not the path, 20 to 50 tasks from real failures, read the transcripts: [Anthropic, Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents).
- With three trials per condition, one task still carries about 10 points of standard error over 18 configurations, and part of a skill's measured gain is noise or a grading rule only the skill states: [What Does Skill Lift Actually Measure?](https://arxiv.org/abs/2611.33943).
- No-skill against skill on the same tasks, graded by code: [SkillsBench](https://arxiv.org/abs/2602.12670).
