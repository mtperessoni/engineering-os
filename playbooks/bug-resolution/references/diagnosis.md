# Diagnosis and attribution (steps 12 to 14)

Read when: step 12 starts writing the candidate causes. The same file governs the rounds of step 13, the attribution and the handoff of step 14, so keep it in mind until the go-ahead or handoff sheet is printed.

## 1. `work/diagnosis/hypotheses.md`

One file, complete on its own: a reader who opens only this file knows what the red test showed, every candidate, every check and every outcome. A round table that says "see below" or leaves its result in another file is the defect graders found in an otherwise right diagnosis.

```markdown
# Candidate causes: {ticket key or slug}

Observed (E-G1): {the failing assertion: expected vs actual; the forced condition, if any, and where its input came from (a capture of this run | the ticket's own capture of the suspected cause: circular, see §3); what the captured traffic, console or log of the run showed}. Static path: {no | yes, G-REPRO answer B: every cause stays probable}.

| ID | Layer and component | Candidate | Explains the observation by | Predicts |
|---|---|---|---|---|
| H1 | {layer: repository or service} | {what is wrong} | {how it produces the actual value} | {what a check will show if this is the cause} |
| H2 | ... | ... | ... | ... |

## Round 1: {checks, cheapest first}
| ID | Check | Result | Evidence |
|---|---|---|---|
| H1 | {check} | open | E-S13-1 |
| H2 | {check} | refuted | E-S13-2 |

## Outcome
Survivor: {H1 | layer {layer} (H1, H4 open inside it) | layer {layer}, open: {candidate outside it}}, because {one line} ({label}, {evidence ID}).
Refuted: {H2 ({label}, E-S13-2)}; {H3 ({label}, E-S13-3)}.
Open inside the survivor: {none | H1 vs H4: the check that separates them, and who can run it} ({label}, {evidence IDs}).
Open outside the survivor: {none | H2 variant: the check that would refute it, and why it cannot run here} ({label}, {evidence IDs}).
```

Every Outcome line ends with its label and evidence ID (contract §7); a candidate's label is the one its `evidence` line records.

A candidate that does not explain the observed actual value is not written down: the red test is the fixed point every candidate must fit. Each candidate also gets one `evidence` ledger line with its final status (`refuted`, `probable` or `confirmed`; `unverified` for one still open inside the survivor).

## 2. Rounds (step 13)

- A **discriminating check** is one whose result differs between at least two open candidates; a check every candidate predicts the same way is not run.
- Cheapest first: a code read at `origin/<pr_base>`, then a variant of the reproduction test (another input, one layer isolated), then a log query, then a live run. A variant stays in the untracked repro folder like the test itself.
- One round runs one check per open candidate and writes, per candidate, `refuted` with an evidence ID or `open`, in the round table and as `evidence` ledger lines, and one line under the table: `progress` (what it refuted or added) or `stalled`.
- **Log source**: the one `environment.md` names for the symptom's environment. None named: log checks are skipped, the claims they would decide stay `probable`, and no question is asked.
- **Ticket claims** ("PR already open", "fixed in release X", "released"): checked with a read (git at `origin/<pr_base>`, the PR host per `shared/host-<pr_host>.md`, the map) before use. The result is an `evidence` line; a wrong claim goes on the sheet as a fact.

## 3. The survivor

- **One candidate left**: it is the survivor. `confirmed` only when the red test, or a check of this run, shows its prediction; else `probable`. On the static path it stays `probable` until the step-17 regression test fails for the predicted reason.
- **Several open candidates in one layer and component, and the check that separates them cannot run here** (it needs another team's service, data or access): the survivor is that layer and component, written as such, with the open candidates listed inside it. Every candidate outside it is refuted with an evidence ID. That is enough for attribution, because the layer decides who fixes it; the separating check goes into the handoff. A pick forced between them sends the other team the wrong way.
- **A verdict for one layer** needs every candidate outside that layer refuted, each part of it included (a candidate refuted in one variant and open in another is open). When the only check that would refute it cannot run here (it needs a raw response no one can capture now, another team's access), the verdict is `probable, open: <candidate>`, the candidate's `evidence` line stays `unverified`, and the go-ahead or handoff sheet offers that check as a numbered choice. Never write "not the cause" for an open candidate.
- **A circular reproduction**: when the forced input is copied from the ticket's own capture of the suspected cause, the red test shows how the code reacts to that input, not that the base produces it. Say so in Observed and on the sheet; the attribution that rests on it stays `probable` unless an independent check (a capture of this run, a read of the producer's code or data) discriminates.
- **Several open candidates in a component this project owns**: the fix needs one cause, so keep running rounds; the separating check can usually run here.
- **Stop on no progress**: a round makes progress when it refutes a candidate or adds a new fact (a capture, a narrowed candidate, a ticket claim settled). A round that does neither is stalled; the next round changes its approach (another check, another layer, a cheaper or a live check). Two stalled rounds in a row stop the run with a report of what each round refuted: one more round would be guessing. A round count alone never stops it; the budget stop of contract §6 does.

## 4. Attribution (step 14)

1. **Pre-existing or introduced.** When the ticket names a change range (a PR, "after the last release"): run the reproduction test at the range's base in a detached tree. Red there: pre-existing. Green: bisect the range with the same test, at most 3 steps, and name the commit `probable`; when more than one commit remains, name the range (first..last, k commits), `probable`, and offer the next bisect step on the sheet. Without a range: the introducing commit from the history of the affected lines at `origin/<pr_base>`, `probable`.
2. **Layer**, from the traffic the red test captured, or from the forced condition when the test forced one. Without a capture, from the code path, `probable`.
3. **Repository and owning team** from the conventions map. A repository of the project's `related` list is read only when the attribution names it, and the read is logged ([R-PROJ-01]). A repository outside the project belongs to another team and goes in the sheet's "Outside the project" slot (contract §7).

## 5. Another team's defect

`work/diagnosis/handoff.md`, at most 30 lines, written for the receiving team (English, redacted per contract §4a):
- the symptom and how it shows to users;
- the reproduction: the test file (`evidence/repro/<file>`), the command that runs it, its red run (k/N, build, the failing assertion), and the forced condition when there is one; on the static path, the written test and why it could not run;
- what was ruled out, layer by layer, with evidence IDs;
- the suspected component and the open candidates inside it;
- the one check that would decide it on their side (the call, the query, the record to compare), and what each result means.

When the cause sits behind another team's API, a scripted call against that API that shows the wrong response is the most useful proof to attach: it is the reproduction they can run without the project's UI. Nothing is posted; the owner chooses on the handoff sheet.

## 6. `work/diagnosis/options.md` (a cause this project owns)

Written by the subagent that holds the code in context, right after the attribution, so the go-ahead is built from this record and the main thread greps nothing:
- **Options**: per fix option, does it turn the reproduction green, what can it regress, is a smaller change possible; one is marked recommended.
- **Callers** of the recommended option: for every function, component, hook, type or style it changes, its callers and consumers at `origin/<pr_base>` (`git grep` of the symbol, its imports and its exported name), each with the flow it belongs to; a symbol with no caller outside the flow says so. A caller outside the reproduced flow that only needs checking is a risk, with how it is checked (a test that covers it, an e2e row, or `probable: read only`).
- **Edit points**: each place that changes as `path:symbol:lines`, and with it, each as its own `path:symbol:lines`, the callers, types, tests, mocks and locale strings that change with it, the promoted regression test's path included. Only what changes is an edit point; a caller that needs no change is a risk above, not an edit point.
- What you read beyond the map goes into the map (`assets/investigate-brief.md`).
