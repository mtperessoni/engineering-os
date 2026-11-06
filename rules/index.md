# Rules index

Never imported. The always-loaded files are `core.md` and `delivery.md`, one line per rule (`ID: sentence`); everything else about a rule is here. Proposed override class, set and enforcement are approved together with the rule pack (OD-2, end of slice 0.3); until that yes they are proposals.

**Columns.** Trigger: `always`, a path glob, a `step:` name or a `skill:` name. Class: `invariant` (`override: never`) or `default` (`override: project`), defined in [project-isolation §5](../docs/architecture/project-isolation.md#5-when-projects-differ--the-variance-model). Set: `generic` (the architecture depends on it) or `pack` (the owner's working rules). Enforcement: a hook or a permission rule, or `advisory`. Kit: the ID in the kit rule catalog `ai-starter-kit/rules/core.md` (CR) or the domain file named, `-` where none exists (cross-reference only; mapping the catalog stays in the kit, slice 6.3a). Added: 2026-11-06 for every row.

**Triggers of the delivery rules** are the target from slice 3.1, when `playbook-runtime` loads them. Until 3.1 `delivery.md` is imported with `core.md` in every session (logged R2-D4 exception, see `changes/001-phase-0/c0-0.3-rule-pack.md`).

## core.md

| ID | Trigger | Class | Set | Enforcement | Origin | Kit |
|---|---|---|---|---|---|---|
| R-SCOPE-01 | always | invariant | pack | advisory | global instructions, "Scope and slicing"; text changed by OD-10 | CR01 |
| R-SCOPE-02 | always | invariant | pack | advisory (the go-ahead sheet of each playbook, 0.6a, enforces it for that playbook only) | history: about 34 prompts in 16 sessions | - |
| R-SCOPE-03 | always | default | pack | advisory | memory feedback | - |
| R-EVID-01 | always | invariant | generic | advisory | P6; history | - |
| R-OUT-01 | always | invariant | generic | `ask` permission rules for every outward route of a project's bindings (0.6a) | global instructions, "Editing"; text changed by OD-12 | - |
| R-GIT-01 | always | invariant | pack | advisory | global instructions, "Executing" | CR13 |
| R-OPS-01 | always | invariant | pack | advisory | global instructions, "Executing", "Docker" | CR12 |
| R-SAFE-01 | always | invariant | generic | advisory | global instructions, "Docs and review" | CR22 |
| R-LANG-01 | always | default | pack | advisory | memory feedback | - |
| R-TEST-01 | always | default | pack | advisory | global instructions, "Tests" | CR14 |
| R-SSOT-01 | always | invariant | generic | advisory | P2 | - |
| R-PROJ-01 | always | invariant | generic | path-scoped Read and Edit permission rules (0.6a) prompt outside the active project | P5 | - |
| R-LEARN-01 | always | default | generic | advisory | knowledge-lifecycle §2 | - |
| R-PROG-01 | always | default | pack | advisory | history: "what is left?" pings | CR10 (partly) |

## delivery.md

| ID | Trigger | Class | Set | Enforcement | Origin | Kit |
|---|---|---|---|---|---|---|
| R-DEL-01 | step: slicing | default | pack | advisory | global instructions; history (owner asked for a single PR) | CR02 |
| R-DEL-02 | step: slice end | invariant | pack | advisory | global instructions, "Executing" | CR10 |
| R-DEL-03 | step: audit or review findings | default | pack | advisory | global instructions, "Scope and slicing" | CR03 |
| R-DEL-04 | step: design | default | pack | advisory | global instructions, "Scope and slicing" | CR06 |
| R-DEL-05 | step: sizing | default | pack | advisory | global instructions, "Scope and slicing" | CR04, CR05 |
| R-DEL-06 | step: rule change | default | pack | advisory | global instructions, "Docs and review" | CR18 |
| R-REV-01 | step: review | invariant | pack | advisory | global instructions, "Docs and review" | CR20, CR21 |
| R-AGT-01 | step: subagent dispatch | default | pack | advisory | global instructions, "Executing" | CR07 |
| R-AGT-02 | step: subagent dispatch | default | pack | advisory | global instructions, "Executing" | CR08 |
| R-AGT-03 | step: subagent dispatch | default | pack | advisory | global instructions, "Executing" | CR09 |
| R-CTX-01 | step: size L session start | default | pack | advisory | global instructions, "Executing" | CR11 |
| R-TEST-02 | step: handing back a slice | default | pack | advisory | global instructions, "Tests" | CR15 |
| R-TEST-03 | step: test edit | invariant | pack | advisory | global instructions, "Tests" | CR16 |
| R-TEST-04 | step: test run | default | pack | advisory | global instructions, "Tests" | CR17 |
| R-TOOL-01 | step: test, lint or parsed command | default | pack | advisory | global instructions, "Tests" | CR17 |
| R-DOCK-01 | step: container use (or `**/Dockerfile`, `**/docker-compose*.yml`) | default | pack | advisory | global instructions, "Docker and disk" | TS27, TS29, TS33, TS34 |
| R-EDIT-01 | step: file edit | default | pack | advisory | global instructions, "Editing" | - |
| R-OPS-02 | step: long or background command | invariant | pack | advisory | global instructions, "Executing" | CR12 |

## Counts

14 core rules, 18 delivery rules. 13 invariants (R-SCOPE-01, R-SCOPE-02, R-EVID-01, R-OUT-01, R-GIT-01, R-OPS-01, R-OPS-02, R-SAFE-01, R-SSOT-01, R-PROJ-01, R-TEST-03, R-DEL-02, R-REV-01), 19 defaults. 6 generic (R-SSOT-01, R-PROJ-01, R-EVID-01, R-SAFE-01, R-OUT-01, R-LEARN-01), 26 pack. Two invariants have a non-prompt enforcement (R-OUT-01, R-PROJ-01); the other eleven are advisory, which OD-2 accepts or replaces.
