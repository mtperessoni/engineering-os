# The request, the run state and the bindings

Read when the run starts. The main thread does this part, from the contract sections the Know-how of `SKILL.md` names; this file adds only what testing needs.

- **Project**: the resolver of contract §1, with `--hint` set to the ticket key or the first PR URL. Exit 1 or 2 stops ([R-PROJ-01]).
- **Subject**: the ticket key, else a slug of the PR or branch name.
- **A partial ask** ("só o layout", "só a API") records `partial: <phases named>`. P2 runs anyway, and the phases not named are `not run: partial` in the verdict's label.
- **An open `feature-development` run of this subject**: ask whether to run its final verification (recommended) or an independent pass.
- **Re-test**: an ask to test again ("retesta", "re-test") when the last closed ticket-tester run of this subject ended `FAIL` or `BLOCKED` makes this run a re-test of it: `previous:` names that run, and the plan follows `references/test-plan.md` §7.
- **Continuation**: an ask to test when the last closed ticket-tester run of this subject closed `partial` or `abandoned` continues it, unless the owner asks for a run from zero: `previous:` names that run, the scope line says `Continuation of: <run>`, and §7 applies the same way. A re-test or continuation opened in a session that already carries other work says so once, as contract §4b's **A fresh session** asks.
- **Run state and bindings**: create or resume the run (contract §4), then resolve the bindings of `eos-bindings` per repository (contract §2). Record them in the claim of the `E-S0.3` evidence line (kind `read`), with no file. Two defaults this playbook adds, each listed on the plan sheet:
  - the **build** is the bound `build_cmd`, else the repository's own build command (the agent file's or README's), else the typecheck. This is an exception to contract §2's "none unless bound", because no row can run without a build that serves the stack (plan 019, decision 1);
  - the **API** (base URL, auth flow, contract file) is the one the environment map names.
