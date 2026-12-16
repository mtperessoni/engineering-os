# Self-improvement: how the system learns from its own runs

> Load this when you want to know how playbooks, rules and project knowledge get better over time, what is automatic, what needs the owner, and what the system is not allowed to change on its own.

## Table of contents

- [The loop in one picture](#the-loop-in-one-picture)
- [The mechanisms](#the-mechanisms)
- [What an improvement must prove](#what-an-improvement-must-prove)
- [What it may not change by itself](#what-it-may-not-change-by-itself)
- [A worked example](#a-worked-example)
- [Honest limits](#honest-limits)

## The loop in one picture

```
 run a playbook ──► records on disk (ledger, evidence, run note)
        ▲                          │
        │                          ▼
 change ships  ◄── eval: baseline fails, change passes ◄── audit of many runs finds a failure
 (owner approves)                                              (cost, first-pass rate, gaps)
```

Improvement starts from what real runs did, not from what a text seems to need. The system measures itself ([principle P10](../architecture/principles.md)), and the owner decides what changes.

## The mechanisms

| Mechanism | What it does | Who triggers it | Where it is defined |
|---|---|---|---|
| **Run note** | At the end of a delivery, one short entry: what was achieved, what remains, what went wrong, and candidates (a failed gate, a deviation, a correction by the owner). | Every playbook run | [knowledge lifecycle §2](../architecture/knowledge-lifecycle.md) |
| **Run audit** | Reads many runs at once and returns one findings sheet: contract verdicts, cost, failure categories, each finding with a proposed failing case and the smallest change. It reports and proposes; it enforces nothing. | The owner, on request | [run-audit](../../playbooks/run-audit/SKILL.md), [eval-driven development §8](../standards/evaluation/eval-driven-development.md) |
| **Kit retro** | A run that wrote browser tests ends by adding what it lacked (a helper, a locator, a trap, a setup recipe) to the project's test kit, so the next run on that area reads less and loops less. Additions pass gates and ride on the owner's standing approval; they go to the project's kit, never to a client repository. | Automatically at the end of such a run | [retro](../../playbooks/e2e-kit/references/retro.md) |
| **Practice watch** | A skill that compares what model vendors and practitioners now advise (skills, goals and limits, tokens, evals, subagents) with what this repository does, and writes a dated digest. | The owner, after a new model or release, or quarterly | [digests](../research/INDEX.md), the skill in `.claude/skills/practice-watch/` |
| **Learning gate** | A run writes only its note; lessons come later, from a run audit. A candidate passes only if a future session would go wrong without it, at most three are kept, and a lesson stays in its project unless the owner promotes it, sanitised, through a queue. | The owner, when triaging an audit | [knowledge lifecycle §2-4](../architecture/knowledge-lifecycle.md) |
| **Field metrics** | Cost, owner turns, minutes per phase, first-pass acceptance and estimate-versus-actual, derived from ledgers and transcripts. Nothing is collected by asking the agent how it did. | Read-only tools | [field metrics](../standards/evaluation/field-metrics-and-reviews.md), [`audit.mjs`](../../tools/run-state/audit.mjs) |

## What an improvement must prove

A change to a playbook or rule is a hypothesis, and it is tested like one ([eval-driven development](../standards/evaluation/eval-driven-development.md)):

1. **A recorded failure first.** No skill or playbook is added without a measured gap ([skill authoring gate](../standards/skill-authoring/README.md#the-gate-no-skill-without-a-measured-gap)).
2. **A failing case, then a fix.** The case fails without the change and passes with it, on two arms (before and after), with repeated trials.
3. **A regression gate.** Gate cases must pass every trial, and a difference inside the noise floor moves nothing.
4. **Graders by kind.** Code checks facts, an AI judge scores judgment and is itself calibrated against the owner's reading, and the owner reads transcripts before a component is called validated.
5. **Maturity is earned.** A component moves draft → experimental → validated → production, and later to deprecated and retired, only on eval results and field runs ([ADR-0010](../decisions/ADR-0010-evidence-gated-maturity.md), [evaluation standard](../standards/evaluation.md)). Text that reads well is not evidence.

The evals live in [evals/](../../evals/): small fixture apps, a documentation sample and per-case graders.

## What it may not change by itself

Agents may propose a change to anything. Principles, core rules, standards and safety nets change only with the owner's explicit approval ([principle P7](../architecture/principles.md), [R-SAFE-01](../../rules/core.md)). Changes are classed C0 to C3 by how far they reach and who must approve ([governance](../architecture/governance.md)). A scheduled or automatic step therefore writes to a project's kit or to a report, never to the constitution.

## A worked example

A run audit over 54 runs (2026-12-11) fed [plan 083](../../changes/083-run-quality-and-cost/plan.md), which set out to raise first-pass acceptance, cut time and tokens, and correct inaccurate claims. [Plan 087](../../changes/087-field-signals/plan.md) then did something the loop is meant to do: before building any of the tools its research suggested, it checked each proposal against the records. The first was already done, and an earlier draft's "49% first-pass" figure had been a misreading that plan 083 corrected (to between 64% and 75%, depending on the playbook). The cheaper reading of the records replaced new tooling, which follows [principle P8](../architecture/principles.md).

## Honest limits

- Every playbook in this repository is currently at maturity `draft`. The loop above is how they are meant to move up; the evidence to do so is still being collected.
- The loop has the owner in it on purpose. Nothing here rewrites its own rules unattended.
- The numbers in the plans come from one owner's projects. Treat them as an example of the method, not as a benchmark.

Next: [the methodology](methodology.md) these mechanisms serve.
