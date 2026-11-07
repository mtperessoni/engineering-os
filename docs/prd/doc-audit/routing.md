# Routing: when doc-audit runs

> Load this when you change which asks start the doc-audit playbook, which go to a neighbour, or which scope a request maps to.

## Triggers

The owner asks to audit, check or clean up documentation, rules or skill bundles:

- "audit the docs", "run a doc audit on Core"
- "check the playbooks for orphan references and dead links"
- "are the rules still true?"
- "faz uma auditoria da documentação", "os docs estão desatualizados, revisa tudo"

## Neighbours

| The ask is… | Goes to | Why |
|---|---|---|
| a teammate's pull request or a code diff | pr-review | the subject is code, judged by lenses, not documents |
| review comments on the owner's own PR | pr-feedback | the threads are answered and fixed on the PR branch |
| a defect or new behaviour | bug-resolution or feature-development | something must be built |

## Scope

| The owner says | Scope |
|---|---|
| nothing specific, "Core", "everything" | `rules/`, `docs/` without `docs/archive/`, `playbooks/`, `README.md` (the checker's default) |
| "the docs", "the rules", "the playbooks" | that folder |
| a skill or playbook name | its bundle folder, with `playbooks/_shared/` for the pointer checks |
| a file or folder path | that path |
| a project's documents | the active project's repositories or its Vault folder only |

## Entry variants

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| DOC-RT-01 | The request is the owner's yes for a read-only audit [R-SCOPE-01]: the passes and the sheet edit nothing, and the sheet's answers are the yes for each fix. | Reading changes nothing; each fix is decided on its own. | `SKILL.md` step 4 |
| DOC-RT-02 | Auditing Core itself is the common case: Core is no project, so the resolver's "unregistered" exit there is expected, the run ID is `core`, and the Vault comes from the resolver, the environment or a local file. Any other resolver stop stops the run [R-PROJ-01]. | Core is audited from its own checkout; other projects keep their isolation. | `SKILL.md` step 1 |
| DOC-RT-03 | Archived documents, change records and generated files are out of scope unless named; a generated file is fixed at its source [R-SSOT-01]; a path outside the active project's scope is listed as out of scope with the reason. | Archives and records are history, not instructions; a generated file is overwritten by its next build. | `SKILL.md` step 3 |
| DOC-RT-04 | The run's subject is a slug of the scope (`core`, `rules`, `docs`, `playbooks`, `pr-review-bundle`, …), and an open run of it resumes at its next step. | One scope, one history. | `SKILL.md` step 2 |
