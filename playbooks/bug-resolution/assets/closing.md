# Closing report: {ticket key or slug} {one-line title}

Outcome: {done | partial | abandoned}. {One sentence: what the owner has now.}

## Problem
{Summary from intake.md. Expected vs actual, one line each.}

## Affected components
{From context-map.md: component, path, repository.}

## Reproduction
{Method, steps, environment, build SHA, k/N, evidence/G1.7.md; or "not reproduced" or "not run" with the reason and the limits.}

## Root cause and attribution
{Cause, confirmed|probable, confidence; refuted candidates with evidence IDs. Pre-existing|introduced (commit or change), layer, repository, owning team; evidence IDs. Handoff: diagnosis/handoff.md and the owner's answer.}

## Fix and tests
{Per repository: branch, files, the red-then-green test, related checks, rerun N/N, full suite vs baseline. "No fix in this run" with the reason.}

## Acceptance criteria
{n}/{m} met, verification/ac-matrix.md.

## Review and risks
review: {N}/5; open findings by severity. Risks and side effects from the go-ahead, each with how it was checked.

## DoD

| Item | What | Evidence | Met |
|---|---|---|---|
| DOD-1 | Reproduction recorded: reproduced at a recorded build and environment, or not reproduced / not run with the reason | E-G1.7 (evidence/G1.7.md) | |
| DOD-2 | Root cause and attribution stated, each confirmed or probable, and approved at G2.8 or G-HANDOFF | E-S12, E-S13, E-G2.8 or E-G-HANDOFF | |
| DOD-3 | A test failed before the fix for the reported reason and passes after | E-S16 | |
| DOD-4 | The reproduction reruns N of N at HEAD | E-S18 | |
| DOD-5 | Related checks and build green at HEAD; full-suite failures all in the baseline | E-S17, E-S18 | |
| DOD-6 | AC matrix 100 % confirmed at HEAD | E-G4.4 | |
| DOD-7 | Review has no open Critical or High | review lines | |
| DOD-8 | Each PR opened after G5.4 on its repository's `pr_base`, or listed in Next | E-G5.4, side_effect lines | |
| DOD-9 | Ticket comment posted after G5.4, or listed in Next | E-G5.4, side_effect lines | |
| DOD-10 | Every out-of-scope finding listed with an estimate | Other findings, X-SCOPE lines | |
| DOD-11 | No commit and no tracked-file change in any repository before G2.8 | E-S5 and its recheck at Finish | |
| DOD-12 | This report carries the problem, expected vs actual, affected components and risks | report.md | |
| H-1 to H-5 | Run hygiene (shared/dod.md §2) | E-G-DOD-H1 ... | |

A run that ends at the handoff sheet or with item 1 C has no fix: DOD-3 to DOD-9 are "not applicable: no fix in this run", citing the gate that ended the fix path (E-G-HANDOFF or E-G2.8).

## Claims
{Each claim with confirmed | probable and its evidence ID; each probable claim says what would confirm it.}

## Defaults taken and deviations
{Each default and each deviation from the playbook, with why.}

## Side effects
{Each outward action: answer, host id, read-back result; or "none".}

## Not done
{Each item with an estimate and where it goes: Next, a new delivery, a handoff; X-DEP items; checks not run.}

## Time
{Estimate, stop_at_min, spent; the reason when more than 50 % off.}

## Next
1. {choice: what it does; recommended, because ...}
2. {choice}
3. {choice}
