# Closing report: {ticket key or slug} {one-line title}

Outcome: {done | partial | abandoned}. {One sentence: what the owner has now.} ({label}, {evidence ID})

{Labels: `shared/sheets.md`, Labels. The `E-S<n>` names: `references/evidence-ids.md`.}

## Problem, components, reproduction
Problem and expected vs actual: `intake.md` Summary. Affected components: `work/context-map.md`. Reproduction (method, red k/N, failing assertion; or "not reproduced" or "not run" with the owner's G-REPRO answer): `evidence/G1.md`.

## Go-ahead record
The facts the go-ahead rested on that the owner did not answer, kept here once rather than on the sheet:
- Fidelity: {per item of the intake's Items table: ID performed as quoted | ID deviates: what differs, accepted by {answer line: sheet/item, verbatim}}; judge {all performed | the lines the owner answered} ({label}, E-G1).
- Repositories and bases: {repo: pr_base (binding | default | corrected at the go-ahead) at {sha12}, fetched {age}} ({label}, E-S5).
- Outward actions planned at the go-ahead: {push and PR per repository; ticket comment | no ticket comment: no tracker bound}; what ran is the ship sheet's Answers line ({label}, E-S3).
## Root cause and attribution
{Cause with its label and confidence; refuted candidates with evidence IDs. Pre-existing or introduced (commit or change), layer, repository, owning team, each labelled. Handoff: work/diagnosis/handoff.md and the owner's answer.}

## Fix and tests
{Per repository: branch, files, the regression test (E-S17). "No fix in this run" with the reason.}

## Review and final verification
- review: {N}/5 at {sha12}; open findings by severity ({label}, {review evidence ID}).
- Final verification: evidence/final.md at {sha12}, module and related tests vs the baseline; AC {n}/{m} confirmed; design {rows by parity spec | no design source | no user-facing UI} ({label}, E-S20).
- Risks and side effects from the go-ahead, each with how it was checked ({label}, {evidence ID}).

## DoD

DOD-1 to DOD-5 are the five items of `SKILL.md` Done when, as written there; the rest is this playbook's record.

| Item | What | Evidence | Met |
|---|---|---|---|
| DOD-1 | Done when 1 | E-G1; E-G-REPRO when G1 failed | |
| DOD-2 | Done when 2 | E-S13, E-S14, E-G2 or E-G-HANDOFF | |
| DOD-3 | Done when 3: {n} by tests stamped at the shipping SHA, {k} by the owner's manual check (G5 answer lines), {j} still `probable: manual check pending` (in Next; any leaves this item not met) | E-S20, E-G4, E-G5 | |
| DOD-4 | Done when 4 | E-S20 (verification/design-parity.md), E-G4 | |
| DOD-5 | Done when 5 | E-S17 (`Promoted:` names the test), E-S20 (its verify block), review lines, E-G4 | |
| DOD-6 | Each PR opened after its answer on its repository's `pr_base`, or listed in Next | E-G5, side_effect lines | |
| DOD-7 | Ticket comment posted after its answer, or listed in Next | E-G5, side_effect lines | |
| DOD-8 | Every out-of-scope finding listed with an estimate | Other findings, X-SCOPE lines | |
| DOD-9 | No commit and no tracked-file change in any repository before G2 | E-S5 and its recheck at Finish | |
| DOD-10 | This report points to the problem, expected vs actual, affected components and risks, every fact line labelled (contract §7) | report.md | |
| H-4 | Checks ran at the named commit (shared/dod.md §2); H-1 to H-3, H-5: `ledger.mjs validate` | E-G-DOD-H4 | |

A run that ends at the reproduction sheet, the handoff sheet or with go-ahead item 1 C has no fix: DOD-3 to DOD-7 are "not applicable: no fix in this run", citing the gate that ended the fix path (E-G-REPRO, E-G-HANDOFF or E-G2).

## Not done
{Each item, its estimate and where it goes | none}

## Next
{The numbered choices | none}

Phases and time are `log.mjs phases <run>`, deviations the ledger's `deviation: true` lines, hygiene `ledger.mjs validate <run>`, defaults and side effects final-message.md.
