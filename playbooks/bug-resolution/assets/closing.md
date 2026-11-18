# Closing report: {ticket key or slug} {one-line title}

Outcome: {done | partial | abandoned}. {One sentence: what the owner has now.} ({label}, {evidence ID})

{Every fact line of this report ends with "(confirmed, E-<id>)" or "(probable, E-<id>)" (contract §7), with an ID a step of this run wrote: each line of the sections below, each bullet on its own, "none" included.}

## Problem
{Summary from intake.md. Expected vs actual, one line each.}

## Affected components
{From work/context-map.md: component, path, repository.}

## Reproduction
{evidence/G1.md: method, red k/N, failing assertion; or "not reproduced" or "not run" with the reason per method and the owner's G-REPRO answer.}

## Root cause and attribution
{Cause with its label and confidence; refuted candidates with evidence IDs. Pre-existing or introduced (commit or change), layer, repository, owning team, each labelled. Handoff: work/diagnosis/handoff.md and the owner's answer.}

## Fix and tests
{Per repository: branch, files, the regression test (E-S17). "No fix in this run" with the reason.}

## Review and final verification
- review: {N}/5 at {sha12}; open findings by severity ({label}, {review evidence ID}).
- Final verification: evidence/final.md at {sha12}, full suite vs the baseline or not run: small fix; AC {n}/{m} confirmed ({label}, E-S20).
- Risks and side effects from the go-ahead, each with how it was checked ({label}, {evidence ID}).

## DoD

| Item | What | Evidence | Met |
|---|---|---|---|
| DOD-1 | A reproduction test was written before any diagnosis and ran red at the base for the reported reason; or it is recorded not run / not reproduced with the reason and the owner's answer on the reproduction sheet | E-G1; E-G-REPRO when G1 failed | |
| DOD-2 | Root cause and attribution stated, each labelled, and approved at G2 or G-HANDOFF | E-S13, E-S14, E-G2 or E-G-HANDOFF | |
| DOD-3 | The reproduction, promoted to a tracked regression test, fails at the base for the reported reason and passes after the fix | E-S17 | |
| DOD-4 | Review has no open Critical or High, and it read the HEAD that final verification checked, or a commit before it with only changes G4 lets go unreviewed | review lines, E-G4 | |
| DOD-5 | Final verification at that HEAD: regression N of N, related checks, e2e of touched flows, full-suite failures all in the baseline, or the suite `not run: small fix` as shown on the ship sheet | E-S20, E-G4 | |
| DOD-6 | AC matrix 100 % confirmed at HEAD, counted apart: {n} by checks, {k} by the owner's manual check (G5 answer lines); a row still probable: manual check pending is counted on its own ({j}, in Next) and leaves this item not met | E-S20, E-G4, E-G5 | |
| DOD-7 | Each PR opened after G5 on its repository's `pr_base`, or listed in Next | E-G5, side_effect lines | |
| DOD-8 | Ticket comment posted after G5, or listed in Next | E-G5, side_effect lines | |
| DOD-9 | Every out-of-scope finding listed with an estimate | Other findings, X-SCOPE lines | |
| DOD-10 | No commit and no tracked-file change in any repository before G2 | E-S5 and its recheck at Finish | |
| DOD-11 | This report carries the problem, expected vs actual, affected components and risks, every fact line labelled (contract §7) | report.md | |
| H-1 to H-5 | Run hygiene (shared/dod.md §2) | E-G-DOD-H1 ... | |

A run that ends at the reproduction sheet, the handoff sheet or with go-ahead item 1 C has no fix: DOD-3 to DOD-8 are "not applicable: no fix in this run", citing the gate that ended the fix path (E-G-REPRO, E-G-HANDOFF or E-G2).

The story (defaults, deviations, side effects, not done, time against E-G2 and E-S6, Next): final-message.md.
