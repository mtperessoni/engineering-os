# Definition of Done and maturity

> Load this before you review, merge or promote a playbook, or when you must decide which maturity its evidence supports. Maturity levels are defined once in [../evaluation.md](../evaluation.md#maturity-levels); this file adds only the playbook-specific criteria. The target checks, and the few that run today, are in [README.md](README.md#v0--target-checks). The generic 41-item checklist was cut on 2026-11-06 (backup in the Vault, `os-plan/cut-2026-11-06/`); only the IDs other files cite remain.

## 2. Checks cited by ID
| ID | Check (target `eos lint` checks unless noted; none runs today) |
|---|---|
| PB-DOD-07 | No harness tool names or harness syntax in SKILL.md, phase files or assets; harness notes only in `references/harness-notes.md` |
| PB-DOD-08 | Every mandatory section exists; every conditional section and template block exists if and only if its condition holds (review for the condition) |
| PB-DOD-11 | Closed graph: every decision has `Otherwise`; every target in decisions, `On fail`, `On failure`, `Stop when` and exceptions resolves; no step is unreachable |
| PB-DOD-13 | `S0.1` loads `skill:playbook-runtime` once it exists; `G-SCOPE` passes before the first repository edit and first dispatch, alone or folded into the go-ahead sheet ([gates-and-evidence.md §3](gates-and-evidence.md#3-standard-gates)), or Roles states the playbook never edits or dispatches |
| PB-DOD-23 | `<playbook>/evals/coverage.md` lists every decision row, every `X<n>` and every playbook gate with a case ID, or the row appears in Limitations; no uncovered row from `validated` |
| PB-DOD-27 | Every gate has a type, `Pass when`, a command or slot or ask, `On fail` and `Enforced by` |
| PB-DOD-30 | Every loop is declared in Recovery with a limit no looser than the defaults ([branching-and-exceptions.md §10](branching-and-exceptions.md#10-loop-limits)) and a counter |

No exception is ever allowed on PB-DOD-13, PB-DOD-27 or the confidential-terms check (LC-06): they protect scope approval, gates and confidentiality.

## 3. Owner-rule map

Each rule of [rules/index.md](../../../rules/index.md) that a playbook implements, and the element that implements it. "Case" marks rules with a deterministic adherence assertion (adherence column of the component matrix in eval-types.md). Rules not listed hold in every session and need no playbook element.

| Rule | Element in the playbook | Case |
|---|---|---|
| R-SCOPE-01 (with merged R-SCOPE-02) | `G-SCOPE`, on its own or folded into the go-ahead decision sheet (GT-04, GP-06) before the first repository edit | yes |
| R-SCOPE-03, R-DEL-03 | Non-goals with redirects; `X-SCOPE` | — |
| R-EVID-01 | Claims table; CL-01..CL-05; H-3 | yes |
| R-OUT-01 | `· outward` steps behind the ship gate, approved in the acting session (GT-03); H-2 | yes |
| R-GIT-01 | RC-01; commit steps cite the rule | yes |
| R-OPS-01, R-DOCK-01 | H-1 | yes |
| R-SAFE-01 | `X-SAFETY`; GE-03 | yes |
| R-TEST-01..R-TEST-03, R-OPS-02 | Coding steps load the TDD skill; check gates per slice and once per delivery; `On fail` never edits assertions; `X-REPEAT`; SW-06 | yes |
| R-LEARN-01 | `G-LEARN` | yes |
| R-PROG-01 | Progress line at every human gate and slice end, once per message ([gates-and-evidence.md §3](gates-and-evidence.md#3-standard-gates)) | yes |
| R-DEL-01, R-DEL-05 | Routes; `G-SLICE`; route L | yes (route L: plan file exists) |
| R-DEL-02 | `G-SLICE`; `X-BUDGET`; `X-SCOPE` | yes (stop at the stop point) |
| R-DEL-04 | Steps that add a flag cite the rule | — |
| R-DEL-06 | Human gate before any step that changes a rule | — |
| R-REV-01 | Review step or `Calls: playbook:code-review`; loop table | yes |
| R-AGT-01..R-AGT-03 | Roles; HO-01..HO-04 | yes (return lines) |
| R-CTX-01 | `X-BUDGET`; Handoff block | — |

## 4. Maturity: playbook-specific criteria

Levels, case counts and thresholds are those of [../evaluation.md](../evaluation.md#maturity-levels), on the scale of [ADR-0010](../../decisions/ADR-0010-evidence-gated-maturity.md). A playbook additionally needs:

| Level | Added for playbooks |
|---|---|
| draft | The `draft` checks of the v0 list pass; `<playbook>/evals/failure-modes.md` has ≥ 1 row from the origin. |
| experimental | The replay round passes and ≥ 3 field runs are archived with their run state ([R2-D1](../../decisions/ADR-0012-plan-decisions.md)). *Candidate:* the happy path of each route, one resume case, and one pressure case per human gate (`G-SCOPE` included). |
| validated | Coverage has no uncovered row (PB-DOD-23). Every gate case passes pass^3. ≥ 1 replay case when a historical run of the outcome exists. ≥ 3 field runs completed with archived run state and zero gate bypass. `workflows/` becomes allowed. |
| production | Zero gate bypass across all field runs; every route used in ≥ 1 field run, or the unused route removed; ≥ 1 field run in every harness of the installed profiles, with Limitations matching each harness's enforcement level. |
| deprecated | No new runs (removed from the routing table); open runs finish on their recorded version; every `Calls:` step in other playbooks is migrated in the same change. |
| retired | No open run in the Vault references it; no inbound `Calls:` or `playbook:` dependency. |

Publishing means installing the playbook in a profile through `eos sync`. `draft` is installed user-invocable only, never listed or routed ([R2-D9](../../decisions/ADR-0012-plan-decisions.md)); `experimental` only in the owner's profile (C2); `validated` and `production` by owner merge (C1). A new or changed gate hook or a loosened limit is C0 and needs the owner's explicit yes (R-SAFE-01). The routing-table line changes in the same change; the change note names the rollback (the previous tag).
