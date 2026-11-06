# Diagnosis and attribution (steps 12 and 13)

Read when step 12 starts.

## Rounds

- A **discriminating check** is one whose result differs between at least two open candidates. A check every candidate predicts the same way is not run: it costs time and decides nothing.
- Cheapest first: a code read at `origin/<pr_base>`, then an offline test, then a log query, then a live reproduction.
- One round runs one check per open candidate and writes, per candidate, `refuted` with an evidence ID or `open`, in `diagnosis/hypotheses.md` and as `evidence` ledger lines.
- **Log source**: the one the `environment.md` map names for the symptom's environment. None named: log checks are skipped, the claims they would decide stay `probable`, and no question is asked.
- **Survivor**: the one candidate not refuted. `confirmed` only when the G1.7 reproduction or a test shows its prediction; else `probable`. On the static path (no reproduction) it is always `probable` until the step-16 test fails for the predicted reason.
- **Stop**: three rounds without a single survivor (none left, or more than one still open) stop the run with a report of what each round refuted. A fourth round would be guessing.

## Claims in the ticket

A ticket or comment that says a PR is open, a fix shipped or a flag is on is checked with a read (git, the PR host per `shared/host-<pr_host>.md`, the map) before it is used. The result is an evidence line; a wrong claim goes on the sheet as a fact.

## Attribution

1. **Pre-existing or introduced.** When the ticket concerns an unmerged branch or a known change range (a named PR, "after the last release"): rerun the reproduction at the range's base in a detached worktree. Symptom present: pre-existing. Absent: bisect the range with the same reproduction, at most 3 steps, then name the commit `probable`. Otherwise: the introducing commit from the history of the affected lines (`git log -L` or `git blame` at `origin/<pr_base>`), `probable`.
2. **Layer**, from captured traffic: a wrong response is the service behind the endpoint; a right response rendered wrong is the client; a right response from the service changed on its way is the layer in between. Without captured traffic, from the code path, `probable`.
3. **Repository and owning team** from the conventions map. A repository of the project's `related` list is read only when the attribution names it, and the read is logged ([R-PROJ-01]). A repository outside the project is another team's.

## Another team's defect

Write `diagnosis/handoff.md`: the symptom, the evidence IDs, the layer and the suspected component, and the one check that would confirm it on their side. Nothing is posted; the owner decides who receives it. The run goes to Finish with outcome `partial` and the handoff under Next.
