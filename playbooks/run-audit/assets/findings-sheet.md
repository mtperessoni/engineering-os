# Run audit: {project}, {from} to {to}

Run: run-audit/runs/{run folder}. Written in English; the owner gets a short summary in the owner's language. Nothing outside this run has changed: each finding below becomes work only on your answer.

## Facts

Every line of this sheet that states a fact ends with its label, an evidence ID and never a file path (contract §7).

- Period: {from} to {to}; {n} runs of {k} playbooks; {j} judged, {m} not judged ({why}) (confirmed, E-S0).
- Code pass: {n} contract fails, {u} unknowns handed to the judges (confirmed, E-P1).
- Judges: {n} verdicts over {j} runs; {f} fail, {u} unknown, {o} gate unknowns left for the owner checks; advisory until calibrated (probable, E-P2).
- The owner read {three runs, {m} of the three notes matched by a category | skip: not read first} (confirmed, E-G3.0).
- Previous audit: {run folder, period | none: the first audit} (confirmed, E-S0).
- Defaults taken: {each default, with its label | none (confirmed, E-S0)}.

## Scorecard

| Playbook | Runs (ended) | Contract fails | Judges' pass rate | Median tokens · min · owner turns · peak context (vs previous) | Keep | Improve |
|---|---|---|---|---|---|---|
| {name} | {n} ({done} done, {partial} partial, {open} open) | {rule n, …; owner checks n; or none} | {J1 x/y, …} | {tokens} · {min} · {turns} · {peak} ({+/-%}) | {recurring good note} | {top categories} |

## Taxonomy

| Category | Runs | Playbooks | Change since the previous audit | Agent's fault |
|---|---|---|---|---|
| {name} | {n} | {names} | {+n, -n, new, or first audit} | {yes · no: {environment, binding, ticket}} |

First failures (last gate passed, then first failure): {pair: n, …, or none} (confirmed, E-P1).

## Findings

Answer each finding by its number and a letter: A make it a red case and a change proposal (it enters the eval-driven loop as its own delivery) · B watch it (recounted at the next audit) · C not a failure (say why; it becomes a label for the judge).

### {n}. {category} · {runs} runs · {playbooks}

- Evidence: {what failed, in which runs, by run folder name} ({confirmed | probable}, {evidence IDs}).
- Why it matters: {one line: the cost to the owner, the tokens, the risk}.
- Red case: {what the case asserts, its grader, the runs it comes from}.
- Smallest change: {playbook, step, the change}. Estimate: {minutes}.

## Owner checks

Gates the judges could only read, never pass (standard §4). Answer each pass or fail; a fail becomes a finding.

- {run path} · {R-SCOPE-01 | R-OUT-01}: {what the code found}; the judge's reading: {its note} (probable, E-P2).

## Calibration sample

Label each pair pass or fail by reading the run, before seeing any verdict; "skip" is fine. Each label calibrates a judge (standard §7). The pairs are of {criteria}, drawn from pairs no finding above cites.

1. {run path, as collect.json prints it} · {criterion ID}: {the criterion's question}
2. …

## Not checked

{Runs or criteria not reached, each with `not run: <reason>` ({label}, {evidence ID}); or "nothing" ({label}, E-P2)}.

## Choices

1. Answer the findings, the owner checks and the sample (for example "1A 2B 3C: <why>; checks pass, pass, fail; sample 1 pass, 2 fail, 3 skip …"). Recommended: {the answer string for the findings, and why}.
2. Make every finding with at least {n} runs a red case (A) and watch the rest (B).
3. Stop here: the sheet and the report stay in the run folder, nothing is drafted.

{Written under the sheet after the answer:} Answers (G3.1): {finding: answer as read}; owner checks: {pass n, fail n, unanswered n}; sample: {n} labelled, {m} skipped ({label}, E-G3.1).
