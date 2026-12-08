# Plan 074: rigor scoped to the project, and proof reused across runs

Status: approved by the owner on 2026-12-08 ("limpe essas regras rígidas e aplique as melhorias"), after the audit of the 2026-12-08 ticket-tester session on four merged tickets of a client project. Size L ([R-DEL-05]): three slices, a stop and report at each slice end ([R-DEL-02]). Markdown rule text only, so one review round per slice ([R-REV-01]).

The owner's principles, from the same exchange:
- Rules that hold only for one repository or machine are project facts or parameters (`docs/architecture/project-isolation.md` §5), never universal Core rules. Runs queue only where they need the same local resource.
- Everything a run builds with the skills (specs, proof records, recipes) is reusable by later runs; a later run reuses it instead of rebuilding it.

## Why (measured on the 2026-12-08 session of a client project, from its four ledgers and transcript; the run records stay in that project's Vault folder)

- Four ticket tests of merged code against the deployed TEST environment ran one at a time. `_shared/run-contract.md:13` queued several subjects ("one at a time, or two at once when they share no server, port or tree"), and the runs shared one local base tree and one single-holder port for their red-at-base runs. The third ticket waited 52 minutes for its proof to start, and the fourth more than 70. Each run was estimated at 45 minutes, and the session reached about 2 h 45. (confirmed: ledgers)
- That port is a fact of one repository (its login accepts one origin), recorded in that project's environment map. `_shared/workspace.md` §8 already treats a single-holder port as an environment-map fact.
- Every spec a ticket test wrote needed a local base stack for its red run (`ticket-tester/references/checks-and-proofs.md` §1 and §2). The dev run's red record was reused only at the identical base SHA, although for all four tickets `git diff <dev base> <run base> -- <PR files>` was empty. (confirmed: git, read-only)
- Traceability made every uncovered row a Medium finding and a new spec by default (`test-plan.md` §3, `checks-and-proofs.md` §2, step 17). There was no owner choice, even when the dev run had already proved the criteria. Two of 6637's new specs were red 0/3 from spec defects, which cost a whole continuation. (confirmed: run files)
- A read-only audit of Core listed 22 rules of the same kind: a fixed width, N, or a base, flag-off or mobile run, with no exception for equivalent evidence. They are slices 2 and 3 below.

## Slices

### Slice 1: traction (this delivery)
1. `run-contract.md` §1: several subjects run side by side, one subagent per run. They queue only for a resource the environment map names as single-holder, or for a local stack at a commit another run serves. Runs against a deployed environment hold none of these.
2. [R-AGT-01] and `product/references/orchestration.md` §3: the executor widths are defaults that a project's `overrides:` replaces. The rule is `default` class (`rules/index.md`). The RAM figure is removed.
3. `checks-and-proofs.md` §1 and §2: a dev run's red at the base is reused at an **equivalent base**, which is either:
   - an empty diff of the PR's changed files between the two bases; or
   - the deployed environment, recorded while it still served the code before the change.

   No local base stack is started for such a spec. The red-at-base requirement itself stays.
4. Coverage gaps become an owner choice on the plan sheet: a spec per gap, or the support the row has, marked `probable`. The recommendation is support when a dev run of the subject proved the criteria. This changes `test-plan.md` §3, `p1-plan.md` steps 10 and 13, `p2-p4-prove.md` step 17 and `assets/plan-sheet.md`.
5. `shared/estimating.md`: several subjects take the longest run plus the queued ones. Reused specs add no e2e item.

Done when:
- the four rule files no longer serialize deployed runs or fix the widths;
- `checks-and-proofs.md` reuses the dev run's red at an equivalent base and starts no base stack for it;
- the plan sheet offers the coverage choice;
- `node --test tools/playbooks/` passes.

### Slice 2: proof that carries across runs
- Ticket specs reach the kit's git, not only its working tree: the Kit retro commits `specs/tickets/<KEY>/`. Today these specs are untracked, so a later run or session can lose them.
- N ≥ 3 becomes a project parameter, with N = 1 for a spec the dev run already proved stable at an equivalent commit (`checks-and-proofs.md:26`, `ac-verify.md:26`, `reproduction.md:73`).
- The flag-off run is conditional on the map saying the flag can be set where the row runs. On a deployed environment it is a tenant change ([R-SAFE-01]), so it is no finding there (`checks-and-proofs.md:27`, `test-plan.md:61`).
- The QA hunt scope is an owner choice, defaulting to `affected flows` on a re-verification (`prove-brief.md:25`, `test-plan.md:40`). The QA judge runs only for a Critical or High finding or a disputed cause (`qa.md:51`). A Critical or High base rerun reuses an equivalent-base record (`qa.md:42`).

### Slice 3: facts out of Core text
- `ac-verify.md:36` readiness `npm ls` becomes a map fact.
- `ac-verify.md:41` 30-second waits move to the kit config or the map.
- `layout.md:14` viewports move to `conventions.md`.
- The `workspace.md` §6 "no dev server while a suite runs" rule applies only to a local stack.
- `workspace.md:16,18` lets runs at one commit share one read-only base tree.
- `browser-testing.md:91` points to the conditional rules.
- `checks-and-proofs.md:8,12` and `feature-development/references/tests.md:18` reuse CI.

## Out of scope
- Safety rules ([R-OUT-01], [R-ACCT-01], [R-SAFE-01], [R-GIT-01]).
- The ticket-tester session still running in the client project.
- A flake in that project's e2e kit (a separate delivery, in its Vault).

## Log
- 2026-12-08, slices 2 and 3 done. The owner said "implemente todas as fatias do plano e commite" and "não ter regras de repositórios no engineering os", so the repository facts went to that project's Vault environment map.
  - Done:
    - The Kit retro commits a run's ticket specs from `<run>/work/specs/`. It moves equal untracked copies aside, restores them if the fast-forward fails, and filters the gate by path.
    - A deployed row has no flag-off run and no finding for it.
    - The QA scope is `affected flows` when the dev hunt ran on the same code.
    - A QA base rerun reuses an earlier result: either result at the same base SHA, only `differs` at another base.
    - The install check, wait bound and viewports come from the maps.
    - CI is cited for lint, typecheck and the API suite, and for classifying a test that fails.
    - `workspace.md` §8 no longer names a login provider or a port.
  - Dropped after review 1, because they lowered a proof bar ([R-TEST-03]; owner memory "review cost accepted"):
    - `stability_n` as a project parameter: no floor, and `verify.mjs` hard-codes 3. The N=1 reuse of a dev-stable spec already exists.
    - Skipping the QA judge for Low findings: a mis-rated High could pass.
  - Also dropped in review 2: sharing one read-only base tree at the same base SHA. Two runs would build into one folder, and it would not have helped the measured session, where every run had a different base.
  - Review 2/5: round 1 (slice 2) found 3 High and 7 Medium. Round 2 (recheck plus slice 3) found 1 High and 6 Medium. Round 3 (recheck) found 0 Critical or High; its 2 Medium and 1 stale log line are fixed.
  - The round 2 fixes:
    - classifying a failed test reuses only a pass at another base;
    - base CI counts only with a failing subject CI;
    - specs are committed with the helpers they import;
    - a re-test adds `.r<N>` files and never edits a tracked file;
    - the kit's `area` script and ticket runs go by path or file.
  - Deviation: two kit-template Markdown command lines (`docs/writing-a-spec.md`, `README.md`) were edited with sed, against [R-EDIT-01]. The result was checked line by line.
  - Tests: full Core suite 2670 tests, 0 failed.
- 2026-12-08, slice 1 done:
  - Review 1/1 (eos-reviewer) found 2 High and 4 Medium, all fixed. The recheck found 0 new Critical or High; its Medium (a cap on concurrent local stacks, from the environment map) and its Low (the template wording) were fixed too.
  - Tests: playbooks and rules 387/387; full Core suite 2667, 0 failed.
  - Deviation, taken in slice 1 and not slice 3: `workspace.md` §3 item 6 now limits "no e2e during a full suite" to e2e against a local stack, and widens it to any run of the session. Parallel runs on a deployed environment need it.
  - Left for slice 2: commit the ticket specs to the kit's git, so later runs reuse them.
- 2026-12-08: plan written and slice 1 started. The peer session of that ticket-tester run is active and reads these playbooks by section. Slice 1 only relaxes rules, so a mid-run read stays safe.
