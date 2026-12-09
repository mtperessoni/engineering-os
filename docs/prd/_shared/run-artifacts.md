# Run artifacts

> Load this when you want to know which files every run folder holds, where a playbook puts a sheet, an outward body or a working note, or what the cockpit and the run-state tools may rely on in a run folder.

## Purpose

A run folder is read by more than the session that writes it: the owner, a later session that resumes it, the ledger tool and the audit, the eval graders and the cockpit (plan 010). They can rely on a file only when its name and place mean the same thing in every playbook. This page splits a run folder into three tiers. **Core** files exist in every run. **Role** folders have a fixed place and fill whenever their event happens. **Agent-scoped** files are free: each playbook keeps its own working notes under `work/`, so the path alone says which tier a file is in.

The folder itself, its re-entry and its state and ledger are [run-lifecycle](run-lifecycle.md#run-state-and-history) (RUN-LIFE-06 to RUN-LIFE-11); this page fixes what is inside it.

## Layout

```
<run>/
  state.yaml  ledger.jsonl  intake.md  report.md  final-message.md     core: every run
  sheets/                                                              role: what the owner reads at a stop
  ship/                                                                role: everything that leaves the machine
  evidence/                                                            role: raw proofs
  verification/ac-matrix.md                                            role: when acceptance items are proved
  approved-files.txt                                                   role: when tracked files may change
  subagents/                                                           role: every dispatch's brief and answer
  learning-inbox.md                                                    role: under an evaluation override only
  refusals.jsonl                                                       role: written by ledger.mjs, one line per refused append
  work/                                                                agent-scoped: the playbook's own files
```

## Tiers

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-ART-01 | A run whose `state.yaml` carries `layout: 2` holds core files and role entries at its root and everything else under `work/`; a root entry that is neither is a validate problem. A run without the marker is a legacy run: the layout rules are not checked on it. | The path says what a file is, so no tool, grader or screen keeps a per-playbook list of names (the hand list in `tools/run-state/ledger.mjs` had already drifted). The marker keeps every run written before the contract, eval outputs included, valid. | `_shared/run-contract.md` §4 (Layout); `_shared/state.yaml`; `tools/run-state/layout.mjs` |
| RUN-ART-02 | Core files: `state.yaml` and `ledger.jsonl` from the run's creation, `intake.md` before the scope line, `report.md` and `final-message.md` at Finish. A closed `layout: 2` run that lacks one fails the audit. | The cockpit and a resuming session read these five for every run, whatever the playbook, without knowing which playbook wrote it. | `_shared/run-contract.md` §4 (Layout); `_shared/dod.md` §2 (H-5); `tools/run-state/audit.mjs` |
| RUN-ART-03 | `intake.md` opens with one summary line, then holds what was asked, as read and redacted: the ticket, the PRs with their descriptions and thread counts, or the audit scope, and each gap with the default taken. Raw captures stay in `evidence/`. A run that exits before its input could be read writes `intake.md` with `not read: <reason>`. | "What was this run asked to do" has one answer in one file for every playbook, the cockpit's ticket header shows its first line, and an early exit still closes with every core file. | `_shared/run-contract.md` §4 (Layout); the intake step of each playbook (`pr-feedback/SKILL.md` S0.4, `pr-review/SKILL.md` step 4, `doc-audit/SKILL.md` step 4) |

## Roles

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-ART-04 | Every sheet the owner answers is `sheets/<kind>.md`, written as printed; a summary printed at a gate is `sheets/message-<gate id>.md`. `<kind>` is the sheet's name (one run per PR, so pr-review's is `review`), the same value the `answer` lines carry in `sheet`; each playbook's `artifacts.md` lists its kinds. The `gate` line with `result: waiting` carries `sheet: <kind>`. An exception stop (X-INFO, X-SCOPE, X-SAFETY…) uses its exception ID as the kind and writes no file: its questions are `state.yaml` `handoff.open`. The owner's own words are the `answer` lines; the sheet file gains only its Answers line, each answer as read and what followed it (RUN-GATE-06), never the words again. | The owner finds every decision of a run in one folder, and a run waiting on the owner names the exact sheet it waits on, so the cockpit can open it. | `_shared/run-contract.md` §4 (Layout, the `gate` and `answer` rows); `_shared/final-message.md`; `_shared/merged-subject.md` §3; `tools/run-state/layout.mjs` |
| RUN-ART-05 | `ship/` holds everything that leaves the machine, as sent: rendered bodies, host payloads and commit messages; nothing else lives there. A `side_effect` line whose action sent a file names it in `body`. | What left the machine can be read back from one folder, and the cockpit shows the exact text behind each side effect. | `_shared/outward.md`; `_shared/run-contract.md` §4 (the `side_effect` row); `tools/run-state/layout.mjs` |
| RUN-ART-06 | `evidence/` holds the raw proofs: runner outputs, captures, diffs, reads, checker output. Names are free; a file a gate or sheet cites has its `evidence` line, and a binary its `artifact` line (RUN-GATE-02; `_shared/run-contract.md` §4). | Facts are already proved by evidence IDs and labels; fixing evidence file names would add rules without adding proof. | `_shared/run-contract.md` §4 |
| RUN-ART-07 | `verification/ac-matrix.md` exists whenever a run proves acceptance items; `approved-files.txt` exists whenever a run on the contract may change tracked files, written when the go-ahead passes. | The same proof sits in the same place in bug-resolution, feature-development, pr-feedback, doc-audit and ticket-tester. | `_shared/ac-verify.md`; `_shared/workspace.md` |
| RUN-ART-08 | Every subagent dispatch keeps its brief and its answer under `subagents/`, names free; the dispatch's `step` line points to both in `brief` and `report`. | Each dispatch is auditable from its step line; a fixed name pattern would collide for parallel readers and adds nothing the step line does not give. | `_shared/run-contract.md` §4 |
| RUN-ART-09 | A finding, question or observation shown on a sheet or sent outward is an `evidence` line with ID `F<n>`, `Q<n>` or `A<n>`, its longer text in `evidence/F<n>.*`; the sheet or report renders them from the ledger and keeps no list of its own. A review round's findings on the run's own diff stay in its reviewer answer and its `review` line; a checker's own output (doc-audit's `evidence/p1.jsonl`, `evidence/judgment.jsonl`) stays as evidence in the checker's shape. | One shape lets the cockpit and the KPIs count what the owner was shown across playbooks; review-round counts already have their line, and a checker's format is its own contract. | `_shared/run-contract.md` §4 (Evidence IDs); `pr-review/references/finding-record.md`; `ticket-tester/references/checks-and-proofs.md` §4 |

## Agent-scoped files

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-ART-10 | Everything else a playbook writes lives under `work/`, in any layout the playbook chooses: context and impact maps, hypotheses, options, a size-L plan (`work/plan.md`, the file copied to `plan_dir`, never a sheet), test plans, design rows, spec copies, JSON written for `ledger.mjs append` unless it is kept as evidence, host-call scripts, the Vault sync message. Tools treat `work/<path>` as a run file and nothing more; the cockpit shows it as a file tree. | Playbooks really differ in how they work; the contract fixes only what someone else reads. A plan copied into a team repository must never carry the owner's answers. | `_shared/run-contract.md` §4 (Layout); `_shared/workspace.md` (Plan location); each playbook's `SKILL.md` |
| RUN-ART-11 | A playbook's `artifacts.md` lists only what it adds: its sheet kinds, its `ship/` files, its `work/` files and the evidence it names. It never lists the core or role entries again. | Each fact is written once ([R-SSOT-01]); the core and role entries are here. | each playbook's `artifacts.md` |

## Audit record

What every run leaves so that an audit (`run-audit`, `tools/eval/collect.mjs`) can tell what happened, what proved it and what to improve, whatever the playbook, light or full. A playbook may record more; it never records less. A record that only restates another is not asked for (plan 036).

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-ART-13 | The ledger holds at least: one `step` line at the end of each phase (`step` the phase name, `result`, a one-line `summary`; `back: true`, `deviation: true` with its ID, or `loop` when they happen); one `evidence` line per acceptance item proved, with ID `AC-<n>` and the file that proves it; and the lines run-contract §4 asks for each gate, answer, side effect, review round and process. A sheet or message line about an AC cites its `AC-<n>`. | Without phase lines an audit cannot see the first failure, a step taken back, a deviation or the time per phase; without one evidence line per AC it cannot check a `confirmed`. On 2026-11-11 the three feature-development runs held none of either, against 20 to 35 step and 19 to 58 evidence lines in bug-resolution (run-audit r2). | `_shared/run-contract.md` §4; each playbook's run-records section |
| RUN-ART-14 | `report.md` is the run's audit record, in English, with the sections of `_shared/dod.md` §3; the phase timeline, the deviations and the hygiene rows are not hand-written in it, a reader gets them from `log.mjs phases <run>`, the ledger's `deviation: true` lines and `ledger.mjs validate <run>`, and the report adds only the rework seen (review rounds, steps taken back, failed gates). `final-message.md` is the short message to the owner that points to it; neither is a copy of the other. | The owner reads the message; the audit and the next session read the report. A copied file gives both readers the wrong document. | `_shared/dod.md` §3; `_shared/final-message.md` |
| RUN-ART-15 | What stays out of a run: raw command output (a run file holds the command, exit code, counts and failures; run-contract §4b), and exploratory files no record cites (probe specs and screenshots superseded by the final one), which stay in `<tmp>/eos/<run>/`. A text file over 64 KB in a run is listed by `audit.mjs` as a note, never a problem. | Raw output and probes made runs heavy (328 KB and 75 KB text files, 1.1 MB of uncited screenshots in run-audit r2) without proving anything a summary does not. A note keeps the rule light: the author decides. | `_shared/run-contract.md` §4b; `tools/run-state/audit.mjs` |

## One source for tools

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-ART-12 | The core file names, the role entries, `work/` and the layout marker are constants of `tools/run-state/layout.mjs`, and a test checks them against the Layout block of this page. The ledger tool, the audit, the cockpit and the eval graders read those constants and keep no list of their own. | A rule kept in prose and in several hand lists drifts; one module checked against this page cannot. | `tools/run-state/layout.mjs`, checked by `layout.test.mjs`; the cockpit: planned (plan 010) |

## Who reads what

| Reader | Reads | For |
|---|---|---|
| A resuming session | `state.yaml`, then `ledger.jsonl` | where to go on (RUN-LIFE-07) |
| The owner | `sheets/`, `report.md`, `final-message.md` | each decision, then the outcome |
| `ledger.mjs validate` | the root entries of a `layout: 2` run, every cited run file | RUN-ART-01, RUN-GATE-02 |
| `audit.mjs` | the core files of a closed `layout: 2` run; text files over 64 KB, as notes | RUN-ART-02, RUN-ART-15 |
| `run-audit` (`collect.mjs`, the judges) | the step, evidence and review lines, `report.md` | RUN-ART-13, RUN-ART-14 |
| The cockpit | the core files, `intake.md`'s first line, the waiting gate's `sheet` and `ask`, `ship/` through `side_effect` `body`, `work/` as a tree | Needs you, the ticket page, the timeline |
