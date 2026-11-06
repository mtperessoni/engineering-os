# Closing report: {ticket key or slug} {one-line title}

Outcome: {done | partial | abandoned}. {One sentence: what the owner has now.}

## Problem
{Summary from intake.md. Expected vs actual, one line each.}

## Affected components
{From context-map.md: component, path, repository.}

## Reproduction
{Steps, environment, build SHA, k/N, evidence/G1.7.md; or "not reproduced" or "not run" with the reason and the limits.}

## Root cause and attribution
{Cause, confirmed|probable, confidence. Pre-existing|introduced (commit or change), layer, repository, owning team; evidence IDs.}

## Fix and tests
{Per repository: branch, files, the red-then-green test, related checks, rerun N/N, full suite vs baseline.}

## Acceptance criteria
{n}/{m} met, verification/ac-matrix.md.

## Review and risks
review: {N}/5; open findings by severity. Risks and side effects from the go-ahead, each with how it was checked.

## DoD status
{The G-DOD table: DOD-1 to DOD-12, each met | not met with its evidence ID.}

## Delivery
{Each outward item: answer, side_effect host id, read-back result; or "not asked" | "C: in Next".}

## Claims
{Each claim with confirmed | probable and its evidence ID.}

## Not done and next
{Each item with an estimate; X-DEP items; checks not run (no binding, no default).}

## Time and spend
{started, elapsed_min against the estimate, spend as in the progress line.}

## Learnings
{Pointer: the learning lines of ledger.jsonl (at most 3 candidates, plus playbook-feedback lines).}
