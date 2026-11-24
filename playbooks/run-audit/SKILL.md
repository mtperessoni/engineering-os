---
name: run-audit
description: >-
  Use when the owner asks how the playbooks did over a period ("audit the last two weeks of runs"). Code checks the run records, AI judges grade the rest, one findings sheet scores each playbook. Do not use when the subject is docs (doc-audit), one defect (bug-resolution) or a PR (pr-review).
compatibility: "Needs a shell and Node; reads the Vault and the session transcripts of this machine; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.3.0"
  eos-main-tier: "deep"
  eos-maturity: "draft"
  eos-origin: "Plan 040 (2026-11-10): sixteen field runs in the Vault read by nobody as a set; plan 004's eval rounds ran the new version only; the monthly read of field-metrics §1 never ran."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-10"
---

# run-audit

Audit the playbook runs of a period. Per playbook: what went well, what failed, what it cost. The failures are grouped and counted against the previous audit, and each finding comes with a proposed red case and smallest change. The method is Core's `docs/standards/evaluation/eval-driven-development.md` (§3 error analysis, §4 graders, §5 judges, §8 this audit); this playbook runs it and never restates it. Code grades the facts, independent AI judges grade the judgment, the owner decides and labels. The audit reads only what runs already leave: `state.yaml`, `ledger.jsonl`, the run-log digests and, while they exist, the transcripts.

Rules are cited by ID and never restated. "Contract §n" is a section of `shared/run-contract.md`.

**Run folder** (contract §4): subject `run-audit`, so each audit is `run-audit-r<N>` and its `previous:` is the audit before it. The files:
- `evidence/collect.json`: the code pass;
- `evidence/labels.jsonl`: the owner's labels;
- `subagents/`: the judges' briefs and verdict files;
- `sheets/findings.md` and `report.md`: what the owner reads;
- `work/cases/`: the case drafts;
- outside it, only `<Vault>/projects/<id>/taxonomy.md` (from `assets/taxonomy.md` when missing): read at P3, written at Finish.

**Never:**
- change a playbook, rule, standard or eval inside the audit; a finding picked is a delivery of its own ([R-SCOPE-03], [R-DEL-03]);
- let an AI verdict overturn a contract fact code settled, or count an advisory judge as a gate (standard §4, §7);
- read another project's runs unless the owner named it ([R-PROJ-01]), or copy a project's keys, terms or text into Core;
- push, post or publish ([R-OUT-01]).

**Done means:** G-DOD passes over DOD-1 to DOD-4 at Finish (step 9). **Owner supplies:** the period (default: since the previous audit, else 14 days), the project when the session is not in it, optionally a line on each of three runs offered before the codes, and the answers on the findings sheet (G3.1).

**Hyper mode** (`shared/hyper.md`, read at S0 when the request asks for it): its gates pass as that file's §5 says.

Each phase's steps are in a phase file, read when the phase starts; the last column is what the main thread reads on entry.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| S0 Period and project | the project, run state, the period, the scope line | none | read at entry: `references/phases/s0-start.md` (start), `shared/run-contract.md §1` (start), `shared/run-contract.md §4` |
| P1 Collect | contract verdicts, KPIs, cost, first failures | G1.1 check | read at entry: `references/phases/p1-collect.md` |
| P2 Judge | one verdict per run and criterion, with evidence | G2.1 evidence | read at entry: `references/phases/p2-judge.md` |
| P3 Findings sheet | the owner's first read, the scorecard, the taxonomy, the findings, the owner checks, the blind sample | G3.1 human | read at entry: `references/phases/p3-sheet.md`, `shared/sheets.md §7`, `assets/findings-sheet.md` |
| Finish | the case drafts, the labels, the report, the closed run | G-DOD | read at entry: `references/phases/finish.md`, `shared/dod.md`, `shared/final-message.md` |

## S0 Period and project

Read `references/phases/s0-start.md` when the run starts.

0. Contract
1. Project
2. Run state
3. Period and scope line

## P1 Collect (G1.1)

Read `references/phases/p1-collect.md` when step 4 is next.

4. Run the code pass

## P2 Judge (G2.1)

Read `references/phases/p2-judge.md` when step 5 is next.

5. Choose the runs to judge
6. Dispatch the judges (each reads `references/judge-rubric.md`; the main thread does not)

## P3 Findings sheet (G3.1)

Read `references/phases/p3-sheet.md` when step 7 is next.

7. Error analysis (the owner's first read of three runs is offered)
8. Write the sheet

## Finish

Read `references/phases/finish.md` when the run closes.

9. Hand-off, report, closing message

## Progress line

Contract §6, with `run-audit` as subject, once per message ([R-PROG-01]).

## Exits

- **No run in the period**: the sheet says so, with the period searched; the run closes `done`.
- **Project not named from Core**: ask which project, by its repository name ([R-ASK-01]).
- **A judge fails or reaches its ceiling** (contract §4b): a new judge continues from its state file, or its runs go under Not checked; the main thread never judges them instead.
- **Transcripts gone** (deleted after 30 days): the criteria that need one are `unknown`, never `pass`.
- **Budget or context**: `X-BUDGET` (contract §6, `shared/exceptions.md`); the judges stop at the next run and the sheet lists the runs not judged.
