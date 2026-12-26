# Plan 106: an eval loop on real past tickets, to make each delivery skill beat no skill

**Status:** closed 2026-12-25, the skill text **rejected**: no gain over the text on main or over no skill. Kept: the eval tool ([evals/real-tasks](../../evals/real-tasks/README.md)) and two lines corrected in the skills. Size L.

## Request

The owner: evaluate, plan, improve and evaluate again feature-development, bug-resolution and ticket-tester, against no skill and earlier versions, until each is better on quality, rework, time and tokens.

## What was tried

Plan 105's synthetic cases no longer separated the skill from no skill. Past tickets whose first delivery had to be fixed again became the cases, and those later fixes the hidden checks.

| Version | What changed |
|---|---|
| `n1` | Seven questions about what finished changes miss, taken from the later fixes of 67 delivered tickets; the contract's proof and the reviewer use them |
| `n2` to `n5` | Method to save time, then the questions made exact after development cases failed on them; `n4` and `n5` had lines that lowered a proof |
| `n6` | Those lines removed after an independent review; each new test seen to fail once |
| `n7` | New tests proved red together; the framework in the proof only when touched |
| `n8` | After the bias audit: every detail that fewer than three independent tickets support is gone. Frozen before the deciding cases existed |

## Why the early marks do not count

`n4` scored 10 on the three development cases. An independent audit then found that `n7` stated the answer to 14 of the 56 hidden items, that the six cases were three tickets, and that some checks were wrong or a preference. The author of the text had also written the checks. So the decision moved to three new tickets, chosen and keyed by agents told not to look at the skill, with `n8` frozen.

## Result

On two of the new tickets the three arms tied on quality; on the third, no skill tied with `n8` and the text on main was stopped before its verdict. The skill arms cost 1.6 to 2.2 times no skill: [RESULTS.md](../../evals/real-tasks/RESULTS.md). The evaluation was cut from three trials per arm to one, so it would only have shown a large difference; it showed none. With no measured gain the text is not added (EFF-29, EFF-48 of [efficiency.md](../../docs/standards/playbook-authoring/efficiency.md)).

Published studies point the same way (read 2026-12-25):

- Skills raise the pass rate least in software engineering, 4.5 points against 16.2 on average, and skills written by the model itself bring nothing on average ([SkillsBench, v1](https://arxiv.org/html/2602.12670v1)).
- Context files do not generally improve success and raise cost by over 20 % ([Evaluating AGENTS.md](https://arxiv.org/abs/2602.11988)).
- 20 to 50 tasks from real failures, several trials each, are a good start for an eval; one at 100 % gives no signal for improvement ([Anthropic](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)).

## What was kept

1. `evals/real-tasks/`, with one defect fixed: `score.mjs` showed 0 escaped defects for a trial nobody had graded. Its prompts were translated to English, and the type errors of the hidden test no longer count against a delivery.
2. "Closed" in bug-resolution and feature-development told the run to remove its trees, against `shared/workspace.md` §2a item 5, which keeps them.

The cases, marks, audit and the rejected text stay in the work folder outside this repository, because they hold client data.

## Before trying this again

Have a case where the current text fails and a better one could pass, at least three trials per arm, and checks written by someone who does not write the skill.
