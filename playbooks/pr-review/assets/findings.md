# Findings: {PR id} {one-line title}

One block per finding, ranked Critical, High, Medium, Low. Only findings that stand are listed; dropped candidates get one line in the last section.

```text
id: F{n}                 lens: {correctness|tests|security|architecture|performance|project lens name|open pass}
severity: {Critical|High|Medium|Low}     class: {bug|risk|improvement|convention}
location: {path}:{line} at {head SHA short}   side: {new|old}   in-diff: {yes|adjacent}
status: {confirmed|probable}   refutation: {the attempt and its result, one line}
evidence: {at most 5 quoted lines, or the command and its result}
problem: {one sentence}
failure path: {input or state -> wrong outcome; must meet the severity criterion}
suggestion: {a concrete change or a question; no patch over 10 lines}
```

Severity: Critical = data loss, exploitable hole, another tenant data visible, outage on a main path, a safety net bypassed. High = does not do what an acceptance criterion asks, a regression, or changed logic guarded by a test that cannot fail. Medium = bounded real defect or missing test for changed logic. Low = maintainability with a stated cost, or a cited written convention. Class improvement and convention never block.

Questions (at most 3): {question; what the answer would change}

Adjacent observations (at most 3, pre-existing, never blocking): {path:line, one sentence}

Dropped after refutation: {id, one line each}
