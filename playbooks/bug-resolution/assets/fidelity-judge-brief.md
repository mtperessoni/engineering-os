tier: deep
# Fidelity judge brief (step 10)

Rendered by `brief.mjs` into `subagents/fidelity-judge-brief.md` and dispatched by its path to one read-only `eos-reviewer` subagent (`shared/subagents.md` §4d, [R-AGT-01], [R-AGT-02]). The judge did not write the reproduction and never sees the diagnosis.

**Goal.** Say, for each step and each reported result of the ticket, whether the reproduction spec performs it as the ticket wrote it. The ticket is the source of truth: a spec that reaches another screen, another record or another result performs nothing the ticket asked, however red it is.

**Read** (at most 4 paths, nothing else):
1. `{run}/intake.md`, its Items table only (`PRE`, `STEP`, `OBS` rows);
2. `{run}/evidence/repro/{spec file}`, whole;
3. `{run}/evidence/repro/exploration.md` | none: the run did not explore;
4. `{run}/evidence/G1.md` and the run output beside the spec: the failing assertion and its actual value.

**Acceptance items.**
1. One line per `STEP` and `OBS` item, in the table's order: `- {ID}: performed | not performed | unclear; ticket "{the quote}"; spec "{the spec line, verbatim, or none}"`.
2. `performed` only when a spec line does what the quote says, on the screen, record and role the `PRE` items name, and for an `OBS` asserts the reported result itself (not a request body, a count of calls or another proxy of it).
3. `unclear` when the spec could perform it but the reading needs a fact the files lack; say which fact after the spec quote.
4. Two more lines after the items, which the main thread reads at G1 and never judges again: `- reason: yes | no | unclear; "{the failing assertion and its actual value}"` (the red run fails for the reported reason: on the assertion of the reported behaviour, with the value the ticket reports, not on a selector, login, timeout or environment) and `- independent input: yes | no | unclear; "{the forced input or response, and where it comes from}"` (`no` when it is copied from the ticket's own capture of the suspected cause, so the red run shows only how the code reacts to it).

**Never.** Ask for or judge a variant, filter, control or screen the Items table does not hold: a case the ticket never quoted is not `not performed` (plan 065 Q3). Read the diagnosis, the go-ahead sheet, the ledger or the code under test; suggest a fix or a better spec; write any file.

**Done when** every `STEP` and `OBS` item has its line.

**Return** those lines, then the last line exactly `review: done, {n} findings`, where n counts the item lines not `performed`. The main thread writes them to `subagents/fidelity-judge.md`, which `checks.mjs g1` reads.
