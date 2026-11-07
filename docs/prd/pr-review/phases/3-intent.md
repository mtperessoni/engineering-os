# P1 Intent

> Load this when you change how a review judges a PR against its ticket's acceptance criteria.

## Purpose

Judge the PR against what it was meant to do: each acceptance criterion of its ticket gets one state with the evidence that shows it, so a split story does not read as a list of misses and an undelivered criterion is never missed.

## How it runs

```flow
start: Range pinned
check: Does the PR name a ticket? | key in title, branch or description | yes
  no -> note: "No ticket: criteria not verified" | judged against the description or the commits
check: Tracker reachable? | retry once | yes
  no -> note: "Criteria not verified" | every criterion claim probable
step: One state per criterion | met · unmet · unclear · covered by sibling · delivered by dependency · held by declared stub
end: On to the lens passes
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| REV-INTENT-01 | The ticket the PR names (a key in the title, branch or description) is read through the tracker with its acceptance criteria. | Correctness is judged against what the PR was meant to do. | `SKILL.md` step 12 |
| REV-INTENT-02 | Each criterion gets one state: met, unmet, unclear, covered by a sibling PR of the same ticket, delivered by the stacked dependency PR, or held by a stub the PR declares for an outside dependency (whose dependency goes to Outside the project). | A split story does not read as nine misses, and a declared stub is not the author's defect. | `SKILL.md` step 12 |
| REV-INTENT-03 | Every met, covered and delivered state cites the file and line at the head (or at that PR's head) or the evidence that shows it, with its label; criteria share one reference only when it proves each of them. | A state without its reference is an opinion. | `SKILL.md` step 12 |
| REV-INTENT-04 | A criterion the diff does not touch is unmet, not "not reviewed", unless another PR carries it. | Silence about a criterion hides an undelivered one. | `references/lenses.md` (Correctness) |
| REV-INTENT-05 | With no ticket key, the sheet says "no ticket: acceptance criteria not verified" and judges against the description, else the commit messages, saying which; a key is never guessed from the PR number. | A guessed ticket gives confident, wrong criteria. | `SKILL.md` step 12 |
| REV-INTENT-06 | An unreachable tracker is retried once; then "acceptance criteria not verified" goes under Not reviewed and every claim about a criterion is probable. | The sheet is honest about what it could not check. | `SKILL.md` step 12 |
