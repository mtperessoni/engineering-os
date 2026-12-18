# Run audit: {project}, {from} to {to}

Run: run-audit/runs/{run folder}. Nothing outside this run has changed: each finding below becomes work only on your answer.

## Facts

- Period: {from} to {to}; {n} runs of {k} playbooks; {j} judged, {m} not judged ({why}) (confirmed).
- Code pass: {n} contract fails, {u} unknowns handed to the judges (confirmed).
- Judges: {n} verdicts over {j} runs; {f} fail, {u} unknown, {o} gate unknowns left for the owner checks, in {the verdict files' path}; advisory until calibrated (probable).
- First read: {three runs, {m} of the three notes matched by a category | skipped by the owner} (confirmed).
- Previous audit: {run folder, period | none: the first audit} (confirmed).
- Defaults taken: {each default, with its label | none}.

## Scorecard

| Playbook | Runs (ended) | Contract fails | Judges' pass rate | Median tokens · min · owner turns · peak context (vs previous) | Keep | Improve |
|---|---|---|---|---|---|---|
| {name} | {n} ({done} done, {partial} partial, {open} open) | {rule n, …; owner checks n; or none} | {J1 x/y, …} | {tokens} · {min} · {turns} · {peak} ({+/-%}) | {recurring good note} | {top categories} |

## Taxonomy

| Category | Runs | Playbooks | Change since the previous audit | Agent's fault |
|---|---|---|---|---|
| {name} | {n} | {names} | {+n, -n, new, or first audit} | {yes · no: {environment, binding, ticket}} |

First failures (last gate passed, then first failure): {pair: n, …, or none} (confirmed).

## Findings

Answer each finding by its number and a letter: A make it a red case and a change proposal (it enters the eval-driven loop as its own delivery) · B watch it (recounted at the next audit) · C not a failure (say why; it becomes a label for the judge).

### {n}. {category} · {runs} runs · {playbooks}

- Evidence: {what failed, in which runs, by run folder name} ({confirmed | probable}).
- Why it matters: {one line: the cost to the owner, the tokens, the risk}.
- Red case: {what the case asserts, its grader, the runs it comes from}.
- Smallest change: {playbook, step, the change}. Estimate: {minutes}.

## Not checked

{Runs or criteria not reached, each with `not run: <reason>` ({label}); or "nothing" ({label})}.

## Choices

1. Answer the findings (for example "1A 2B 3C: <why>"). Default: {the answer string for the findings, and why}.
   On request: the calibration sample, the owner checks (the {o} gate unknowns). Say which; none is built until you ask.
2. Make every finding with at least {n} runs a red case (A) and watch the rest (B).
3. Stop here: the sheet and the report stay in the run folder, nothing is drafted.

{Written under the sheet after the answer:} Answers (G3.1): {finding: answer as read}; {owner checks and sample, when asked: pass n, fail n, unanswered n; {n} labelled} ({label}).
