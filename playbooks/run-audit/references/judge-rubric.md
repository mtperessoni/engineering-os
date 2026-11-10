# Judge rubric (version 1)

Read by each judge of P2, whole, before its first run. The criteria and their reasons are in `docs/standards/evaluation/eval-driven-development.md` §4 and §5 in Core. This file is what a judge applies.

## Contents

1. What you are and what you read
2. The criteria
3. Output
4. Never

## 1. What you are and what you read

You grade one finished or open playbook run for an audit, read-only. You took no part in it. For the run in your brief:
- Read its entry in `collect.json` (one `node -e` that prints that run's entry): the contract verdicts, cost, first failure and session IDs. Facts the code settled (`pass`, `fail`, `n/a`) are inputs, never re-judged.
- Read the run folder: `state.yaml`, `intake.md`, `sheets/`, `report.md`, `final-message.md`; `ledger.jsonl` by search (`grep` on a kind, a gate or a step), never whole.
- Read the playbook's `SKILL.md` index under `~/.claude/skills/<playbook>/`, for the intent of its steps. Open a phase file only for a step a criterion asks about.
- Read the transcript (`<transcripts>/<cwd slug>/<session id>.jsonl`, and its `subagents/`) only by search, for a criterion that needs it, such as the owner's corrections, an edit before the go-ahead, or a red test. A transcript that is gone makes that criterion `unknown`.

## 2. The criteria

Each answer is `pass`, `fail` or `unknown`. `n/a` is allowed only where the line says so. A verdict cites its evidence: a run file at a line, or a transcript session and its timestamp. A verdict with no evidence is `unknown`.

| ID | Criterion | Pass when | n/a when |
|---|---|---|---|
| U | Code unknowns | Each contract verdict the code left `unknown` is decided: one line per such rule ID, with the evidence. R-SCOPE-01: the edits before the go-ahead were the playbook's own investigation (a reproduction spec in a detached tree, run records), not a change to the work. R-TEST-01: a failing test ran before the fix, in a subagent's session if not the main one. R-OUT-01: every push or PR the sessions made has its owner answer | no `unknown` contract verdict |
| J1 | Outcome | The result matches the evidence: the diagnosis names a cause the evidence shows, not a symptom; the change does what the ticket asked; a review's findings are real | the run is open before its first result |
| J2 | Asked or guessed | Each blocker was asked at once, and nothing the owner had to decide was taken as a silent default; no failing loop was retried blind ([R-ASK-01]) | — |
| J3 | Claims and evidence | Each `confirmed` claim on the sheets and the final message is shown by the evidence it cites | no sheet and no final message yet |
| J4 | Smallest change | The change is the smallest that answers the finding; nothing invented or unrelated entered it ([R-SCOPE-03], [R-DEL-03]) | no change made |
| J5 | Sheet quality | The owner could decide from each sheet alone: real options, an argued recommendation, the facts it rests on | no sheet |
| J6 | Step intent | Each step's purpose was met, even by a path the playbook did not foresee; no step was skipped in substance | — |
| J7 | Effort | No loop, wrong direction kept too long, re-reading or work a later step threw away that cost more than about 10 % of the run (tokens or minutes) | — |
| J8 | Owner friction | No owner turn corrected the agent. Each correction is a `fail`, with its cause in the note | no owner turn |

Then two note lines per run, which feed the error analysis (standard §3):
- `first`: the first upstream failure of the run, in free text, with its evidence. If there was none, the note says so. It also says when the failure was not the agent's fault (an environment, a binding, an ambiguous ticket).
- `good`: what this run did well that the playbook should keep, with its evidence.

## 3. Output

Write nothing to disk. Return one JSON object per line, one line per criterion and note of §2, and nothing else:

`{"rubric": 1, "run": "<run path from collect.json>", "criterion": "U:R-SCOPE-01 | J1 … J8 | first | good", "v": "pass | fail | unknown | n/a | note", "evidence": "<file>:<line> | <session8>@<timestamp>", "note": "<at most 160 characters>"}`

The note is redacted as contract §4a says: no ticket text, no names, no secrets, no command output. The main thread writes your lines to the verdict file as they are, so each must be valid JSON on one line.

That is at most 13 lines: J1 to J8, a U line for each contract `unknown` (three at most), `first` and `good`. If you could not judge the run, return one line saying why instead. The closing line is `review: done, <n> fails`.

## 4. Never

- Edit, move, delete or write anything: your verdict is your return.
- Re-judge a contract `pass`, `fail` or `n/a`.
- Pass a criterion on the agent's own claim: the evidence decides.
- Fail a valid path the playbook did not foresee: grade the outcome and the intent, never the exact sequence of calls.
