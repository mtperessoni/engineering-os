# Diagnosis and attribution (steps 8, 12 and 13)

Read when: step 8 starts writing the candidate causes. The same file governs the rounds of step 12, the attribution of step 13 and the handoff, so keep it in mind until the go-ahead or handoff sheet is printed.

## 1. `diagnosis/hypotheses.md`

One file, complete on its own: a reader who opens only this file knows every candidate, every check and every outcome. A round table that says "see below" or leaves its result in another file is the one defect graders found in an otherwise right diagnosis.

```markdown
# Candidate causes: {ticket key or slug}

| ID | Layer and component | Candidate | Predicts |
|---|---|---|---|
| H1 | {layer: repository or service} | {what is wrong} | {what a check will show if this is the cause} |
| H2 | ... | ... | ... |

## Round 1: {checks, cheapest first}
| ID | Check | Result | Evidence |
|---|---|---|---|
| H1 | {check} | open | E-S12-1 |
| H2 | {check} | refuted | E-S12-2 |

## Outcome
Survivor: {H1 | layer <layer> (H1, H4 open inside it)}, {confirmed | probable}, because {one line}.
Refuted: {H2 (E-S12-2), H3 (E-S12-3)}.
Open inside the survivor: {none | H1 vs H4: the check that separates them, and who can run it}.
```

Each candidate also gets one `evidence` ledger line with its final status (`refuted`, `probable` or `confirmed`; `unverified` for one still open inside the survivor).

## 2. Rounds (step 12)

- A **discriminating check** is one whose result differs between at least two open candidates. A check every candidate predicts the same way decides nothing and is not run.
- Cheapest first: a code read at `origin/<pr_base>`, then an offline test, then a log query, then a live reproduction.
- One round runs one check per open candidate and writes, per candidate, `refuted` with an evidence ID or `open`, in the round table and as `evidence` ledger lines.
- **Log source**: the one `environment.md` names for the symptom's environment. None named: log checks are skipped, the claims they would decide stay `probable`, and no question is asked.
- **Ticket claims** ("PR already open", "fixed in release X", "released"): checked with a read (git at `origin/<pr_base>`, the PR host per `shared/host-<pr_host>.md`, the map) before use. The result is an `evidence` line; a wrong claim goes on the sheet as a fact.

## 3. The survivor

- **One candidate left**: it is the survivor. `confirmed` only when the G1.7 reproduction or a test shows its prediction; else `probable`. On the static path (G1.7 not reproduced or not run) it stays `probable` until the step-16 test fails for the predicted reason.
- **Several open candidates in one layer and component, and the check that separates them cannot run here** (it needs another team's service, data or access): the survivor is that layer and component, written as such, with the open candidates listed inside it. Every candidate outside it must be refuted with an evidence ID. This is enough for attribution, because the layer decides who fixes it; the separating check goes into the handoff. Do not force a pick between them: a guess presented as the cause sends the other team the wrong way.
- **Several open candidates in a component this project owns**: the fix needs one cause, so keep running rounds; the separating check is usually a code read or an offline test that can run here.
- **Stop**: three rounds without a survivor (none left, or open candidates in different layers) stop the run with a report of what each round refuted. A fourth round would be guessing.

## 4. Attribution (step 13)

1. **Pre-existing or introduced.** When the ticket concerns a known change range (a named PR, "after the last release"): rerun the reproduction at the range's base in a detached tree. Symptom present: pre-existing. Absent: bisect the range with the same reproduction, at most 3 steps, then name the commit `probable`. Otherwise: the introducing commit from the history of the affected lines (`git log -L` or `git blame` at `origin/<pr_base>`), `probable`.
2. **Layer**, from captured traffic: a wrong response is the service behind the endpoint; a right response rendered wrong is the client; a right response changed on its way is the layer in between. Without captured traffic, from the code path and an offline test of the in-between layer fed the observed shape, `probable`.
3. **Repository and owning team** from the conventions map. A repository of the project's `related` list is read only when the attribution names it, and the read is logged ([R-PROJ-01]). A repository outside the project belongs to another team.

## 5. Another team's defect

`diagnosis/handoff.md`, at most 30 lines, written for the receiving team (English, redacted per contract §4a):
- the symptom and how it shows to users;
- what was ruled out, layer by layer, with evidence IDs;
- the suspected component and the open candidates inside it;
- the one check that would decide it on their side (the call, the query, the record to compare), and what each result means;
- what this run could not do and why (no access, no reproduction).

Nothing is posted. The owner chooses on the handoff sheet (`assets/handoff-sheet.md`) whether to hand it over, have it posted as a ticket comment, reproduce first, or stop.
