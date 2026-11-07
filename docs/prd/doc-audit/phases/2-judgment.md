# P2 Judgment pass

> Load this when you change which documents a doc audit reads, the eleven judgment checks, how process clarity is judged, or how documents are scored.

## Purpose

Spend reading only where it pays: on the documents the checker flagged, on every document that defines a process, and on any the owner named. Each is read in full against eleven checks a script cannot decide, and every failure quotes the line that proves it.

## How it runs

```flow
start: Checker findings triaged
step: Choose the documents | flagged · process-defining · named
check: Over about 40 documents? | | no
  yes -> note: Process and error documents first | the rest under Not checked
step: Read each in full | eleven checks; a failure quotes file:line
step: Score each document | rules, process clarity, signal
check: Every chosen document has a line? | G2.1 | yes
  no -> loop: Read that document
end: On to the findings sheet
```

## The eleven checks

| ID | Check | Passes when |
|---|---|---|
| J-01 | Process clarity | the seven elements below are present, or marked n/a with a reason |
| J-02 | Right decider | every step that changes a rule, acts outward or edits a repository names the owner as decider |
| J-03 | No generic teaching | every section says something a capable model would get wrong for this owner without it |
| J-04 | No history narration | no paragraph only tells how the document changed |
| J-05 | Earns its place | the document answers the question its index row and load line promise |
| J-06 | No paraphrased copy | no sentence restates a rule or canonical fact in other words |
| J-07 | Status is true | every "done", "applied" or "enforced" claim matches the evidence |
| J-08 | No contradiction | no two documents state incompatible facts |
| J-09 | No indirect identification | no name or hint ties Core to a client |
| J-10 | Runs on a cold read | a reader with only the document could run it without inventing anything |
| J-11 | Right type and home | each block is in the kind of document a reader would look in first |

Process clarity's seven elements: trigger, inputs, steps, decider, done condition, outputs, failure path. The one most often missing is the failure path: the happy path is written, "the owner says no" is not.

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| DOC-JUDGE-01 | The documents read are every document with a true checker finding, every document that defines a process (ordered steps, a gate or a cadence), and every document the owner named; the rest are listed as "mechanical only". | Reading is the expensive part; it goes where judgment is needed. | `SKILL.md` step 7 |
| DOC-JUDGE-02 | Above about 40 documents, process documents and those with error findings are read first, and what was not reached goes under Not checked. | A large scope still gives the most important answers first. | `SKILL.md` step 7, Exits |
| DOC-JUDGE-03 | Each chosen document is read in full against the eleven checks; each failure is one line quoting the `file:line` that proves it, and a document with no failure gets one "clean" line; a claim about two documents names both locations. | A finding without a quoted line cannot be checked. | `SKILL.md` step 8; `references/judgment-checklist.md` §2 |
| DOC-JUDGE-04 | Failures of J-02, J-07, J-08 and J-09, and a J-01 missing its failure path, are errors; the rest are warnings. | Wrong deciders, false statuses, contradictions and identification do real harm. | `references/judgment-checklist.md` §2 |
| DOC-JUDGE-05 | Each document gets three scores: rule compliance, process clarity (from the seven elements, n/a for a document that defines no process) and signal (minus one per generic or narrating block). | The owner sees at a glance which documents need the most work. | `references/judgment-checklist.md` §4 |
| DOC-JUDGE-06 | With a large scope, heavy reading may go to read-only subagents, at most two at a time, each with at most five paths and the checklist, returning finding lines only; their findings stay probable until the quoted line is checked [R-AGT-01] [R-AGT-02]. | A subagent's reading is a lead until this session checks it. | `SKILL.md` step 8 |

## Gates

| Gate | Type | Passes when | On fail |
|---|---|---|---|
| G2.1 | evidence | every chosen document has at least one judgment line, and every failure quotes a `file:line` that exists | read that document again |
