# Artifacts

> Load this when you want to know what the owner sees at each stop of a ticket-tester run, or which files a run leaves behind and where.

## What the owner sees

| Message or sheet | When | The owner decides | Template |
|---|---|---|---|
| Scope line | after intake | nothing; corrects the subject or a default if wrong | planned: `SKILL.md` S0 |
| Plan message | G-PLAN passed | nothing; may interrupt | planned: `SKILL.md` P1 |
| Plan sheet | G-PLAN failed, or the environment will not start (G-ASK) | each missing input, take every default, or stop | planned: `assets/plan-sheet.md` |
| Progress line | scope line, every gate, every phase end | nothing | `_shared/run-contract.md` §6 |
| `X-SAFETY` stop | a row can be proved only by writing to a shared environment | that one action: run it or not | `_shared/exceptions.md` |
| Final sheet | after P4 | each design row first; then the ticket comment and one bug run for a `FAIL` finding | planned: `assets/final-sheet.md` |
| Final message | Finish | the next step, from the report's Next | `_shared/final-message.md` |

Every sheet follows [gates-and-sheets](../_shared/gates-and-sheets.md): labelled facts, then numbered choices with a recommendation.

## The run folder

The folder RUN-LIFE-06 defines, with the ticket key as the subject (TT-RT-05), laid out as [run-artifacts](../_shared/run-artifacts.md) says (core files, role folders, `work/`). Its `intake.md` holds the redacted ticket, its criteria with their sources, the surface and the subject commits. What this playbook adds (RUN-ART-11):

| File | Holds | Written at |
|---|---|---|
| `sheets/plan.md`, `sheets/final.md` | the plan sheet when G-ASK fired, and the final sheet, as printed | P1, P3, P5 |
| `ship/ticket-comment.md` | the rendered comment | P5 |
| `work/test-plan.md` | rows, readings, methods, derived cases, traceability, design reference, environment plan | P1 |
| `work/specs/` | a copy of every spec the run wrote, with its base and subject runs | P3 |
| `work/layout/captures/`, `work/layout/frames/`, `work/layout/d-rows.md` | captures, frame exports, the design rows | P4 |
| `evidence/checks.md`, `evidence/checks/` | each check's command, result and failure classification; raw outputs | P2 |
| `evidence/e2e/`, `evidence/api/` | runner outputs, traces, console and network captures; redacted API calls | P3 |
| `evidence/F<n>.md` | each finding's steps, expected against actual and evidence; the finding itself is its `F<n>` evidence line with row and severity (RUN-ART-09) | P2, P3, P4 |

## In the repositories

- **Nothing tracked, ever.** Each subject commit is read in a detached tree; specs the run writes are untracked files there, copied to `work/specs/` and removed with the tree at Finish. Adding them to a repository is a later delivery, listed in Next.
