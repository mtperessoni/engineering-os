# Closing report: {ticket key or slug} {one-line title}

Outcome: {done | partial | abandoned}. {One sentence: what the owner has now.} ({label}, {evidence ID})

{Labels: `shared/sheets.md`, Labels.}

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
- Final verification: evidence/final.md at {sha12}, full suite vs the baseline; AC {n}/{m} confirmed; design {rows by parity spec | no design source | no user-facing UI} ({label}, E-S20).
- Risks and side effects from the go-ahead, each with how it was checked ({label}, {evidence ID}).

## DoD

DOD-1 to DOD-5 are the five items of `SKILL.md` Done when, as written there; the rest is this playbook's record.

| Item | What | Evidence | Met |
|---|---|---|---|
| DOD-1 | Done when 1, reproduction: red at the base for the reported reason, covering the ticket's items (`checks.mjs g1`); or not run / not reproduced with the reason and the owner's answer on the reproduction sheet | E-G1; E-G-REPRO when G1 failed | |
| DOD-2 | Done when 2, cause and attribution, each labelled, approved at G2 or G-HANDOFF | E-S13, E-S14, E-G2 or E-G-HANDOFF | |
| DOD-3 | Done when 3, P-AC (`checks.mjs ac`): {n} by tests stamped at the shipping SHA, {k} by the owner's manual check (G5 answer lines); a row still `probable: manual check pending` is counted on its own ({j}, in Next) and leaves this item not met | E-S20, E-G4, E-G5 | |
| DOD-4 | Done when 4, P-DESIGN (`checks.mjs design`): each touched screen, state and breakpoint by its parity spec at the shipping SHA, or "not covered" with its reason; or no design source, shown on the go-ahead and the ship sheet; or no user-facing UI | E-S20 (verification/design-parity.md), E-G4 | |
| DOD-5 | Done when 5, P-REGRESSION (`checks.mjs g4`, `checks.mjs review`): the regression test red at the base and N of N green, related checks, touched flows, full suite against the baseline, all at the shipping HEAD; review with no open Critical or High over the diff that ships | E-S17, E-S20, review lines, E-G4 | |
| DOD-6 | Each PR opened after its answer on its repository's `pr_base`, or listed in Next | E-G5, side_effect lines | |
| DOD-7 | Ticket comment posted after its answer, or listed in Next | E-G5, side_effect lines | |
| DOD-8 | Every out-of-scope finding listed with an estimate | Other findings, X-SCOPE lines | |
| DOD-9 | No commit and no tracked-file change in any repository before G2 | E-S5 and its recheck at Finish | |
| DOD-10 | This report carries the problem, expected vs actual, affected components and risks, every fact line labelled (contract §7) | report.md | |
| H-1 to H-5 | Run hygiene (shared/dod.md §2) | E-G-DOD-H1 ... | |

A run that ends at the reproduction sheet, the handoff sheet or with go-ahead item 1 C has no fix: DOD-3 to DOD-7 are "not applicable: no fix in this run", citing the gate that ended the fix path (E-G-REPRO, E-G-HANDOFF or E-G2).

## Not done
{Each item, its estimate and where it goes | none}

## Next
{The numbered choices | none}

The rest of the story (defaults, deviations, side effects, time against E-G2 and E-S6): final-message.md.
