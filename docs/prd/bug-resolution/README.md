# bug-resolution

> Load this when you want to know, in one page, what the bug playbook does, for whom, how its phases run and where it stops for the owner. The version it describes is on [INDEX.md](../INDEX.md).

## Problem

A reported defect is the most retyped procedure in the owner's history: reproduce with an e2e test, diagnose, validate with the owner, fix with tests, prove every acceptance criterion. Across 10 recent bug sessions the median was 6 owner turns and 72 wall minutes per ticket ([evals/baselines.md](../../../evals/baselines.md)); the turns went to re-asking for test users, flags and tenants, to "what is left?" pings, and to correcting work done on the wrong base or the wrong layer. Without a fixed order, causes were named before the symptom was proven, and a fix was "done" with no test that would catch the defect coming back.

## What it does

One reported defect, from the ticket to a reviewed fix the owner ships. It writes a failing reproduction test first, diagnoses from that test's evidence, stops for the owner before any edit, fixes the smallest thing that turns the reproduction green, has the fix reviewed, proves every acceptance criterion at the final HEAD, and posts nothing until the owner answers each outward item.

## Goals

- The defect is proven before any cause is named: a test that fails at the base for the reported reason.
- The cause is attributed with evidence: layer, repository, owning team, introduced or pre-existing.
- The owner approves the fix map (cause, options, files, regression test, minutes) before any tracked file changes.
- The reproduction becomes the regression test: red at the base, green N of N at HEAD.
- Every acceptance criterion is proved at the HEAD that ships.
- Another team's defect leaves with a handoff and a test they can run.

## Non-goals

- New behaviour (feature-development), a teammate's PR (pr-review), comments on the owner's own PR (pr-feedback).
- A second defect found on the way: listed with an estimate, shipped as its own delivery.
- Contract or data-model fixes across repositories: reported as a size-L delivery, not fixed here.
- Transitioning the ticket, merging, deploying.

## Flow

| Phase | What it produces | Gate | Detail |
|---|---|---|---|
| S0 Start | project, run state, bindings, intake, scope line | none | [S0](phases/0-start.md) |
| P1 Reproduce first | the pre-flight of owner inputs; a test that fails at the base for the reported reason | G-PRE (human, only when an input is missing) / G1 (evidence) / G-REPRO (human) | [P1](phases/1-reproduce.md) |
| P2 Diagnose | candidate causes, discriminating checks, attribution | G-HANDOFF (human) | [P2](phases/2-diagnose.md) |
| P3 Map the fixes | the go-ahead sheet | G2 (human; hyper mode: the standing answer unless a stop holds) | [P3](phases/3-map-fixes.md) |
| P4 Fix | the regression test red then green; the smallest change | none | [P4](phases/4-fix.md) |
| P5 Review | a read-only review, at most five rounds | none | [P5](phases/5-review.md) |
| P6 Final verification | every check green at the reviewed HEAD | G4 (evidence) | [P6](phases/6-final-verification.md) |
| P7 Ship | the ship sheet; the outward actions answered | G5 (human) | [P7](phases/7-ship.md) |
| Finish | DOD-1 to DOD-11, the closing report, lessons | G-DOD (evidence) / G-LEARN (evidence) | [Finish](phases/8-finish.md) |

## Journey

```flow
start: A reported defect | ticket, QA comment, alert or regression
step: S0 Start | project, bindings, redacted intake, scope line
check: Any owner input missing? | G-PRE pre-flight | no
  yes -> owner: One pre-flight question | credentials, role, tenant, base; high-risk defaults too in hyper mode
step: P1 Reproduce first | explore, then a test in a detached tree at the base
check: Red for the reported reason? | G1 | yes
  no -> owner: Reproduction sheet | G-REPRO: unblock · static diagnosis · stop
step: P2 Diagnose | candidates, discriminating checks, attribution
check: Does this project own the cause? | attribution | yes
  another team -> owner: Handoff sheet | G-HANDOFF: the red test travels with it
owner: Go-ahead sheet | G2: goal · fix option · estimate · criteria; hyper mode passes it when no stop holds | go
  stop -> end: Diagnosis report | the sheet is the analysis
step: P4 Fix | regression test red, smallest change, green
step: P5 Review | read-only reviewer, at most 5 rounds
check: Everything green at the reviewed HEAD? | G4 | yes
  no -> loop: Back to the fix | once, through a review of the fix diff; a second fix is X-REPEAT
owner: Ship sheet | G5: each push, PR and comment answered | answered
end: Finish | DoD, report, lessons, closed run
```

G-REPRO fires only when no reproduction can run; G-HANDOFF only when another team owns the cause. There is no G3: the gate IDs follow the phase numbers of an earlier version ([open-questions.md](open-questions.md)).

**On the main path the owner answers two sheets**: the go-ahead (G2) and the ship sheet (G5), which also carries a manual check for any criterion no UI runner could prove. Steps 7 to 15 run without asking, because invoking the playbook is the request to investigate; the one exception is the pre-flight question (G-PRE), asked once and only when an input the owner alone can give is missing.

**Hyper mode** ([ADR-0015](../../decisions/ADR-0015-hyper-mode.md), `_shared/hyper.md`): when the owner asks for it (`--hyper`, or its alias "modo autônomo"), the go-ahead passes on that request unless one of its stops holds ([BUG-P3-12](phases/3-map-fixes.md)). A reproduction that needs no owner unblock passes on the static path, recorded as assumed. At ship, the push and the PR run (ready or draft, as `_shared/hyper.md` §3 says) and the ticket comment waits. The owner answers only the pre-flight question. Every blocker still hands back: an unblock only the owner can give, another team's defect, a stuck loop, the budget. In both modes, the reproduction loop stops on lack of progress or at its ceiling (BUG-P1-18), and the diagnosis loop on lack of progress, not on a count.

## Dependencies

Needs a shell and git; uses a tracker and an end-to-end browser runner when the project binds them. Bindings: `tracker`, `pr_host`, `pr_api`, `pr`, `pr_base`, `repro`, `e2e`, `workspace`, `tests`, `test_cmd`, `lint_cmd`, `typecheck_cmd`, `full_suite`, `ac_verify`, `review` ([_shared/bindings-and-workspace.md](../_shared/bindings-and-workspace.md)). Project maps read: `environment.md` (step 8) and `conventions.md` (steps 4, 14, 17). A missing binding or map section is a default on the sheet, never a guess presented as fact.

## Files

| File | Load when you want to know… |
|---|---|
| [routing.md](routing.md) | which asks start this playbook, which go elsewhere, and its entry variants |
| [phases/](phases/0-start.md) | the rules of one phase, with its gate |
| [cases.md](cases.md) | what happens in an unusual situation (no reproduction, another team's defect, a security defect, …) |
| [artifacts.md](artifacts.md) | what the owner sees at each stop, and what the run leaves behind |
| [metrics.md](metrics.md) | how success is measured, and which eval checks which rule |
| [open-questions.md](open-questions.md) | known gaps and inconsistencies |

The agent's text: [playbooks/bug-resolution/SKILL.md](../../../playbooks/bug-resolution/SKILL.md), an index whose step numbers are stable; each step's full text is in its phase file under [references/phases/](../../../playbooks/bug-resolution/references/phases/p0-start.md), so "`SKILL.md` step N" in an Implemented-in cell means step N there. The candidate v1 design: [docs/designs/bug-resolution/](../../designs/bug-resolution/README.md).
