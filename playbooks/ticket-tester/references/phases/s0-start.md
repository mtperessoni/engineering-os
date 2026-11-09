# S0 Start (steps 0 to 3)

Read when the run starts. The main thread runs these steps.

0. **Contract.** Read `shared/run-contract.md` by section: §1 now, the rest at step 3; the steps add only what testing needs.
1. **Project.** Run the resolver of contract §1 with `--hint` set to the ticket key or the first PR URL. Exit 1 or 2 stops ([R-PROJ-01]).
2. **The request.** The subject is the ticket key, else a slug of the PR or branch name. A partial ask ("só o layout", "só a API") records `partial: <phases named>`; P2 runs anyway, and the phases not named are `not run: partial` in the verdict's label. An open `feature-development` run of this subject: stop and offer its final verification (recommended) or an independent pass. **Re-test**: an ask to test again ("retesta", "re-test") when the last closed ticket-tester run of this subject ended `FAIL` or `BLOCKED` makes this run a re-test of it: `previous:` names that run, and its plan comes from `references/test-plan.md` §7 at step 8. **Continuation**: an ask to test when the last closed ticket-tester run of this subject closed `partial` or `abandoned` continues it, unless the owner asks for a run from zero: `previous:` names that run, the scope line says `Continuation of: <run>`, and §7 applies the same way. A re-test or continuation opened in a session that already carries other work says so once, as contract §4b's **A fresh session** asks.
3. **Run state and bindings.** Create or resume the run (contract §4), then resolve the bindings of `eos-bindings` per repository (contract §2). Two defaults this playbook adds: the **build** is the repository's own build script (`package.json` `build`, the agent file's or README's build command), else the typecheck; the **API** (base URL, auth flow, contract file) is the one the environment map names. Record the resolved bindings in `evidence/E-S0.3.md` as `E-S0.3` (kind `read`).

Then go to P1: `references/phases/p1-plan.md`.
