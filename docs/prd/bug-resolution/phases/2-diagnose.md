# P2 Diagnose

> Load this when you change how the bug playbook moves from a red test to a cause: candidate causes, discriminating checks, ticket claims, the survivor, attribution, or the handoff to another team.

## Purpose

Explain the red test's observation, refute every alternative with evidence, and attribute the cause to a layer, a repository and an owning team. When another team owns the cause, the run stops with a handoff that carries the red reproduction, because a receiving team acts on a test it can run, not on a description.

## In and out

- **In**: the G1 record and its output, the context map, the conventions map.
- **Out**: `work/diagnosis/hypotheses.md` (candidates, rounds, outcome), the attribution record; when another team owns it, `work/diagnosis/handoff.md` and the handoff sheet (`sheets/handoff.md`).

## How it runs

```flow
start: The red test's observation | expected vs actual
step: Candidate causes | at least two, each explains the actual value
step: Discriminating checks | in rounds, cheapest first
check: One survivor? | rounds go on while each refutes or adds something | yes
  two stalled rounds in a row -> stop: Stop with what each round refuted
  open outside the layer -> note: Verdict stays probable | the deciding check becomes a choice
step: Attribute | introduced or pre-existing · layer · repository · team
check: Does this project own it? | | yes
  another team -> owner: Handoff sheet | G-HANDOFF: hand over · post · reproduce · stop
end: On to P3 Map the fixes
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-P2-01 | At least two candidate causes are written, each explaining the red test's observed value, in different layers when the symptom crosses layers, each with what a check will show if it is the cause. A candidate that does not explain the actual value is not written down. | The red test is the fixed point every candidate must fit; a single candidate is a conclusion, not a diagnosis. | `SKILL.md` step 12; `references/diagnosis.md` §1 |
| BUG-P2-02 | `work/diagnosis/hypotheses.md` is complete on its own: the observation, every candidate, every check and every outcome, each with its label and evidence ID. | A round table that says "see below" was the defect graders found in an otherwise right diagnosis. | `references/diagnosis.md` §1 |
| BUG-P2-03 | Checks run in rounds; a check runs only when its result differs between at least two open candidates, cheapest first: a code read at the base, a variant of the reproduction, a log query, a live run. | A check every candidate predicts the same way decides nothing. | `SKILL.md` step 13; `references/diagnosis.md` §2 |
| BUG-P2-04 | Log checks use only the log source the environment map names; with none named they are skipped, their claims stay `probable`, and no question is asked. | Environment facts were re-asked in about 28 prompts across 6 sessions (design trace); the map answers them without a question. | `references/diagnosis.md` §2 |
| BUG-P2-05 | The ticket's claims are checked with a read (git at the base, the PR host, the map); a wrong claim is a fact on the sheet. | "Fixed in 3.2" with no commit on the base changes the owner's decision. | `SKILL.md` step 13; `references/diagnosis.md` §2 |
| BUG-P2-06 | A verdict for one layer needs every candidate outside that layer refuted. When the only refuting check cannot run here, the verdict is "probable, open: <candidate>" and the sheet offers that check as a choice; an open candidate is never written "ruled out" or "not the cause". | "Was the problem really ours?" is the owner's question; a false "ruled out" sends the work to the wrong team. | `SKILL.md` step 13; `references/diagnosis.md` §3 |
| BUG-P2-07 | Several open candidates in one component the project does not own, with no separating check runnable here, make that component the survivor, with the candidates listed inside it. | The layer decides who fixes it; a forced pick sends the other team the wrong way. | `references/diagnosis.md` §3 |
| BUG-P2-08 | In a component the project owns, rounds continue until one cause remains; the survivor is `confirmed` only when the red test or a check of this run shows its prediction. | The fix needs one cause, and the separating check can usually run here. | `references/diagnosis.md` §3 |
| BUG-P2-09 | Each round is marked progress (it refuted a candidate or added a new fact: a capture, a narrowed candidate, a settled ticket claim) or stalled; after a stalled round the next one changes approach. Two stalled rounds in a row stop the run with a report of what each round refuted; a round count alone never stops it, the budget does (the same-failure-twice spirit of RUN-EXIT-03, applied to rounds). | A round that refutes two candidates is progress, and a count would stop it; two rounds that learn nothing mean the next one would be guessing. | `SKILL.md` step 13; `references/diagnosis.md` §2, §3 |
| BUG-P2-10 | Attribution names, each with evidence: pre-existing or introduced (the reproduction at the change range's base, then a bisect of at most 3 steps; else the history of the affected lines, `probable`), the layer (from the captured traffic or the forced condition), the repository and the owning team (from the conventions map). | The owner asks "who broke it and who fixes it"; each answer must be checkable. | `SKILL.md` step 14; `references/diagnosis.md` §4 |
| BUG-P2-11 | A repository of the project's related list is read only when the attribution names it, and the read is logged; a repository outside the project goes to Outside the project. | Work stays in the project's scope [R-PROJ-01]. | `references/diagnosis.md` §4 |
| BUG-P2-12 | When another team owns the cause, the run writes a handoff note of at most 30 lines for that team (symptom, the reproduction with its command and red run, what was ruled out per layer, the suspected component, the one check that would decide it on their side) and stops at the handoff sheet; nothing is posted without its own answer. | The receiving team acts on a test it can run; a scripted call against their API is the most useful proof. | `SKILL.md` step 14; `references/diagnosis.md` §5 |
| BUG-P2-13 | Before the handoff sheet is printed, the checkouts are rechecked unchanged, the tests are cleared from the trees as at the reproduction sheet (the trees kept), and every process is stopped. | A run waiting on the owner leaves nothing running. | `SKILL.md` step 14 |
| BUG-P2-14 | A second defect noticed during the diagnosis goes on the sheet's Other findings line with an estimate, never into this fix [R-DEL-03]. | Each defect ships as its own smallest fix. | Exits |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G-HANDOFF | human | item 1 of the handoff sheet is answered (item 0 too when shown) | the run waits; an unanswered item blocks only itself | A the owner hands it over (Finish, partial) · B post the drafted ticket comment (its own outward item) · C reproduce first (back to the reproduction) · D stop with the diagnosis · item 2: run the deciding check first, or hand over with the verdict probable |
