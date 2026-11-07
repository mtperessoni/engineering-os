# Designs — the first playbooks

> Load this when you need the design of a playbook you will build, review or evaluate, and want to open only the file that answers your question. Each design is a folder that follows [../standards/playbook-authoring/README.md](../standards/playbook-authoring/README.md) and the plan decisions `R1-D…` and `R2-D…` in [ADR-0012](../decisions/ADR-0012-plan-decisions.md) (R1-D15 for this layout, R2-D17 for the status column). The security design was archived on 2026-11-06 (Vault `os-plan/archive/designs/security/`); Phase 7 re-derives it when its trigger fires.

| Design | Builds in | Status | Why first |
|---|---|---|---|
| [bug-resolution/](bug-resolution/README.md) | v0 in the Phase 0 walking skeleton (R1-D1); v1 in Phase 3 | v0 (README §1) shipped as `playbooks/bug-resolution/`; README §3–§4 are the *candidate* end state of v1 (R2-D17) | The most retyped procedure in the history: reproduce with e2e, diagnose, validate, fix with tests, prove every AC |
| [code-review/](code-review/README.md) | Phase 4 | v0 playbooks `playbooks/pr-review/` and `playbooks/pr-feedback/` exist; this intent page is *candidate*: steps re-derived from field runs when the phase starts (R2-D17) | Review is 34 % of sessions; generalises the most-used custom agent across PR hosts |
| [feature-development/](feature-development/README.md) | Phase 5 | v0 playbook `playbooks/feature-development/` exists; intent page *candidate*, as above | The ticket lifecycle with a go-ahead, design intake, impact analysis and AC traceability |
| [playbook-references.md](playbook-references.md) | v0.3 of the playbooks (plan 002) | current: matches the files under `playbooks/` | The map of every file a playbook run can read, with its trigger and owner; load it when you add, move or delete one |

## Files in each design folder — load when

| File | Answers | Load when |
|---|---|---|
| `README.md` | Bug: v0 and the core draft. Code review and feature: scope, execution model, shared steps, extension points, open gap with its use-case-scan figures | You build, run or review the playbook |
| `trace.md` | Bug only: which owner habit each element encodes (evidence → design element) | You ask why a step exists. The code-review and feature habits and history evidence now sit in their README |
| `evals.md` | Bug only: failure modes, replay and field runs, metrics | You build or run the bug evals. Review and feature evals are re-derived from field runs (4.3a, Phase 5) |
| `gaps.md` | Architecture exercised; gaps with a status (`open` or `resolved-by <file>`) | You plan a slice or fix a gap. Status updates only until the design's phase starts (R2-D17) |
| `bindings.md` | Project values for the extension points; the only design file that names client projects | You set up a project overlay. **Moved to the Vault in slice 0.1b** (R1-D4): Vault `os-plan/designs/<design>/bindings.md`, not in Core |

Owner rules are cited by ID from [../../rules/index.md](../../rules/index.md), never restated. Slices are cited by phase and name where the roadmap's numbering may change; the roadmap is canonical.
