# Definition of Done and maturity

> Load this before you review, merge or promote a playbook, or when you must decide which maturity its evidence supports. Maturity levels are defined once in [../evaluation.md](../evaluation.md#maturity-levels); this file adds only the playbook-specific criteria. What a playbook states is [outcome-contract.md](outcome-contract.md); the target checks, and the few that run today, are in [README.md](README.md#v0--target-checks).

## 2. Checks cited by ID

Judged at review until a lint row runs them ([eval-types §1](../evaluation/eval-types.md#1-static-checks-layer-1-eos-lint)).

| ID | Check |
|---|---|
| PB-DOD-07 | No harness tool names or harness syntax in `SKILL.md`, references or assets; harness notes only in `references/harness-notes.md` |
| PB-DOD-08 | The shape of [outcome-contract §1](outcome-contract.md#1-the-contract): a frontmatter `description` that says what the playbook produces, when to use it and when not; a `SKILL.md` body that opens with the five pieces (goal and why, Done when, hard limits, gotchas, stops), then know-how lines each with its condition and an optional example; no step list unless its order carries a validation (phases, when the playbook has stops or handoffs, are headings; numbered steps are not required); the body well under about 5,000 tokens (a reported target); the success measure in `evals/<name>/README.md`, not in run text |
| PB-DOD-11 | A playbook that changes or tests code holds P-AC, P-DESIGN and P-REGRESSION in its Done when, each with the tool that refuses its gate ([outcome-contract §2](outcome-contract.md#2-the-proof-bars)) |
| PB-DOD-13 | `G-SCOPE` passes before the first repository edit and first dispatch, alone or folded into the go-ahead sheet ([gates-and-evidence.md §3](gates-and-evidence.md#3-standard-gates)), or the playbook says it never edits or dispatches |
| PB-DOD-23 | The playbook's eval cases cover its outcomes: each proof bar, each owner stop, each hard limit, graded on what the run produced ([outcome-contract §6](outcome-contract.md#6-how-a-playbook-is-tested)); an uncovered outcome is listed as a limitation |
| PB-DOD-27 | Each hard limit names its mechanism (hook, permission, tool, check) or says "prose only"; each gate names what passes it and what refuses it |
| PB-DOD-30 | Each loop has a stop condition a command or the owner decides, and its limit is the shared default or one with a reason ([branching-and-exceptions.md §10](branching-and-exceptions.md#10-loop-limits)) |

PB-DOD-11, PB-DOD-13 and the confidential-terms check (LC-06) admit no exception: they protect the owner's proof bars, scope approval and confidentiality.

## 3. Owner-rule map

Each rule of [rules/index.md](../../../rules/index.md) that a playbook implements, and the element that implements it. Rules not listed hold in every session and need no playbook element.

| Rule | Element in the playbook |
|---|---|
| R-SCOPE-01 | `G-SCOPE`, on its own or folded into the go-ahead sheet (GT-04, GP-06), before the first repository edit |
| R-SCOPE-03, R-DEL-03 | Out of scope on the go-ahead; `X-SCOPE` |
| R-EVID-01 | Claims labelled confirmed or probable in what the owner reads ([gates-and-evidence §6](gates-and-evidence.md#6-claims-confirmed-or-probable)) |
| R-OUT-01 | `· outward` actions behind the ship stop, approved in the acting session (GT-03) |
| R-GIT-01, R-OPS-01, R-DOCK-01 | Hard limits held by the guard hook `tools/hooks/guard.mjs`, registered per profile by `tools/hooks/install-hooks.mjs`; row H-1 of `ledger.mjs validate` (a process left running) |
| R-SAFE-01 | `X-SAFETY`; GE-03 |
| R-TEST-01..R-TEST-03, R-OPS-02 | The P-REGRESSION proof: red at the base, green at the shipping HEAD, the touched modules' tests against the base; a test is never loosened to pass; `X-REPEAT` |
| R-LEARN-01 | The run note at the end of the run |
| R-PROG-01 | The progress line at gates and slice ends ([working-defaults §1](../working-defaults.md#1-sizes-slices-and-progress)) |
| R-DEL-01, R-DEL-02, R-DEL-05 | Slices; `G-SLICE`; `X-BUDGET`; the size-L plan |
| R-DEL-06 | An owner stop before any step that changes a rule, showing it as today against proposed |
| R-REV-01 | An independent review of the diff that ships, with its round cap |
| R-AGT-01..R-AGT-03 | Subagents where their context is uncorrelated or noisy, each returning its short report |
| R-CTX-01 | The handoff a fresh session resumes from |

## 4. Maturity: playbook-specific criteria

Levels, case counts and thresholds are those of [../evaluation.md](../evaluation.md#maturity-levels), on the scale of [ADR-0010](../../decisions/ADR-0010-evidence-gated-maturity.md). A playbook additionally needs:

| Level | Added for playbooks |
|---|---|
| draft | The checks of §2 pass at review; at least one eval case from the failure that started it. |
| experimental | Its outcome cases pass on the main-thread tier, and at least 3 field runs are archived with their run state ([R2-D1](../../decisions/ADR-0012-plan-decisions.md)). |
| validated | No uncovered outcome (PB-DOD-23); every proof-bar and owner-stop case passes pass^3; at least 3 field runs with no owner stop, outward action or proof bar passed without its evidence. |
| production | The same across all field runs, on every harness of the installed profiles; each method block re-tested at the last model change ([outcome-contract §7](outcome-contract.md#7-build-to-delete)). |
| deprecated | No new runs (removed from routing); open runs finish on their recorded version. |
| retired | No open run references it; no other playbook calls it. |

Publishing means installing the playbook in a profile. `draft` is installed user-invocable only, never listed or routed ([R2-D9](../../decisions/ADR-0012-plan-decisions.md)); `experimental` only in the owner's profile (C2); `validated` and `production` by owner merge (C1). A new or changed hook, or a loosened outward or safety limit, needs the owner's explicit yes ([R-SAFE-01](../../../rules/core.md)).
