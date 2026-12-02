# S0 Scope and project (steps 0 to 4)

Read when the run starts.

## S0 Scope and project

0. Read `shared/run-contract.md` by section: §1 now, the rest at step 2; the steps below add only what is specific to auditing documents, and name a part of the contract kept in another file at the step that needs it.
1. **Project.** Resolve it as contract §1 says. Auditing Core itself (the session's folder is the Core checkout) is the common case: Core is no project, so the resolver's exit 1 there is expected and is not a stop. The run id is then `core`, and `<Vault>` is the Vault location the resolver reads (its `vault:` line, else `$EOS_VAULT`, else `$EOS_CORE/local/vault.path`). Any other exit 1 or 2 stops ([R-PROJ-01]).
2. **Run state** (contract §4): subject = a slug of the scope (`core`, `rules`, `docs`, `playbooks`, `pr-review-bundle`, ...). Resume an open run at its `next:`.
3. **Scope.** Take it from the request, else the default:

    | The owner says | Scope |
    |---|---|
    | nothing specific, "Core", "everything" | `rules/`, `docs/` (without `docs/archive/`), `playbooks/`, `README.md` (the checker's default) |
    | "the docs", "the rules", "the playbooks" | that folder |
    | a skill or playbook name | its bundle folder, with `playbooks/_shared/` for the pointer checks |
    | a file or folder path | that path |
    | a project's documents | the active project's repositories or its roots (`<knowledge>`, `<method>`, `<artifacts>`) only; another project's needs the owner's request made in that project ([R-PROJ-01]) |

    Out of scope unless named: `docs/archive/`, change records under `changes/`, generated files (fix their source instead, [R-SSOT-01]). A path outside the active project's scope lines is not audited: it goes on the scope line as out of scope with the reason.
4. **Scope line.** Write `intake.md` (contract §4, Layout): one summary line, then the scope's paths as asked or defaulted and the document count. Append the `evidence` line `E-S0` with the scope's paths, the document count, the estimate with its drivers and the `checks.mjs budget` output, so the scope line and the report cite one estimate under one ID. Print the goal, the scope, what is out of scope, the estimate and the defaults taken as the first progress line (contract §6), each fact labelled; read `shared/estimating.md` before writing the estimate. Starting values until field runs recalibrate them: about 1 minute per document for the mechanical triage and about 4 per document read in P2, plus the fixes the sheet estimates. The request is the owner's request for a read-only audit ([R-SCOPE-01]): P1 to P3 edit nothing, and the sheet's answers are the yes for each fix.
